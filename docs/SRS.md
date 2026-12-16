# Đặc tả yêu cầu (SRS) – Naw Downloader 0.7

## 1. Tác nhân
- **Người dùng web** (Safari/Chrome, máy tính hoặc iPhone) – dán link, xem trước, tải.
- **Người dùng Phím tắt iOS** – chia sẻ link từ ứng dụng, lưu vào Ảnh/Tệp.
- **Người bảo trì** – triển khai, ký Phím tắt, xem chẩn đoán.

## 2. Yêu cầu chức năng
| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-01 | Phân tích link công khai của 10 nền tảng hỗ trợ, trả loại nội dung, ảnh, video, khả năng tải. | Must |
| FR-02 | Tải từng ảnh / nhiều ảnh (ZIP) theo chỉ số trong snapshot đã phân tích. | Must |
| FR-03 | Tải video TikTok/Douyin bản không watermark; nếu yt-dlp lỗi, dùng đường web (hydration + cookie phiên). | Must |
| FR-04 | Tải video Facebook, X, Pinterest, Xiaohongshu, Snapchat, Bilibili (MP4 liền ≤ 35 MB, nếu không có thì ghép video+audio). | Must |
| FR-05 | Tách âm thanh M4A từ video hỗ trợ, ưu tiên remux thuần JS, ffmpeg là dự phòng. | Must |
| FR-06 | Tải hàng loạt ≤ 2 video / yêu cầu, trả ZIP và `X-Video-Count`. | Must |
| FR-07 | YouTube trả `PLATFORM_NOT_SUPPORTED` với thông báo rõ ràng (bản gốc cũng không hỗ trợ – trước đây trả `INSPECTOR_NOT_CONFIGURED`). | Must |
| FR-08 | `GET /api/capabilities` mô tả khả năng theo nền tảng. | Should |
| FR-09 | Phím tắt iOS build được với API base cấu hình qua `NAW_API_BASE` (https, kết thúc `/api/`). | Should |
| FR-10 | Edge Cloudflare phục vụ `/preview`, proxy API, chặn diagnostic. | Should |

## 3. Yêu cầu phi chức năng
| ID | Yêu cầu |
|---|---|
| NFR-01 Bảo mật | Chỉ HTTPS; allowlist host cho mọi lần tải và mọi bước chuyển hướng; thân request ≤ 8 KB (backend) / 32 KB (edge); không nhận cookie/token người dùng. |
| NFR-02 Chống lạm dụng | Rate limit theo IP: inspect 20/phút, download 12/phút; 429 + `Retry-After: 60`. |
| NFR-03 Hiệu năng | ZIP 2×20 MB ≤ 50 ms CPU; phân tích trang 1 MB ≤ 5 ms CPU. |
| NFR-04 Giới hạn kích thước | Video ≤ 35 MB qua đường web; M4A có `maxBytes`. |
| NFR-05 Khả dụng | Lỗi một link không chặn link còn lại trong nhóm. |
| NFR-06 Truy cập | Tương phản chữ ≥ 4.5:1, viền điều khiển ≥ 3:1, không tràn ngang trên iPhone 390 px. |
| NFR-07 Chi phí | Chạy được trên Render Free + Cloudflare Free. |

## 4. Use case chính
- **UC-01 Tải video TikTok trên iPhone**: chia sẻ → Phím tắt → `/api/inspect` → `/api/download/video` → lưu vào Ảnh. Ngoại lệ: nguồn chỉ có bản watermark → `VIDEO_NO_CLEAN_SOURCE`.
- **UC-02 Tải ảnh bài nhiều ảnh**: phân tích → chọn ảnh → nhóm ≤ 3 ảnh → lưu.
- **UC-03 Tách M4A**: phân tích video → `/api/download/audio` → lưu vào Tệp.
- **UC-04 Tải hàng loạt**: gom link vào bảng nhớ tạm → gửi từng cặp → giải nén ZIP → lưu.
- **UC-05 Tải video Facebook/X/…**: phân tích → tải MP4.
- **UC-06 Người bảo trì bật chẩn đoán**: đặt `ENABLE_DIAGNOSTIC_ROUTES=1` (không qua edge).

## 5. Product backlog (đã làm trong 0.7)
| ID | Hạng mục | Trạng thái |
|---|---|---|
| PB-01 | CRC32 native | Done |
| PB-02 | Remux M4A thuần JS | Done |
| PB-03 | Đường web cho video TikTok | Done |
| PB-04 | Tải video 6 nền tảng chung | Done |
| PB-05 | Rate limit, chặn diagnostic | Done |
| PB-06 | Thiết kế lại giao diện preview | Done |
| PB-07 | Edge Worker Cloudflare | Done (staging) |
| PB-08 | Đường web cho Douyin video trên Workers | Backlog (đã chứng minh khả thi, xem ARCHITECTURE §5) |
| PB-09 | Triển khai 0.7.0 lên Render + chuyển Phím tắt sang edge | Chờ duyệt |
