# Kiến trúc – Naw Downloader 0.7

## 1. Tổng quan
```
iPhone Shortcut ──────────────► Render (Node 22, production, hiện chạy 0.6.0)
                                    ▲    yt-dlp (youtube-dl-exec) + ffmpeg (dự phòng)
Trình duyệt ─► Cloudflare Worker ───┘    + đường web thuần JS (TikTok, M4A, ZIP)
               naw-downloader-edge
               (/preview tại edge, proxy /api/*, chặn /api/diagnostic/*)
```
- **Không có database.** Snapshot phân tích (`src/inspection-snapshots.mjs`) nằm trong bộ nhớ, sống ngắn; không có dữ liệu người dùng ⇒ không có gì để di chuyển sang D1. Yêu cầu "một database production duy nhất" được thỏa mãn ở dạng *không database* (ghi rõ tại MIGRATION_REPORT).
- Backend chia module: `inspect` (định tuyến nền tảng) → bộ phân tích theo nền tảng (`tiktok-*`, `douyin-*`, `instagram-*`, `social-inspect`) → bộ tải (`video-download`, `audio-download`, `photo-download`) → tiện ích thuần JS (`m4a`, CRC32/ZIP).

## 2. Luồng tải video TikTok (0.7)
1. `prepareVideoDownload` thử yt-dlp (`viaYtDlp`), chọn bản không watermark.
2. Nếu lỗi (hoặc `TIKTOK_VIDEO_ORDER=web-first`) → `downloadTikTokVideo`: tải trang, đọc `__UNIVERSAL_DATA_FOR_REHYDRATION__`/`SIGI_STATE`, xếp `bitrateInfo` trước `playAddr`, **không bao giờ dùng `downloadAddr`** (bản có watermark), chuyển tiếp cookie phiên + referer, theo redirect thủ công với allowlist ở mỗi bước, kiểm `ftyp`, giới hạn 35 MB.
3. Đã kiểm chứng trên mạng Cloudflare (17/12/2026): cùng URL media trả **403 khi thiếu cookie, 206 + `ftyp` khi có cookie trang** (`docs/evidence/remote/workers-egress-probe.json`).

## 3. M4A
`extractM4a` remux MP4 → M4A: giữ trak audio, gom thành một chunk, dựng lại `stsc/stco`, bỏ `udta/meta`. Từ chối MP4 phân mảnh (`moof`), không có audio, codec khác AAC, kích thước vượt giới hạn → khi đó dùng ffmpeg nếu có. PCM giải mã giống hệt nguồn (md5 bằng nhau qua ffprobe/ffmpeg). Video 60 s 8,5 MB: 3,2 ms CPU.

## 4. Edge Cloudflare
`cloudflare/src/index.mjs` (59 dòng, bundle 25 KB). Đặt `X-Forwarded-For` từ `CF-Connecting-IP` ⇒ rate limit ở backend tính đúng IP thật, client không giả được. Stream phản hồi ⇒ không giữ ZIP/MP4 trong bộ nhớ Worker; thời gian chờ I/O không tính vào 10 ms CPU.

## 5. Đánh giá thay thế yt-dlp trên Cloudflare
| Phương án | Chi phí | Đánh giá |
|---|---|---|
| A. yt-dlp trong Cloudflare Containers | Cần Workers Paid (5 USD/tháng) + phí dùng | Tương thích cao nhất. **Phát sinh chi phí ⇒ chưa làm, cần chủ dự án duyệt.** |
| B. Extractor thuần JS trên Workers Free (như các dự án cộng đồng fxTikTok/tiktxk) | 0 | Đã chứng minh: trang TikTok/Douyin + media truy cập được từ Workers bằng `fetch`; phân tích 1 MB tốn ~2,1 ms CPU; remux M4A 3,2 ms. Giới hạn: ZIP 2×20 MB tốn 22 ms CPU (> 10 ms Free) ⇒ trên Workers nên trả từng file thay vì ZIP; Instagram/Facebook/X… vẫn cần yt-dlp. |
| C. Giữ Render (yt-dlp + ffmpeg) + edge Cloudflare (đã làm) | 0 | Không mất chức năng nào. Edge che chắn và phục vụ giao diện. Hạn chế: Render Free ngủ khi rảnh. |

**Quyết định 0.7:** C cho production, B được hiện thực một phần trong backend (đường web TikTok, M4A thuần JS, CRC32 native) để có thể chuyển dần sang Workers mà không cắt chức năng. A chỉ khi chủ dự án chấp nhận chi phí.

## 6. Cấu hình
| Biến | Ý nghĩa |
|---|---|
| `PORT` | Cổng Node (Render cấp) |
| `ENABLE_DIAGNOSTIC_ROUTES=1` | Bật `/api/diagnostic/*` (mặc định tắt) |
| `TIKTOK_VIDEO_ORDER=web-first` | Ưu tiên đường web trước yt-dlp |
| `NAW_API_BASE` | API base khi build Phím tắt (`ios/build.py`) |
| `BACKEND_ORIGIN` (Worker) | Origin backend mà edge proxy tới |
