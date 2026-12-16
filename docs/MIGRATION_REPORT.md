# Báo cáo migration – Naw Downloader

**Kết luận: KHÔNG ÁP DỤNG (N/A) – có lý do kiểm chứng được.**

- Mã nguồn bản gốc (commit baseline `f025557`) không có ORM, file SQLite, Postgres, Supabase hay KV; `grep -ri "database\|sqlite\|supabase\|prisma\|pg"` trên `src/` không có kết quả liên quan đến lưu trữ.
- Trạng thái duy nhất là snapshot phân tích trong bộ nhớ, sống ngắn, mất khi khởi động lại – không phải dữ liệu nghiệp vụ.
- Do đó không tạo D1 (tạo một database rỗng sẽ trái nguyên tắc "một nguồn chân lý" và không phục vụ nghiệp vụ nào). Không có dữ liệu cần đối soát.
- "Migration" duy nhất là hạ tầng: thêm edge Cloudflare trước Render. Hệ thống cũ (Render) giữ nguyên, Phím tắt iOS chưa đổi địa chỉ.

## Kế hoạch chuyển đổi (chờ đồng ý)
1. Deploy 0.7.0 lên Render (service hiện có). Rollback: redeploy commit cũ trên Render.
2. Chạy lại `docs/TEST_REPORT.md` §3 trên production + thử iPhone thật.
3. Build Phím tắt với `NAW_API_BASE=https://naw-downloader-edge.<account>.workers.dev/api/` (hoặc tên miền riêng), ký, phát hành beta.
4. Theo dõi 429/502 qua Workers Observability một tuần, sau đó mới coi edge là cổng chính.
