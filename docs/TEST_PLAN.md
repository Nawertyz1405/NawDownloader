# Kế hoạch kiểm thử – Naw Downloader 0.7

| Cấp | Công cụ | Phạm vi | Môi trường |
|---|---|---|---|
| Unit | `node --test` | Parser, chọn định dạng, M4A, ZIP, rate limit, allowlist | Local, upstream giả lập (fetcher tiêm vào) |
| Fixture media thật | ffmpeg tạo MP4 interleaved/faststart/fragmented/video-only; ffprobe so md5 PCM | M4A | Local |
| Python | `unittest` | Cấu trúc Phím tắt, API base | Local |
| Tích hợp edge | `cloudflare/run-edge-integration.sh` | workerd thật (wrangler dev) + backend Node thật | Local |
| Remote | WebFetch + Worker thăm dò tạm | Edge đã deploy; khả năng truy cập TikTok/Douyin từ mạng Cloudflare | Cloudflare production network |
| UI | Playwright + Chrome, iPhone 390 px & desktop | Tràn ngang, lỗi trang, ảnh chụp trước/sau | Local |
| Hiệu năng | `scripts/cpu-bench.mjs` | CPU | Local |
| Thiết bị | iPhone thật | Phím tắt, quyền, lưu Ảnh | **Không chạy được ở đây** |

Tiêu chí đạt: 100% unit pass; edge 8/8; không regression so với baseline 112 test; không có lỗi Cao mở ngoài mục chờ duyệt.
