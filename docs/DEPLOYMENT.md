# Triển khai

## Backend (Render – production hiện tại)
Build `npm install`, start `npm start`, Node ≥ 20 (khuyến nghị 22). Biến tùy chọn: `ENABLE_DIAGNOSTIC_ROUTES`, `TIKTOK_VIDEO_ORDER`. Deploy 0.7.0 = trigger deploy service `naw-downloader-api` từ commit 0.7.0. Rollback: redeploy commit trước. **Chưa thực hiện – chờ chủ dự án đồng ý.**

## Edge (Cloudflare Workers Free)
```bash
cd cloudflare && npm install && npx wrangler deploy
```
Hoặc chạy workflow `Deploy Cloudflare edge` (thủ công, cần secret `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, environment `production`).
Đã deploy 17/12/2026: `https://naw-downloader-edge.<account>.workers.dev` (lần 2: etag `75698610…`, bundle sha256 `3e04defe…7f97` = đúng bản build từ mã nguồn này). Gỡ: xóa Worker trong dashboard, không ảnh hưởng Render.

## Phím tắt iOS
`NAW_API_BASE=https://…/api/ python3 ios/build.py` → `bash ios/sign.sh` trên Mac. Mặc định vẫn trỏ Render (hash build không đổi so với workflow ios-beta).

## CI
`test.yml`: kiểm cú pháp, 132 test Node, build + test Phím tắt, job `edge-integration` (wrangler dev + backend thật).
