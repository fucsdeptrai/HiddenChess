# Bằng chứng kiểm thử local

Máy macOS arm64, Node 24.24.0 và pnpm 11.17.0. Dữ liệu trận, cookies và hồ sơ đều được tạo trong môi trường kiểm thử.

| Hạng mục | Lệnh hoặc thiết lập | Kết quả |
|---|---|---|
| Q01 | `pnpm install --frozen-lockfile` và `pnpm build` trên bản sao sạch | Qua với ba migration D1 local |
| T03–T05, T09, T10, T16 | `pnpm test` | 35 ca qua, 7 file. Bao gồm 1.000 seed khai cuộc, phát lại 100 ván, đồng hồ giả và D1 khởi động lại |
| B03 | 50 seed, tối đa 200 ply và 4 ms mỗi quyết định trong bài đo | 3.383 lệnh, 0 lỗi, 0/50 ván chạm trần, p50 4,04 ms, p95 4,33 ms |
| Q02 | `pnpm test:e2e` với Chromium, WebKit và iPhone 13 giả lập | 36 ca E2E. Bàn chung, bot, 2 context online, 10 nửa nước, mất ack, hết hạn mã, mất mạng lúc phong cấp, chat, Elo và skin |
| Q03 | `pnpm test:load:local` với 20 phòng trên bản sao sạch | 602 giây, 5.686 lệnh, 484 retry ID, 190 lần nối lại, 6 ván kết thúc trong khoảng đo và 0 lỗi. p50 7,19 ms, p95 28,87 ms. RSS tiến trình tạo tải ở cuối lượt 159 MiB. Trong 10 mẫu cuối, Workerd đạt tối đa 16,5% CPU và 279 MiB RSS |
| Q04 | `pnpm audit --prod --audit-level high` và rà cấu hình Worker | Registry không báo lỗ hổng đã biết. Worker mặc định trả 404 cho đăng nhập giả và không chạy đường dẫn fixture |
| T11 | Khởi tạo OAuth qua Worker local với cấu hình mẫu | HTTP 200, URL authorize trỏ đúng Google, callback đúng origin, có OAuth state và PKCE S256. Chưa xác thực với tài khoản Google thật |
| Q05 | Wrangler staging trên loopback và bản sao SQLite D1 | Health 200, tạo bàn 503 khi tắt online. Khôi phục sang file riêng, `PRAGMA integrity_check` đạt, giữ đủ 3 migration và hồ sơ mẫu |
| Smoke cấu hình mặc định | 2 phòng ở cổng 8787 trong 12 giây | 14 lệnh, 2 retry, 0 lỗi, p95 27,13 ms |

Ảnh giao diện [desktop](t06-desktop.png) và [điện thoại cảm ứng](t06-mobile.png) dùng bàn ban đầu với dữ liệu giả. Cấu hình thử nghiệm trình duyệt không yêu cầu khóa OAuth.

Q06 cần Google OAuth đã cấu hình, hai thiết bị thật trên môi trường staging được phép và phản hồi 10 ván người thật. Số liệu local chỉ mô tả bài kiểm thử giả lập.

## Đo tải ghép nhanh

Chạy Worker thử nghiệm ở cổng 8790 với dữ liệu tách riêng. Chạy lệnh cuối trong một terminal khác sau khi Worker sẵn sàng.

```sh
pnpm build
quick_storage=$(mktemp -d)
pnpm db:migrate:local --persist-to "$quick_storage"
CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV=false pnpm --filter @hidden-chess/api exec wrangler dev --config wrangler.test.jsonc --env-file "$PWD/.env.example" --local --port 8790 --persist-to "$quick_storage"
node scripts/load-quick-local.mjs
```

Kịch bản đầu gửi 100 yêu cầu ghép cùng thời lượng, xác nhận đúng 50 bàn và gửi một nước đồng thời từ mỗi bàn. Kịch bản hai mở từng cặp phiên ở hai mốc thời gian khác nhau để đi qua mốc chờ bot tự nhiên, giữ đủ 100 kết nối rồi gửi một nước đồng thời ở mỗi bàn bot. Mỗi khách mô phỏng một IP riêng. Bài đo dùng D1 và Workerd local, có lịch sử ván ngắn và không kiểm tra giới hạn production hay 100 khách mới sau cùng một IP.

| Kịch bản | Kết quả local |
|---|---|
| 100 người, 50 ván người với người | p95 từ gửi yêu cầu đến nhận ván 1,71 giây. p95 xác nhận nước đi trong đợt gửi đồng thời 114 ms. |
| 100 người, 100 ván với bot | p95 từ gửi yêu cầu đến nhận ván bot 5,07 giây. p95 xác nhận nước đi khi mở lần lượt 53 ms. Khi 100 người gửi nước gần đồng thời, p95 từ nước người đến nước bot 4,54 giây. |

Cả hai kịch bản hoàn thành đủ số ván và thao tác dự kiến. Phép đo bot bao gồm xử lý lệnh người, lịch alarm, tính nước và gửi cập nhật qua WebSocket.
