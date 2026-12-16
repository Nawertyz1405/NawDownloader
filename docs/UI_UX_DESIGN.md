# Thiết kế UI/UX – trang `/preview`

## Đánh giá bản gốc
Màu nhấn xanh `#385ce9` + nền xám xanh – phong cách mặc định dễ gặp; chữ phụ `#bec7d4`/`#aeb7cb` trên nền trắng không đạt tương phản; danh sách nền tảng thiếu các nền tảng đã hỗ trợ.

## Token mới (không gradient, không tím/xanh mặc định)
| Token | Giá trị | Dùng cho | Tương phản |
|---|---|---|---|
| accent | `#c2410c` | Nút chính, liên kết | 5,18:1 trên trắng; 4,75:1 trên nền |
| bg | `#f6f5f3` | Nền trang (ấm, trung tính) | – |
| accent-soft | `#fff7ed` / viền `#fed7aa` | Khối thông tin | chữ accent 4,88:1 |
| success | `#1e6b4a` | Trạng thái thành công | 6,45:1 |
| border-control | `#8a8580` | Viền ô nhập | 3,65:1 (≥ 3:1 cho thành phần UI) |
| border-muted | `#b8b2ac` | Đường kẻ trang trí | – |

## Trợ năng
Ô nhập có `aria-label` và placeholder mô tả đủ nền tảng; nút có `min-height: 44px`; nút bị vô hiệu dùng `#b8b2ac` (WCAG miễn yêu cầu tương phản cho thành phần vô hiệu); không tràn ngang ở 390 px; `prefers-reduced-motion` không bị ảnh hưởng (không có animation trang trí).

Ảnh trước/sau: `docs/screenshots/{before,after}-{iphone,desktop}.png`.
