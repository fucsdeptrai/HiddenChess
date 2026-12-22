# MaskChess · Kế hoạch phát triển với Codex
Bản 1.0 • Dựa trên MVP 0.3 và quyết định chọn Joker • Web tiếng Việt, ưu tiên điện thoại

**Đích đầu tiên là chơi trọn một ván trên cùng máy.** Sau đó mở lần lượt đấu máy, bàn mời, Elo và bộ sưu tập. Mọi mốc đều thuộc phạm vi phát hành đầu tiên. Bộ tài liệu dưới đây mô tả phạm vi phát hành đầu tiên. Xem PROGRESS.md để biết phần đã triển khai.

## Chơi thử trên Cloudflare

[Mở MaskChess](https://maskchess.nbkfucs.workers.dev/).

[Mở bản staging](https://hidden-chess-staging.nbkfucs.workers.dev/). Bản này mở ghép nhanh và bàn mời với tài khoản khách. Google OAuth, chat và đấu xếp hạng chưa bật. Xem [hướng dẫn triển khai](docs/release-runbook.md#staging-cloudflare).

## Cấu trúc dự án

- `apps/web/` chứa giao diện React. Các mẫu HTML trong `src/stitch/templates/` được nạp khi chạy ứng dụng.
- `apps/api/` chứa Cloudflare Worker và cấu hình D1, R2, Durable Objects.
- `packages/` chứa luật chơi, xử lý ván đấu và bot.
- `migrations/` chứa các thay đổi D1 theo thứ tự áp dụng.
- `tests/` chứa kiểm thử trình duyệt và dữ liệu thử. Kiểm thử đơn vị nằm cạnh mã nguồn.
- `scripts/` chứa các lệnh hỗ trợ phát triển.
- `design/` chứa ảnh tham khảo và [hướng dẫn thiết kế](design/design-system.md).
- `docs/` chứa đặc tả, kế hoạch, hướng dẫn và bằng chứng kiểm thử trong `evidence/`.

Giữ các file mẫu `.env.example`, `apps/api/.dev.vars.example` và `pnpm-lock.yaml` trong Git. Đặt biến riêng của Worker trong `apps/api/.dev.vars`. Dữ liệu D1 và R2 giả lập nằm trong `apps/api/.wrangler/` trên máy phát triển.

## Chạy bản local

Trong bản clone sạch, dùng Node theo `.node-version` và cài pnpm đúng phiên bản ghi trong `package.json`.

```sh
npm install --global pnpm@11.17.0
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` áp dụng migration D1 local rồi chạy Vite và API Wrangler (cổng 8787). Mở [sảnh dev](http://localhost:5173/), chọn thời lượng và bấm **Ghép trận nhanh**. Mục **Bảng xếp hạng** ở sảnh hoặc địa chỉ [/?view=leaderboard](http://localhost:5173/?view=leaderboard) hiển thị 200 hồ sơ bot có biệt danh hư cấu, với tổng số hồ sơ mô phỏng ghi ở đầu bảng. Migration `0010_virtual_leaderboard_ratings.sql` đặt Elo riêng theo thể loại cho các hồ sơ này. Bảng hiển thị số ván và tỉ lệ thắng mô phỏng cho bot. Để thử với hai người, dùng một cửa sổ thường và một cửa sổ ẩn danh, chọn cùng thời lượng trong vòng 5 giây. Nếu chưa có đối thủ, hệ thống ghép bot. Khi dev đang chạy, dùng `pnpm exec playwright test -c playwright.dev.config.ts` để kiểm tra ghép trận qua Vite.

Để chỉ chơi chung thiết bị hoặc đấu máy mà không chạy API, dùng `pnpm --filter @hidden-chess/web dev`. Ván local lưu trong trình duyệt và không cần biến môi trường.

Để thử bàn mời trong hai phiên trình duyệt độc lập, chạy `pnpm db:migrate:local` rồi `pnpm dev:all` và mở `http://127.0.0.1:8787/`. Xem [sổ tay bàn giao](docs/release-runbook.md) để chạy E2E, đo tải và cấu hình OAuth hoặc môi trường phát hành.

```sh
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
```

## Bản đồ tài liệu

| Câu hỏi | File |
|---|---|
| Luật nào đã chốt, luật nào được đề xuất? | [01 · Luật và phạm vi](docs/01-rules.md) |
| Màn hình, Joker và các skin trông thế nào? | [02 · Thiết kế](docs/02-design.md) • [Mẫu mobile](design/mobile.png) • [Bộ quân](design/skins.png) |
| Viết module, bot, đồng hồ thế nào? | [03 · Kiến trúc](docs/03-architecture.md) |
| Server giao tiếp và lưu dữ liệu thế nào? | [04 · Online](docs/04-online.md) |
| Làm việc gì tiếp theo? | [05 · Backlog](docs/05-backlog.md) • [Prompts](docs/PROMPTS.md) • [Tiến độ](PROGRESS.md) |
| Thử lỗi và nghiệm thu ra sao? | [06 · Kiểm thử](docs/06-tests.md) |
| Tốn bao nhiêu, phát hành khi nào? | [07 · Chi phí và vận hành](docs/07-release.md) |

## Điểm dễ làm sai nhất

- Quân úp có hình Joker nhưng vẫn đi theo ô gốc. Hai quân cùng hình có thể đi khác nhau. Luôn hiện vai trò khi chạm.
- Cả chủ quân lẫn bot đều không được biết danh tính ẩn khi chọn nước. Máy chủ có toàn bộ trạng thái và chỉ gửi phần được phép xem.
- Hoàn nước có thể trả quân về trạng thái úp nhưng người chơi vẫn nhớ quân đã lật. Vì thế chỉ bật cho giao hữu.
- Trước khi đầu tư online, thử ít nhất 10 ván với người thật. Ghi riêng phản hồi về độ dễ hiểu, chênh lệch do lật Hậu và lý do muốn tái đấu.
