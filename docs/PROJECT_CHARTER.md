# Project Charter – Naw Downloader 0.7

| Mục | Nội dung |
|---|---|
| Sản phẩm | Website xem trước + API + Phím tắt iOS để lưu nội dung **công khai** mà người dùng có quyền lưu (TikTok, Douyin, Instagram, Threads, Facebook, X, Pinterest, Xiaohongshu, Snapchat, Bilibili). |
| Bối cảnh | Bản 0.6.0 đang chạy trên Render Free (`naw-downloader-api.onrender.com`), Phím tắt Beta 5 gọi thẳng Render. Yêu cầu: hoàn thiện chức năng tải, tương thích iPhone, đánh giá phương án thay yt-dlp trên Cloudflare Workers, **không cắt chức năng để ép chuyển hạ tầng**, ưu tiên gói Free. |
| Mục tiêu đo được | (1) Video TikTok tải được khi yt-dlp lỗi; (2) M4A không phụ thuộc ffmpeg; (3) các nền tảng đã phân tích được thì tải được; (4) chống lạm dụng (rate limit, chặn diagnostic); (5) CPU xử lý ZIP giảm ≥ 10×; (6) edge Cloudflare chạy thật, có minh chứng. |
| Ngoài phạm vi | Nội dung riêng tư, vượt cơ chế bảo vệ (DRM, chữ ký YouTube/PO token), lưu tài khoản/cookie mạng xã hội của người dùng. |
| Database | **Không có.** Dịch vụ không lưu dữ liệu người dùng; snapshot phân tích chỉ nằm trong bộ nhớ, có hạn. Vì vậy không tạo D1 (không có dữ liệu để làm nguồn chân lý). |
| Ràng buộc | Cloudflare Free (10 ms CPU/request), Render Free (ngủ khi rảnh), không phát sinh chi phí khi chưa được duyệt; không chuyển production khi chưa được chủ dự án đồng ý. |
| Rủi ro chính | Nền tảng đổi cấu trúc trang; IP máy chủ bị chặn; Render cold start; điều khoản nền tảng. |
| Bàn giao | Mã nguồn 0.7.0, edge Worker, tài liệu SDLC, minh chứng kiểm thử, hồ sơ nghiệm thu. |
