# Naw Downloader trên iPhone • 14/12/2026

## Backend 0.7.0 • 17/12/2026 (chưa deploy lên Render)

Phím tắt Beta 5 không đổi và vẫn gọi Render 0.6.0. Mã 0.7.0 thêm đường tải video TikTok không qua yt-dlp, M4A thuần JS và giới hạn 12 lượt tải/phút/IP. Với Phím tắt, mỗi nhóm hai video tính một lượt, nên danh sách 24 nhóm trong một phút sẽ gặp 429. Phím tắt đã bỏ qua nhóm lỗi; khuyến nghị thêm thời gian chờ khi nhận 429 trong beta kế tiếp. Chưa thử trên iPhone. Xem `ACCEPTANCE_REPORT.md`.


## Beta 5 • Tải nhiều video

[Bản đã ký](https://github.com/Nawertyz1405/NawDownloader/releases/download/ios-v0.1.0-beta.5/NawDownloader-signed.shortcut) • SHA-256 `3af9c7e0f82dac8d2fcd9c15a464dbb3c280064e760ba6eced6ca3165426e1b1`. Đã đối chiếu 475 tác vụ và chuỗi chứng thư. Backend triển khai trên Render từ main tại a4b305c. Giữ nguyên luồng đơn của Beta 4 và thêm lựa chọn gom video sau khi phân tích. Hàng đợi dùng bảng nhớ tạm cục bộ và chỉ gửi các URL đã lọc khi tải.

| Thử nghiệm API Render | Kết quả thực tế |
|---|---|
| Một link TikTok và một link Douyin | 42,63 giây, ZIP 2.448.104 byte, kiểm tra CRC và ffprobe. Hai MP4 HEVC 1080 × 1920 và H.264 720 × 1280 đều có AAC |
| Bài ảnh và video Douyin | 10,43 giây, ZIP chỉ có một MP4 đúng nội dung |
| Chỉ có bài ảnh | JSON NO_USABLE_VIDEO, không tạo video |

Kiểm thử tự động đạt 103 trên main, 112 Node và 17 Python trên nhánh iOS. Các bộ Node có phần trùng nhau. Đã thử đồng thời hai tác vụ giả lập, giải phóng khóa khi lỗi, nhận diện kết quả trùng và chia danh sách 2, 3, 15, 34, 101 link. Thời gian API chưa bao gồm thao tác trên thiết bị.

Chưa kiểm thử iPhone, bao gồm quyền truy cập, hàng đợi, giải nén và lưu. Nếu máy chủ bận, trả lỗi JSON hoặc không có tệp, nhóm đó được bỏ qua. Nếu iOS ngắt mạng hoặc ngừng phím tắt, các nhóm còn lại chưa được tải. Chống trùng URL chính xác và so sánh SHA-256 trong một lượt, không kiểm tra video có sẵn trong thư viện.

Các kết quả bên dưới là lịch sử thử nghiệm trước Beta 5.

## Beta 4 • Ảnh Douyin

[Tải Beta 4](https://github.com/Nawertyz1405/NawDownloader/releases/download/ios-v0.1.0-beta.4/NawDownloader-signed.shortcut) • SHA-256 `9317726c4d2267a15ce8c8e0cf6e96631ae82598cfdfdddd3343b5007529f401`. Đã đối chiếu 419 tác vụ và chuỗi chứng thư sau khi ký.

- Beta 3 chỉ nhận TikTok ở nhánh ảnh. Beta 4 hỗ trợ thêm Douyin, kiểm tra downloadable, originalSourceKind và URL gốc HTTPS trên douyinpic.com. Chỉ tải mục đã chọn. Dữ liệu phải qua tác vụ nhận diện ảnh trước khi lưu. Trên iOS có thể phát sinh quyền mạng riêng cho từng tên miền.
- Thử thực tế một bài một ảnh. Lần đầu phân tích trả 422, lần kế tiếp có phiên hợp lệ. Render trả 500 khi tải ảnh. URL gốc trả 200 WebP hợp lệ. Đã kiểm tra mẫu URL trên 44 mục thuộc 5 bài, không đồng nghĩa đã tải hết 44 ảnh.
- 14 kiểm thử Python và 107 kiểm thử Node đạt. Kiểm thử mới bao gồm URL lẫn tiếng Trung, lựa chọn chỉ số không liên tiếp và kiểm tra tên miền. Chưa chạy bản này trên iPhone. Chưa xác nhận mọi máy chủ ảnh luôn hoạt động. Thiết bị có thể tự dừng trước khi đọc lỗi HTTP.
- Các kết quả phía dưới thuộc phiên bản cũ.

## Beta 3 • Sửa điều kiện kiểm tra dữ liệu

[Tải Beta 3](https://github.com/Nawertyz1405/NawDownloader/releases/download/ios-v0.1.0-beta.3/NawDownloader-signed.shortcut). SHA-256 `8d293f1679578b56685c11cbbcaf678283ed0f598180411f9d6e30793fb817d8`.

Beta 2 dùng nhầm mã 100 (có giá trị) khi kiểm tra dữ liệu trống. Vì vậy liên kết khớp mẫu lại kích hoạt cảnh báo và kết thúc trước POST /api/inspect. So sánh hai bản cho thấy chỉ 28 điều kiện thay đổi, trong đó có kiểm tra URL, trường bắt buộc, đuôi tệp và chỉ số trùng. Mã kiểm tra trống là 101.

Ba kiểm thử hồi quy trong ios/test_conditions.py tái hiện lỗi với bản dựng Beta 2 và đạt sau khi sửa. Tổng cộng 9/9 kiểm thử Python, 107/107 kiểm thử Node đạt. Đã đối chiếu 362 tác vụ sau ký và kiểm tra chuỗi chứng thư. Kiểm thử mô phỏng điều kiện trong plist, chưa thực thi trên iPhone. Các số đo API dưới đây thuộc các lần trước.

## Beta 2 • Nhận liên kết TikTok

[Beta 2 đã ký](https://github.com/Nawertyz1405/NawDownloader/releases/download/ios-v0.1.0-beta.2/NawDownloader-signed.shortcut) • SHA-256 `97ec0fba1b3f60dab6dad978b6b218156996d087057aa5a2bdb3eadf3a1baaef`. Chuỗi chứng thư tới Apple Root CA G3 và 362 tác vụ đã đối chiếu. Tệp chỉ chứa mã phím tắt. Không gửi ảnh màn hình tới dịch vụ ký.

- Beta 1 đã xuất hiện trong bảng chia sẻ trên iPhone. Người dùng gặp ô nhập Văn bản. Chưa có dấu vết thực thi từng bước để khẳng định chính xác tác vụ gây lỗi.
- Beta 2 đọc ExtensionInput trực tiếp trong trường WFTextTokenString. Dùng hành vi lấy clipboard của iOS khi không có đầu vào. Không có tác vụ yêu cầu nhập. Kiểm tra URL TikTok, URL trong lời mời chia sẻ và dấu câu. Đổi biểu tượng sang mũi tên tải xuống.
- Mở luồng video và âm thanh TikTok. Mẫu công khai từ bài thử wallpaper tải được MP4 HEVC 1080 × 1920 với AAC và M4A AAC, xác nhận bằng ffprobe. Phân tích 20,69 giây, tải video 33,97 giây, tải âm thanh 21,28 giây từ cùng phiên. Một mẫu vt.tiktok.com bị 422 UPSTREAM_RESTRICTED. Đây là mẫu của repo, chưa có URL cụ thể từ ảnh màn hình.
- 107 kiểm thử Node và 6 kiểm thử Python đạt. Chưa chạy Beta 2 trên iPhone. Bảng kết quả phía dưới ghi lịch sử Beta 1.

## Beta 1 đã ký qua Shortcuty

[Tải tệp đã ký](https://github.com/Nawertyz1405/NawDownloader/releases/download/ios-v0.1.0-beta.1/NawDownloader-signed.shortcut). Dịch vụ ký trả HTTP 200, chế độ anyone và tệp AEA1 46184 byte. Mã SHA-256 của bản ký là `700b891ee910f509d85a9867bbfdbe3323deed9dc67356fce6da8ef1d26b3eb2`. Đã đối chiếu mã băm đầu vào và đầu ra, kiểm tra chuỗi chứng thư tới Apple Root CA G3 và giải nén để so sánh toàn bộ 363 tác vụ. Không thay đổi tác vụ. Phiên bản trình tạo được cập nhật, tên workflow được bỏ khỏi plist và có thêm hai danh sách trống về đầu ra và tác vụ nhanh. Chưa có kết quả xác thực chữ ký của ứng dụng Phím tắt trên iPhone.

## Đo trên cùng bài TikTok

Mỗi lượt dùng một lần POST /api/inspect và cùng URL, snapshotId cho tất cả yêu cầu tải. So sánh ba ảnh đầu tiên trên cùng phiên. Thời gian tính từ lúc gọi tới lúc nhận xong phản hồi, gồm chi phí kết nối và đường truyền. Thứ tự thử luôn là tải riêng rồi tải nhóm. Cache có thể ảnh hưởng kết quả.

| Lượt | Phân tích | Ba yêu cầu riêng | Một ZIP | Giảm thời gian tải |
|---|---:|---:|---:|---:|
| 1 | 11,692 s | 7,865 + 5,736 + 5,089 = 18,690 s | 6,635 s | 64,5% |
| 2 | 6,634 s | 6,310 + 4,809 + 5,724 = 16,843 s | 5,835 s | 65,4% |

Lượt 2 đối chiếu từng byte ba ảnh tải riêng với ba mục ZIP theo thứ tự. Tệp JPEG có kích thước 261418, 369638 và 273849 byte. ZIP có 905275 byte. Chạy lại bằng `python3 verify_ios.py --compare URL` với bài ảnh công khai có quyền lưu. Công cụ không ghi tệp ảnh ra đĩa. Chưa đạt mục tiêu phân tích dưới hai giây. Không có số đo từ phím tắt Naw cũ hoặc MonMedia trên thiết bị.

Một lượt độc lập tải 9 ảnh qua 3 ZIP trong 6,526 + 6,062 + 6,344 giây sau 7,439 giây phân tích. Kiểm tra CRC, chữ ký định dạng ảnh và SHA-256 cho thấy 9 tệp khác nhau. Ba ảnh tối đa 24 MiB theo giới hạn 8 MiB mỗi ảnh, dưới mức 28 MiB của backend. Nhóm còn đúng một ảnh dùng /api/download/image. Với 15 và 34 ảnh cần lần lượt 5 và 12 yêu cầu tải nếu mọi nhóm thành công.

## API thật

| Mẫu | Quan sát | Phạm vi bản thử |
|---|---|---|
| TikTok một ảnh | 200 JPEG 494370 byte, tải 6,582 s | Bật ảnh |
| TikTok 9 ảnh | Tải đủ trong phép thử trên. Có lượt khác trả 429 PHOTO_BUSY | Bật ảnh |
| TikTok video | 422 UPSTREAM_RESTRICTED | Tắt |
| Douyin video | 200 video/mp4, ftyp, 1942722 byte trong 10,743 s. Thử lại có 422. Mẫu khác trả VIDEO_METADATA_FAILED | Bật có điều kiện, thiếu ổn định |
| Douyin âm thanh | 200 audio/mp4, 120947 byte trong 19,081 s. Mẫu khác 454205 byte, ffprobe nhận AAC, chưa xác nhận phát hết | Bật có điều kiện |
| Douyin ảnh | Có lần nhận 34/34 mục hoặc 6/6 mục có downloadable, tải trả 500 hoặc 429. Có lần phân tích 422 | Tắt |
| Instagram | 422 INSTAGRAM_PUBLIC_ACCESS_RESTRICTED | Tắt |
| Threads | 200 nhưng loại unknown, không có mục tải được | Tắt |
| Facebook | Đường dẫn trang video trả 422 SOCIAL_EXTRACTION_FAILED. Chưa kiểm tra bài video cụ thể | Tắt |
| Pinterest, Xiaohongshu, X, Snapchat, YouTube, Bilibili | Kiểm tra định tuyến với URL mẫu trả 501 INSPECTOR_NOT_CONFIGURED | Tắt |
| URL HTTP và snapshot sai | 400 UNSUPPORTED_URL và 409 INSPECTION_EXPIRED | Không tự phân tích lại |
| Worker naw-downloader.nguyenyenngan1405.workers.dev | POST /api/shortcut/inspect trả 404 NOT_FOUND | Gọi thẳng Render |

## Kiểm thử tự động

- 107/107 kiểm thử Node.js đạt, gồm 98 kiểm thử sẵn có. HTTP cục bộ dùng CDN giả lập cho 1, 15, 34 ảnh và lựa chọn 32, 2, 18, 6. Kiểm tra URL lệch, phiên sai, chỉ số trùng, JSON giả ảnh, timeout, lỗi mạng và phiên video, âm thanh. Chưa xác định được nguyên nhân bên trong các phản hồi 500 trên Render.
- 5/5 kiểm thử Python đạt. Kiểm tra tham chiếu UUID, nhóm điều khiển, trường JSON, biểu thức tách nhóm, lọc liên kết, đường dẫn báo lỗi. Không chạy trình thực thi Shortcuts của iOS.
- Tệp tham khảo MonMedia(2).shortcut có vỏ AEA1, luồng LZFSE, Apple Archive và plist nhị phân với 116 tác vụ. Đã xem cách phân nhánh, kiểm tra phần mở rộng và lưu tệp. Một tác vụ mạng trong cấu trúc có thể chạy nhiều lần. Không dùng dịch vụ, nội dung riêng hoặc mã của tệp tham khảo.

## Còn cần xác minh

- [Thử ký trước đây](https://github.com/Nawertyz1405/NawDownloader/actions/runs/49211233793) qua plutil nhưng Apple CLI yêu cầu đăng nhập iCloud. [Lần ký bản 363 tác vụ trên macOS 15](https://github.com/Nawertyz1405/NawDownloader/actions/runs/49315959825). Không dùng plist chưa ký làm bản cài.
- Chưa chạy trên iPhone. Cần xác nhận nhập phím tắt, clipboard, bảng chia sẻ, menu chọn nhiều, chuyển Boolean thành số, giải nén, quyền lưu, từ chối quyền, mất mạng, khởi động nguội, thông báo và số mục thực tế trong Ảnh. Chưa có bài thật 15 ảnh tải thành công.
- Kiểm tra tệp trong phím tắt dựa vào phần mở rộng. Shortcuts có thể dừng trước khi đọc được lỗi HTTP hoặc trả Dictionary thiếu đuôi JSON. Mã kiểm tra MIME và nội dung ảnh nằm ở máy chủ. Đếm sau tác vụ lưu, chưa đọc lại thư viện Ảnh. Không tự chạy lại nhóm sau lỗi để tránh nhân đôi. Không có xem trước thumbnail. Không phát hiện nội dung giống nhau ở hai index khác nhau trong phím tắt.
- Trường downloadable của video là false ngay cả ở mẫu tải được. Phím tắt kiểm tra loại video Douyin và dùng endpoint chuyên biệt để xác nhận tệp. Render hiện chỉ tái sử dụng snapshot ảnh. Nhánh thử bổ sung kiểm tra phiên video, âm thanh và dùng lại kết quả mở rộng liên kết. Nguồn phát còn cần truy vấn khi tải. Chưa chứng minh chất lượng cao nhất ở mọi nguồn.

## Kết quả ký trên máy Mac của GitHub

Cả [macos-latest](https://github.com/Nawertyz1405/NawDownloader/actions/runs/49315614533/job/151744713158) và [macos-15](https://github.com/Nawertyz1405/NawDownloader/actions/runs/49315959825/job/151745939047) tạo 363 tác vụ và báo `NawDownloader.shortcut: OK` khi kiểm tra plist. macOS 15 chạy đủ 5 kiểm thử Python. Lệnh Apple ở cả hai máy trả mã 1 với thông báo `In order to do this, you must be signed into iCloud.` Bước phát hành bị bỏ qua. Hai máy này chưa tạo được bản cài hoặc liên kết iCloud. Cần máy Mac tin cậy đã đăng nhập iCloud trong phiên người dùng chạy Shortcuts.

SHA-256 của plist chưa ký tạo trên Linux từ bản mã đã kiểm tra là `9459acaf76d90123aa35510ae1d0bcaaa47a8967021ddb697818c3a7eda722ac`. Giá trị này chỉ dùng để đối chiếu bản dựng, không xác thực chữ ký Apple.
