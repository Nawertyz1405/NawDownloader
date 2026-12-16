# Báo cáo lỗi – Naw Downloader 0.7

| ID | Mức | Mô tả | Nguyên nhân | Xử lý | Kiểm chứng | Trạng thái |
|---|---|---|---|---|---|---|
| N-01 | Cao | ZIP 2×20 MB tốn 1,7 s CPU, chặn event loop | CRC32 tính từng bit | `zlib.crc32` native + bảng tra dự phòng | cpu-bench, photo-download.test | Đã sửa |
| N-02 | Cao | Tách M4A thất bại khi máy chủ không có ffmpeg | Phụ thuộc duy nhất ffmpeg | `src/m4a.mjs` remux thuần JS, ffmpeg dự phòng | m4a.test (5), ffprobe md5 PCM | Đã sửa |
| N-03 | Cao | Video TikTok không tải được khi yt-dlp lỗi/bị chặn | Một đường duy nhất | `src/tiktok-video.mjs` đường web + cookie phiên | tiktok-video.test (6), probe trên Cloudflare | Đã sửa |
| N-04 | Cao | Facebook/X/Pinterest/Xiaohongshu/Snapchat/Bilibili phân tích được nhưng không tải được | Cổng watermark TikTok áp cho mọi nền tảng; thiếu host | `chooseBestFormat`, cổng watermark chỉ cho TikTok/Douyin, thêm host | generic-platforms.test (5), social-inspect.test | Đã sửa |
| N-05 | Cao | `/api/diagnostic/*` công khai | Thiếu kiểm soát | Gate bằng env, chặn ở edge | rate-limit.test, edge #6 | Đã sửa |
| N-06 | Cao | Không giới hạn tần suất | – | Rate limit theo IP | rate-limit.test, edge #8 | Đã sửa |
| N-07 | TB | Link YouTube trả lỗi khó hiểu `INSPECTOR_NOT_CONFIGURED` | – | `PLATFORM_NOT_SUPPORTED` + lý do | inspect | Đã sửa |
| N-08 | TB | `package.json` 0.3.0, server 0.6.0 – lệch phiên bản | Quên cập nhật | Cùng 0.7.0 | health/capabilities | Đã sửa |
| N-09 | TB | API base Phím tắt hard-code | – | `NAW_API_BASE` có kiểm tra https + `/api/` | 17 test Python, hash mặc định không đổi | Đã sửa |
| N-10 | TB | Chẩn đoán khởi động lẫn trong server.mjs | Trộn trách nhiệm | Tách `src/diagnostics.mjs` | server.test | Đã sửa |
| N-11 | Thấp | Giao diện màu xanh mặc định, chữ phụ tương phản thấp | – | Bảng màu mới, kiểm WCAG | UI_UX_DESIGN, screenshots | Đã sửa |
| N-12 | Thấp | Trình chạy `node --test` nhặt nhầm script tích hợp edge | Tên `test-*.mjs` | Đổi tên `edge-integration.mjs` | npm-test.log 132/132 | Đã sửa |
| N-13 | Cao | Production Render vẫn chạy 0.6.0 (các sửa lỗi trên chưa tới người dùng) | Chuyển production cần chủ dự án duyệt | Kế hoạch tại MIGRATION_REPORT | /health qua edge = 0.6.0 | **Mở – chờ duyệt** |
| N-14 | TB | Rate limit lưu trong bộ nhớ, không chia sẻ giữa nhiều instance | Thiết kế đơn giản cho Render Free 1 instance | Ghi nhận | – | Chấp nhận rủi ro |
