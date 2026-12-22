# Bàn giao bản thử MaskChess

## Diễn tập tại máy

Dùng Node và pnpm theo phiên bản trong repo. Vite chạy chơi chung và bot. Wrangler phục vụ web, API và WebSocket cùng origin.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
pnpm db:migrate:local
pnpm dev:all
```

Mở `http://127.0.0.1:8787/` cho online. Hai profile trình duyệt hoặc hai cửa sổ cách ly cookie có thể tạo/nhập cùng mã, sẵn sàng, đi, mất kết nối và tái đấu. Chế độ Google có cấu hình mẫu riêng trong `apps/api/.dev.vars.example`. Dùng tài khoản giả ở cổng 8788 khi chạy E2E. Cấu hình mặc định tắt tài khoản giả và xếp hạng.

```sh
pnpm exec playwright install chromium webkit
pnpm test:e2e
```

Máy đã có Chrome có thể đặt `HC_CHROME_EXECUTABLE` để chạy riêng project `chromium`. Dùng `HC_LOAD_URL`, `HC_LOAD_ROOMS` và `HC_LOAD_SECONDS` để chỉnh bài tải loopback. Giá trị mặc định là cổng 8790, 20 phòng và 600 giây. Dùng D1 local riêng để tránh dữ liệu và giới hạn tạo bàn của lượt trước.

```sh
pnpm db:migrate:local --persist-to .wrangler/load
pnpm --filter @hidden-chess/api exec wrangler dev --local --port 8790 --persist-to .wrangler/load
pnpm test:load:local
```

## Staging Cloudflare

