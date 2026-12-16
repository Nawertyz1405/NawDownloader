# Ma trận truy vết

| Yêu cầu | Thiết kế / mã | Test | Minh chứng |
|---|---|---|---|
| FR-01 | `inspect.mjs`, `social-inspect.mjs`, parser theo nền tảng | social-inspect, tiktok-photos, douyin-*, instagram-* | npm-test.log |
| FR-02 | `photo-download.mjs` | photo-download (10) | npm-test.log, cpu-bench |
| FR-03 | `video-download.mjs`, `tiktok-video.mjs` | video-download (12), tiktok-video (6) | workers-egress-probe.json |
| FR-04 | `chooseBestFormat`, `GENERIC_VIDEO_PLATFORMS` | generic-platforms (5) | npm-test.log |
| FR-05 | `m4a.mjs`, `audio-download.mjs` | m4a (5), audio-download (8) | fixtures sha256, cpu-bench |
| FR-06 | `video-batch.mjs` | video-batch (5) | npm-test.log |
| FR-07 | `inspect.mjs` | server/inspect | – |
| FR-08 | `CAPABILITIES` trong `server.mjs` | server (3), edge #3 | cloudflare-edge-deploy.json |
| FR-09 | `ios/build.py` | 17 Python | ios-unittest.log |
| FR-10 | `cloudflare/src/index.mjs` | edge 8/8 | edge-integration-local.log, remote |
| NFR-01 | allowlist, `bounded()` | tiktok-video, edge #4,#5,#7 | SECURITY_REPORT |
| NFR-02 | `clientKey`, `rateLimited` | rate-limit (3), edge #8 | – |
| NFR-03 | CRC32 native | cpu-bench | PERFORMANCE_REPORT |
| NFR-06 | `public/preview.html` | preview-ui (5), Playwright | screenshots |
| NFR-07 | Render Free + Workers Free | – | ARCHITECTURE §5 |
