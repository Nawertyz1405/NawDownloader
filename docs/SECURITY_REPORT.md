# Báo cáo bảo mật – Naw Downloader 0.7

| # | Rủi ro | Bản gốc | 0.7 | Minh chứng |
|---|---|---|---|---|
| S-01 | Route chẩn đoán công khai (`/api/diagnostic/*`) gọi tới nền tảng, tốn tài nguyên, lộ thông tin nội bộ | Mở | 404 trừ khi `ENABLE_DIAGNOSTIC_ROUTES=1`; edge chặn luôn | rate-limit.test, edge-integration #6, kiểm tra public trên edge |
| S-02 | Không giới hạn tần suất ⇒ lạm dụng, IP Render bị nền tảng chặn | Không có | 20 inspect/12 download mỗi phút/IP, 429 + Retry-After | rate-limit.test (3), edge #8 |
| S-03 | Giả mạo `X-Forwarded-For` để né rate limit | – | Edge ghi đè XFF bằng `CF-Connecting-IP`; backend lấy giá trị đầu | edge #8 (13 IP giả ⇒ vẫn 429) |
| S-04 | SSRF qua URL media / redirect | Allowlist ở URL đầu | Allowlist host cho **mỗi bước redirect** (TikTok web, ảnh), chỉ HTTPS | tiktok-video.test |
| S-05 | Tải nhầm bản có watermark / nội dung không phải video | – | Không dùng `downloadAddr`; kiểm `ftyp`; giới hạn 35 MB; HTML 3 MB | tiktok-video.test |
| S-06 | DoS bằng thân request lớn | 8 KB backend | + 32 KB ở edge, chỉ GET/POST | edge #5 |
| S-07 | Clickjacking/XSS giao diện | Backend đã có CSP chặt | Edge giữ **cùng CSP** (`default-src 'none'`, `connect-src 'self'`, `frame-ancestors 'none'`) + `nosniff`, `no-referrer` khi tự phục vụ `/preview` | edge #1 |
| S-08 | Dữ liệu xác thực | Không nhận cookie/token người dùng | Giữ nguyên; cookie TikTok chỉ là cookie phiên ẩn danh lấy từ chính trang công khai, không lưu | review mã |
| S-09 | Phụ thuộc | `npm audit` | 0 lỗ hổng (`docs/evidence/npm-audit.json`) | |
| S-10 | Pháp lý/ToS | YouTube không cấu hình | YouTube từ chối rõ ràng; chỉ nội dung công khai | inspect |

Rủi ro còn lại: rate limit nằm trong bộ nhớ một instance (đủ với Render Free 1 instance; nhiều instance cần Durable Objects/KV); nền tảng có thể chặn IP máy chủ.
