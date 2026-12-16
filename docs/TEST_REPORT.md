# Báo cáo kiểm thử – Naw Downloader 0.7 (17/12/2026)

## 1. Tổng hợp
| Bộ | Kết quả | Log |
|---|---|---|
| Node unit/integration (22 file) | **132/132 PASS** (baseline 112/112) | `evidence/npm-test.log` |
| Python Phím tắt | **17/17 PASS**; build 475 tác vụ | `evidence/ios-unittest.log` |
| Edge local (workerd + backend thật) | **8/8 PASS** | `evidence/edge-integration-local.log` |
| Edge đã deploy (Internet công cộng) | 5/5 PASS (health lần 2) | `evidence/remote/cloudflare-edge-deploy.json` |
| Thăm dò TikTok/Douyin từ Cloudflare | Trang + media truy cập được; cookie bắt buộc với TikTok | `evidence/remote/workers-egress-probe.json` |
| npm audit | 0 lỗ hổng | `evidence/npm-audit.json` |
| UI (Playwright) | tràn ngang 0, lỗi trang 0 (iPhone & desktop) | `screenshots/after-*.png` |
| iPhone thật | **NOT RUN** – không có thiết bị | – |
| Tải thật trên production | **NOT RUN cho 0.7** – 0.7 chưa deploy lên Render (chờ duyệt) | – |

## 2. Test mới theo file
m4a (5) · tiktok-video (6) · generic-platforms (5) · rate-limit (3) · cập nhật video-download, audio-download (hermetic `noWeb`), social-inspect (Facebook giờ `downloadable:true` – thay đổi kỳ vọng có chủ đích).

## 3. Kịch bản kiểm tra sau khi deploy production (cần làm khi được duyệt)
1. `GET /health` → `version: 0.7.0`.
2. Một video TikTok, một video Douyin, một bài ảnh TikTok, một video Facebook công khai → tải, `ffprobe` hợp lệ.
3. `/api/download/audio` → M4A phát được trên iPhone.
4. 13 POST download liên tiếp → 429.
5. Phím tắt beta trên iPhone: một link, nhiều link, ảnh.
