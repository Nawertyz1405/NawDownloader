# Naw Downloader – Cloudflare edge

Worker `naw-downloader-edge` đứng trước API Node (Render). Không có database: NawDownloader không lưu dữ liệu người dùng, nên không cần D1.

| Đường dẫn | Xử lý |
|---|---|
| `GET /preview` | Worker tự phục vụ giao diện (CSP, `frame-ancestors 'none'`) |
| `GET /edge-health` | Trạng thái của Worker |
| `/api/diagnostic/*` | Chặn tại edge (404) |
| `/`, `/health`, `/api/*` | Proxy sang `BACKEND_ORIGIN`. Chỉ GET/POST, thân ≤ 32 KB. `X-Forwarded-For` lấy từ `CF-Connecting-IP`, giá trị giả từ client bị bỏ. Phản hồi được stream (ZIP/MP4/M4A lớn không bị đệm trong Worker). |
| Mạng tới backend lỗi | 502 `BACKEND_UNREACHABLE` |

## Chạy và kiểm thử
```bash
cd cloudflare && npm install
npm run dev                         # http://localhost:8787
bash run-edge-integration.sh        # backend thật + wrangler dev, 8 kiểm tra
npm run deploy                      # cần đăng nhập wrangler / CLOUDFLARE_API_TOKEN
```

URL đang chạy (staging edge, 17/12/2026): https://naw-downloader-edge.<account>.workers.dev – minh chứng tại `docs/evidence/remote/`.
Phím tắt iOS vẫn gọi Render trực tiếp; đổi sang edge là quyết định chuyển đổi production của chủ dự án.
