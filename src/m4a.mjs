// Pure-JavaScript audio extraction: copies the AAC track of a progressive MP4 into a new M4A file
// without re-encoding (no ffmpeg, no child process). Runs anywhere Uint8Array/DataView exist —
// Node on Render today, Cloudflare Workers later. Fragmented MP4 (moof) is not handled here;
// callers fall back to ffmpeg when M4aError('M4A_UNSUPPORTED_LAYOUT') is thrown.

export class M4aError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf', 'udta']);
const te = new TextEncoder();
const td = new TextDecoder('latin1');

function u32(view, o) { return view.getUint32(o); }
function type4(bytes, o) { return td.decode(bytes.subarray(o, o + 4)); }

/** Parses boxes in [start, end) of `bytes`; container boxes get `children`. */
function parseBoxes(bytes, start = 0, end = bytes.length, depth = 0) {
  if (depth > 12) throw new M4aError('M4A_INVALID', 'Cấu trúc MP4 quá sâu.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = [];
  let o = start;
  while (o + 8 <= end) {
    let size = u32(view, o);
    const type = type4(bytes, o + 4);
    let header = 8;
    if (size === 1) {
      if (o + 16 > end) break;
      const big = view.getBigUint64(o + 8);
      if (big > BigInt(Number.MAX_SAFE_INTEGER)) throw new M4aError('M4A_INVALID', 'Hộp MP4 quá lớn.');
      size = Number(big);
      header = 16;
    } else if (size === 0) {
      size = end - o;
    }
    if (size < header || o + size > end) throw new M4aError('M4A_INVALID', 'Tệp MP4 bị hỏng hoặc không đầy đủ.');
    const box = { type, start: o, size, header, bytes: bytes.subarray(o, o + size) };
    if (CONTAINERS.has(type)) box.children = parseBoxes(bytes, o + header, o + size, depth + 1);
    out.push(box);
    o += size;
  }
  return out;
}

const find = (boxes, type) => boxes && boxes.find(b => b.type === type);
const path = (box, ...types) => types.reduce((b, t) => b && find(b.children, t), box);

function fullBoxView(box) {
  return new DataView(box.bytes.buffer, box.bytes.byteOffset + box.header, box.size - box.header);
}

/** Absolute file offset and size of every sample of the track, in decode order. */
function sampleTable(stbl) {
  const stsz = find(stbl.children, 'stsz');
  const stsc = find(stbl.children, 'stsc');
  const stco = find(stbl.children, 'stco');
  const co64 = find(stbl.children, 'co64');
  if (!stsz || !stsc || !(stco || co64)) throw new M4aError('M4A_UNSUPPORTED_LAYOUT', 'Thiếu bảng mẫu âm thanh (MP4 phân mảnh?).');
  const sz = fullBoxView(stsz);
  const fixed = sz.getUint32(4), count = sz.getUint32(8);
  if (count === 0) throw new M4aError('M4A_NO_AUDIO', 'Rãnh âm thanh không có dữ liệu.');
  if (count > 2_000_000) throw new M4aError('M4A_INVALID', 'Số mẫu âm thanh bất thường.');
  const sizes = new Array(count);
  for (let i = 0; i < count; i++) sizes[i] = fixed || sz.getUint32(12 + i * 4);
  const co = fullBoxView(stco || co64);
  const chunks = co.getUint32(4);
  const chunkOffset = i => stco ? co.getUint32(8 + i * 4) : Number(co.getBigUint64(8 + i * 8));
  const sc = fullBoxView(stsc);
  const entries = sc.getUint32(4);
  const runs = [];
  for (let i = 0; i < entries; i++) runs.push({ first: sc.getUint32(8 + i * 12), per: sc.getUint32(12 + i * 12) });
  const offsets = new Array(count);
  let sample = 0;
  for (let r = 0; r < runs.length && sample < count; r++) {
    const lastChunk = r + 1 < runs.length ? runs[r + 1].first - 1 : chunks;
    for (let c = runs[r].first; c <= lastChunk && sample < count; c++) {
      let off = chunkOffset(c - 1);
      for (let k = 0; k < runs[r].per && sample < count; k++) {
        offsets[sample] = off;
        off += sizes[sample];
        sample++;
      }
    }
  }
  if (sample !== count) throw new M4aError('M4A_INVALID', 'Bảng chunk âm thanh không khớp số mẫu.');
  return { sizes, offsets, count };
}

function box(type, ...parts) {
  const len = 8 + parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  new DataView(out.buffer).setUint32(0, len);
  out.set(te.encode(type), 4);
  let o = 8;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function u32s(...values) {
  const out = new Uint8Array(values.length * 4);
  const v = new DataView(out.buffer);
  values.forEach((x, i) => v.setUint32(i * 4, x));
  return out;
}

/** Rebuilds a container box, replacing or dropping children through `edit(child) → Uint8Array|null|undefined`. */
function rebuild(container, edit) {
  const parts = [];
  for (const child of container.children) {
    const replaced = edit(child);
    if (replaced === null) continue;
    if (replaced !== undefined) parts.push(replaced);
    else if (child.children) parts.push(rebuild(child, edit));
    else parts.push(child.bytes);
  }
  return box(container.type, ...parts);
}

/**
 * Returns an .m4a (ISO BMFF, brand M4A) containing only the first audio track of `input`, samples copied
 * byte for byte into one chunk. Throws M4aError when the file has no supported audio track.
 */
export function extractM4a(input, { maxBytes = 25 * 1024 * 1024 } = {}) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const top = parseBoxes(bytes);
  if (find(top, 'moof')) throw new M4aError('M4A_UNSUPPORTED_LAYOUT', 'MP4 phân mảnh chưa được hỗ trợ.');
  const moov = find(top, 'moov');
  if (!moov) throw new M4aError('M4A_INVALID', 'Không tìm thấy moov trong MP4.');
  const traks = moov.children.filter(b => b.type === 'trak');
  const trak = traks.find(t => {
    const hdlr = path(t, 'mdia', 'hdlr');
    return hdlr && type4(hdlr.bytes, hdlr.header + 8) === 'soun';
  });
  if (!trak) throw new M4aError('M4A_NO_AUDIO', 'Video không có rãnh âm thanh.');
  const stbl = path(trak, 'mdia', 'minf', 'stbl');
  const stsd = stbl && find(stbl.children, 'stsd');
  const entry = stsd && type4(stsd.bytes, stsd.header + 8 + 4);
  if (entry !== 'mp4a') throw new M4aError('M4A_CODEC_UNSUPPORTED', 'Âm thanh không phải AAC (' + (entry || '?') + ').');
  const { sizes, offsets, count } = sampleTable(stbl);
  const total = sizes.reduce((n, s) => n + s, 0);
  if (total > maxBytes) throw new M4aError('M4A_TOO_LARGE', 'Âm thanh vượt giới hạn dung lượng.');
  for (let i = 0; i < count; i++) {
    if (offsets[i] + sizes[i] > bytes.length) throw new M4aError('M4A_INVALID', 'Dữ liệu âm thanh nằm ngoài tệp (tệp bị cắt?).');
  }

  const ftyp = box('ftyp', te.encode('M4A '), u32s(0), te.encode('M4A '), te.encode('mp42'), te.encode('isom'));
  const build = (chunkOffset) => {
    const newStbl = rebuild(stbl, c => {
      if (c.type === 'stsc') return box('stsc', u32s(0, 1, 1, count, 1));      // one chunk with every sample
      if (c.type === 'stco' || c.type === 'co64') return box('stco', u32s(0, 1, chunkOffset));
      return undefined;
    });
    const newTrak = rebuild(trak, c => (c.type === 'stbl' ? newStbl : undefined));
    return rebuild(moov, c => {
      if (c.type === 'trak') return c === trak ? newTrak : null;              // drop video and other tracks
      if (c.type === 'udta' || c.type === 'meta') return null;                // no source metadata copied
      return undefined;
    });
  };
  // moov size does not depend on the offset value, so build once to measure, then for real.
  const moovSize = build(0).length;
  const mdatOffset = ftyp.length + moovSize + 8;
  if (mdatOffset + total > 0xffffffff) throw new M4aError('M4A_TOO_LARGE', 'Âm thanh quá lớn.');
  const newMoov = build(mdatOffset);
  const out = new Uint8Array(ftyp.length + newMoov.length + 8 + total);
  out.set(ftyp, 0);
  out.set(newMoov, ftyp.length);
  const mdatStart = ftyp.length + newMoov.length;
  new DataView(out.buffer).setUint32(mdatStart, 8 + total);
  out.set(te.encode('mdat'), mdatStart + 4);
  let o = mdatStart + 8;
  for (let i = 0; i < count; i++) {
    out.set(bytes.subarray(offsets[i], offsets[i] + sizes[i]), o);
    o += sizes[i];
  }
  return out;
}
