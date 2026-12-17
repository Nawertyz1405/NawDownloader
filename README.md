# Naw Downloader

Công cụ xem trước và tải video, ảnh, âm thanh công khai (TikTok, Douyin, Facebook, X…) mà bạn có quyền lưu. Có website và phím tắt iPhone.

**Dùng ngay:** https://naw-downloader-api.onrender.com/preview · **Phím tắt iPhone:** [NawDownloader-signed.shortcut](https://github.com/Nawertyz1405/NawDownloader/releases/download/ios-v0.1.0-beta.5/NawDownloader-signed.shortcut)

## Cài và chạy

Cần Node.js 22 trở lên.

```bash
npm install
npm start
```

Mở http://localhost:3000/preview.

## Cách dùng

- **Website:** dán link → bấm phân tích → chọn tải video, ảnh hoặc âm thanh M4A.
- **iPhone:** mở file phím tắt → **Thêm phím tắt**. Trong TikTok/Douyin chọn **Chia sẻ → NawDownloader-signed**, hoặc sao chép nhiều link (mỗi dòng một link) rồi chạy phím tắt để tải hàng loạt.

Chỉ tải nội dung công khai bạn có quyền lưu. Render gói Free có thể mất khoảng một phút để khởi động ở lần mở đầu.

## Kiểm thử

`npm test`

Tài liệu chi tiết (API, cấu hình, iOS): [docs/CHI_TIET.md](docs/CHI_TIET.md) · [ACCEPTANCE_REPORT.md](ACCEPTANCE_REPORT.md)
