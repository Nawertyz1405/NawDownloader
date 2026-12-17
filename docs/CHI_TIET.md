# Naw Downloader

[![Tests](https://github.com/Nawertyz1405/NawDownloader/actions/workflows/test.yml/badge.svg)](https://github.com/Nawertyz1405/NawDownloader/actions/workflows/test.yml)

Công cụ xem trước và tải nội dung công khai mà người dùng có quyền lưu. Website và phím tắt iOS sử dụng chung API Render.

- [Mở Naw Downloader](https://naw-downloader-api.onrender.com/preview)
- [Kiểm tra máy chủ](https://naw-downloader-api.onrender.com/health)
- Edge Cloudflare (staging, phía trước Render): https://naw-downloader.pages.dev/preview – xem [cloudflare/](../cloudflare/)

> **0.7.0** (mã nguồn này): tải video TikTok không phụ thuộc yt-dlp, M4A không cần ffmpeg, tải video Facebook/X/Pinterest/Xiaohongshu/Snapchat/Bilibili, giới hạn tần suất, chặn route chẩn đoán, ZIP nhanh hơn 78 lần, giao diện mới. Render production vẫn chạy 0.6.0 cho tới khi được duyệt chuyển đổi. Hồ sơ: [ACCEPTANCE_REPORT.md](../ACCEPTANCE_REPORT.md), [docs/]().

## Kết quả kiểm thử (17/12/2026)

| Hạng mục | Kết quả |
|---|---|
| Kiểm thử Node.js (`npm test`) | 132/132 PASS |
| Edge Cloudflare gọi TikTok/Douyin từ Workers | truy cập được |
| Render production | vẫn chạy 0.6.0 cho tới khi chủ dự án duyệt nâng cấp; commit 0.7.0 có `[skip render]` |

Chi tiết và hạng mục còn mở: [ACCEPTANCE_REPORT.md](../ACCEPTANCE_REPORT.md).

## Tải nhiều video trên iPhone

[Tải NawDownloader-signed.shortcut • Beta 5](https://github.com/Nawertyz1405/NawDownloader/releases/download/ios-v0.1.0-beta.5/NawDownloader-signed.shortcut)

Mở tệp bằng Phím tắt và chọn **Thêm phím tắt** hoặc thay bản trước. Chỉ tải các video công khai bạn có quyền lưu.

- **Có sẵn danh sách** — Sao chép cả danh sách TikTok hoặc Douyin trong một lần, mỗi dòng một link. Chạy Naw Downloader trực tiếp. Cũng có thể chia sẻ đoạn văn bản chứa nhiều link cho phím tắt.
- **Gom từng video** — Trong TikTok hoặc Douyin, chọn **Chia sẻ → Thêm → NawDownloader-signed → Gom video vào bảng nhớ tạm**. Lặp lại với video khác. Khi đã gom từ hai link khác nhau, mở Phím tắt và chạy Naw Downloader để tải cả danh sách.
- **Một link** — Vẫn có lựa chọn tải video hoặc âm thanh và luồng tải ảnh. Nếu đầu vào chứa nhiều liên kết, phím tắt chạy chế độ video, bỏ qua bài ảnh.

Hàng đợi dùng bảng nhớ tạm cục bộ trên iPhone. Thao tác gom đầu tiên thay nội dung đã sao chép. Sao chép nội dung khác sẽ thay hàng đợi. Danh sách còn trên bảng nhớ tạm sau khi tải. Hãy sao chép nội dung mới trước khi gom đợt khác để tránh tải lại. Quyền đọc bảng nhớ tạm và lưu vào Ảnh do iOS quản lý.

Mỗi lần gửi tối đa hai URL đến Render. Hai video trong nhóm được xử lý đồng thời, các nhóm chạy lần lượt. Một link lỗi không chặn video còn lại. Phím tắt chỉ đếm sau tác vụ lưu, không đọc lại thư viện Ảnh. Mất kết nối, từ chối quyền hoặc iOS ngừng chạy nền có thể làm gián đoạn lượt tải. Nên giữ Phím tắt mở trong khi tải danh sách dài.

[Hướng dẫn và mã nguồn iOS](../ios/) · [Kết quả kiểm thử](../QA_IOS.md)

## Chạy trên máy

Cần Node.js 22 trở lên. Chạy:

```bash
npm install
npm test
npm start
```

Mở http://localhost:3000/preview. Khi triển khai Render, dùng build command `npm install`, start command `npm start` và cổng do Render cấp.

## Tải một bài

- Ảnh Douyin tải trực tiếp từ URL gốc HTTPS thuộc douyinpic.com do API trả về. iOS có thể hỏi quyền kết nối từng máy chủ ảnh. Nếu lần phân tích Douyin đầu tiên báo thiếu dữ liệu công khai và chưa có phiên, phím tắt thử lại một lần.
- Ảnh TikTok dùng chỉ số trong bài. Chọn **Tải tất cả** hoặc **Chọn ảnh**. Mỗi nhóm tối đa ba ảnh, không giới hạn tổng số nhóm. Bài một ảnh bỏ qua menu.
- Video TikTok và Douyin có lựa chọn lưu video vào Ảnh hoặc M4A vào Tệp. Khả năng tải phụ thuộc vào nguồn ở thời điểm yêu cầu.
- Nếu bị gián đoạn sau một số nhóm, kiểm tra Ảnh trước khi chọn lại phần còn thiếu.

### Kiểm tra và ký cho người bảo trì

Chạy `python3 ios/build.py` để tạo bản chưa ký, `python3 -m unittest discover -s ios` để kiểm tra cấu trúc và `node --test` để kiểm tra backend. Trên máy Mac tin cậy có Python 3, Shortcuts và iCloud đã đăng nhập, chạy `bash ios/sign.sh`. Tệp đầu ra chỉ được chuyển từ thư mục tạm khi lệnh Apple thành công, tệp có dữ liệu và có đầu AEA1. Không đưa thông tin đăng nhập lên GitHub.

[Quy trình ký](../.github/workflows/naw-ios.yml) thử ký trên macOS khi chạy thủ công. Chỉ khi bước ký thành công mới tạo GitHub prerelease. [Báo cáo và giới hạn](../QA_IOS.md).

## API

| Phương thức | Đường dẫn | Công dụng |
| --- | --- | --- |
| GET | /health | Trạng thái dịch vụ |
| GET | /preview | Giao diện |
| GET | /api/capabilities | Khả năng xử lý |
| POST | /api/inspect | Phân tích liên kết, trả thông tin media |
| POST | /api/download/image | Tải một ảnh theo index và snapshotId |
| POST | /api/download/images | Tải các ảnh được chọn |
| POST | /api/download/video | Tải video nếu nguồn phù hợp |
| POST | /api/download/videos | Tải tối đa hai video mỗi nhóm, trả về ZIP |
| POST | /api/download/audio | Tách âm thanh M4A |
| POST | /api/resolve | Endpoint cũ, chưa hỗ trợ tải trực tiếp |

Từ 0.7.0: mỗi IP tối đa 20 yêu cầu phân tích và 12 yêu cầu tải mỗi phút (vượt → 429, `Retry-After: 60`). `/api/diagnostic/*` chỉ bật khi đặt `ENABLE_DIAGNOSTIC_ROUTES=1`. YouTube trả `PLATFORM_NOT_SUPPORTED`.

`POST /api/download/videos` nhận JSON với trường `urls` là chuỗi một hoặc hai URL TikTok/Douyin công khai, phân cách bằng ký tự xuống dòng. Ứng dụng chia danh sách dài thành từng cặp. Máy chủ xử lý tối đa hai video đồng thời và trả ZIP gồm các MP4 hợp lệ, kèm số tệp trong `X-Video-Count`. Nếu cả nhóm lỗi hoặc dịch vụ đang bận, phản hồi là JSON với `ok=false`. Chỉ tải nội dung bạn có quyền lưu.

Các yêu cầu POST còn lại nhận JSON có trường `url`. Chỉ dùng ảnh gốc đã được kiểm tra. Khả năng lấy nội dung phụ thuộc vào nền tảng và quyền truy cập. Không gửi mật khẩu, cookie hoặc token mạng xã hội tới máy chủ. Không hỗ trợ truy cập nội dung riêng tư hoặc vượt cơ chế bảo vệ.

## Kiểm thử

`npm test` chạy các kiểm thử Node.js trong `tests/`. Các bộ kiểm thử giả lập upstream không chứng minh rằng mọi liên kết thật đều tải được. Kiểm tra thêm trên Safari/iOS với nội dung được phép tải; iOS có thể yêu cầu xác nhận lưu ảnh trong bảng chia sẻ.

## Cấu hình
| Biến | Ý nghĩa |
|---|---|
| `ENABLE_DIAGNOSTIC_ROUTES=1` | Bật route chẩn đoán |
| `TIKTOK_VIDEO_ORDER=web-first` | Ưu tiên đường web trước yt-dlp cho video TikTok |
| `NAW_API_BASE` | API base khi build Phím tắt (https, kết thúc `/api/`) |

Đo CPU: `node scripts/cpu-bench.mjs`. Kiểm thử edge: `bash cloudflare/run-edge-integration.sh`.

## Giới hạn

Render Free có thể khởi động chậm sau thời gian không hoạt động. Một số nền tảng giới hạn truy cập từ máy chủ. Không đảm bảo tất cả URL, định dạng hoặc chất lượng đều khả dụng.

## Tác giả

Nawertyz1405.