Worker `hidden-chess-staging` phục vụ giao diện, API và WebSocket tại [workers.dev](https://hidden-chess-staging.nbkfucs.workers.dev/). Binding `DB` dùng D1 cùng tên tại APAC. `ROOMS` dùng Durable Objects SQLite. Staging bật online cho khách và tắt chat, xếp hạng, đăng nhập thử. Push lên main kích hoạt GitHub Actions và Workers Builds cho Worker production [`maskchess`](https://maskchess.online/). Giữ thư mục gốc của repo và lệnh `npx wrangler deploy`. File `wrangler.jsonc` ở gốc tự chạy `pnpm build` trước khi đóng gói. Kiểm tra bằng `npx wrangler deploy --dry-run`. Worker production dùng chung D1 và R2 với staging nhưng có Durable Objects riêng. Hãy dùng cùng một địa chỉ Worker cho hai người chơi. Cấu hình gốc cần được cập nhật cùng apps/api/wrangler.jsonc khi đổi binding.

Triển khai thủ công từ thư mục gốc với tài khoản Cloudflare đã được cấp quyền. Kiểm tra đúng tài khoản và database trước khi áp dụng migration.

```sh
pnpm --filter @hidden-chess/api exec wrangler whoami
pnpm build
pnpm --filter @hidden-chess/api exec wrangler deploy --env staging --dry-run
pnpm --filter @hidden-chess/api exec wrangler d1 migrations apply DB --env staging --remote
pnpm --filter @hidden-chess/api exec wrangler deploy --env staging
curl -fsS https://hidden-chess-staging.nbkfucs.workers.dev/api/health
```

Với production, liệt kê migration đang chờ trước khi đẩy lên main. Khi đã được duyệt, áp dụng migration tương thích với Worker đang chạy rồi xác nhận danh sách trống. Ví dụ, bản nhiều ván cần `0009_active_games.sql` để ghép trận online.

```sh
pnpm --filter @hidden-chess/api exec wrangler d1 migrations list DB --config ../../wrangler.jsonc --remote
pnpm --filter @hidden-chess/api exec wrangler d1 migrations apply DB --config ../../wrangler.jsonc --remote
pnpm --filter @hidden-chess/api exec wrangler d1 migrations list DB --config ../../wrangler.jsonc --remote
```

Sau khi phát hành, thử ghép giao hữu và xếp hạng đến khi mở được bàn cờ. `/api/health` chỉ xác nhận Worker trả lời HTTP.

Khi chuyển tài khoản, tạo D1 riêng và cập nhật ID, APP_ORIGIN cùng địa chỉ kiểm tra. Để bật đăng nhập Google và chuẩn bị phát hành, thực hiện các bước sau.

- Đưa `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` vào kho secret của môi trường. Đặt `LOCAL_TEST_AUTH=false` và `RANKED_ENABLED=false` khi khởi động.
- Với Worker `maskchess`, thêm `https://maskchess.nbkfucs.workers.dev/api/auth/callback/google` vào Authorized redirect URIs của OAuth client.
- Bảo toàn schema cũ trong mỗi bản nâng. Xác nhận toàn bộ migration trên bản sao dữ liệu. Sao lưu D1 và kiểm tra khôi phục vào cơ sở riêng. Giữ Durable Objects của ván đang chạy và outbox; sao lưu D1 độc lập không chứa state DO.
- Smoke hai thiết bị và hai mạng, xác nhận callback thật, đi 10 nửa nước, reload, mất mạng, tặng giờ, chọn phong cấp, đầu hàng và tái đấu. Kiểm tra gameId, revision, kết quả, không có quân kín trong snapshot và p95 dưới 500 ms trên mạng thử theo mục tiêu dự án.
- Kiểm tra bộ quân A–F, hồ sơ, cập nhật Elo, mốc mở khóa và rollback trên staging với tài khoản thử. Đo lượt kết nối lại, timeouts, lệnh trùng, p95 và thời gian outbox còn chờ. Log vận hành chỉ gồm mã lỗi, gameId giả danh và số liệu.

Diễn tập cấu hình staging trên loopback bằng các lệnh sau. Health cần trả 200, tạo bàn bằng phiên khách cần thành công.

```sh
pnpm build
pnpm --filter @hidden-chess/api exec wrangler d1 migrations apply DB --local --env staging --persist-to .wrangler/staging-smoke
pnpm --filter @hidden-chess/api exec wrangler dev --env staging --local --port 8792 --var APP_ORIGIN:http://127.0.0.1:8792 --persist-to .wrangler/staging-smoke
```

## Tạm dừng và khôi phục

- `RANKED_ENABLED=false` dừng ván xếp hạng mới và tái đấu xếp hạng mới. Ván đã nhận hai khóa có thể hoàn tất, và outbox đã ghi tiếp tục chốt điểm.
- `ONLINE_ENABLED=false` tạm ngừng tạo và gia nhập phòng qua API. Người đang có ghế vẫn kết nối lại và hoàn tất. `CHAT_ENABLED=false` tắt gửi và phát nội dung chat.
- Xác định phạm vi lỗi trước khi đổi phiên bản. Giữ namespace DO và database, quay lại bản Worker tương thích schema, chạy smoke và kiểm tra settlements/rating_events theo gameId. Kiểm tra cả khóa xếp hạng và outbox trước khi mở lại.
- Nếu phải phục hồi D1, dùng bản khôi phục tách biệt để đối chiếu các gameId mới và settlement đã chốt. Chỉ chuyển lưu lượng sau khi kiểm tra đối soát.

Quyết định phát hành công khai vẫn cần cấu hình có quyền, thử Google thật, diễn tập trên staging và phản hồi theo phiếu 10 ván ở [docs/07](07-release.md). Ảnh trình duyệt và số liệu giả lập được ghi trong PROGRESS.

## Tài sản bản thử

- Bộ quân SVG trong `apps/web/public/pieces` được vẽ cho dự án. Hai PNG trong `design` là tài liệu tham khảo và không vào bản build web.
- Giao diện dùng font hệ thống. Âm đi, ăn, chiếu và kết thúc được tạo bằng Web Audio. Emoji chat và ảnh đại diện động vật do hệ điều hành hiển thị.
- Cấu hình kiểm thử `apps/api/wrangler.test.jsonc` dùng fixture ở cổng loopback 8788. Cấu hình Worker phát hành nạp entrypoint riêng trong `apps/api/src`.
