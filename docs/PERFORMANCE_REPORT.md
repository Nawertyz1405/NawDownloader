# Báo cáo hiệu năng – Naw Downloader 0.7

Đo bằng `node scripts/cpu-bench.mjs` (thời gian CPU user+system, Node 22, máy 2 lõi). Log: `docs/evidence/cpu-bench.log`.

| Phép đo | Bản gốc | 0.7 | Thay đổi |
|---|---|---|---|
| ZIP (CRC32) 2 × 20 MB video | 1 721,9 ms | 22,1 ms | **÷ 78** (CRC32 native `zlib.crc32`, bảng tra làm dự phòng) |
| ZIP 3 × 400 KB ảnh | 63,8 ms | 0,41 ms | ÷ 155 |
| Phân tích trang hydration 1 MB | 2,51 ms | 2,10 ms | ≈ |
| Remux M4A, video 60 s 720×1280 (8,5 MB) | ffmpeg (tiến trình ngoài) | 3,23 ms | không cần ffmpeg |

## Ý nghĩa với Cloudflare Workers Free (10 ms CPU/request)
- Phân tích trang và remux M4A nằm dưới ngưỡng ⇒ có thể chạy trên Workers Free.
- ZIP 2 × 20 MB (22 ms) vượt ngưỡng ⇒ nếu chuyển sang Workers, trả từng file thay vì ZIP, hoặc dùng gói Paid.
- Edge proxy chỉ stream byte ⇒ CPU không đáng kể; thời gian chờ backend là I/O, không tính CPU.

## Độ trễ thực tế
Render Free khởi động nguội: lần gọi `/health` đầu tiên qua edge thất bại khi Render đang thức dậy, lần sau thành công (`docs/evidence/remote/cloudflare-edge-deploy.json`). Số liệu tải thực tế của Beta 5 (42,6 s cho 2 video) nằm trong `QA_IOS.md`; chưa đo lại cho 0.7 trên production vì 0.7 chưa được deploy lên Render.
