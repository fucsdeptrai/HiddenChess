# Cờ vua úp · Kế hoạch phát triển với Codex
Bản 1.0 • Dựa trên MVP 0.3 và quyết định chọn Joker • Web tiếng Việt, ưu tiên điện thoại

**Đích đầu tiên là chơi trọn một ván trên cùng máy.** Sau đó mở lần lượt đấu máy, bàn mời, Elo và bộ sưu tập. Mọi mốc đều thuộc phạm vi phát hành đầu tiên. Bộ tài liệu dưới đây mô tả phạm vi phát hành đầu tiên. Xem PROGRESS.md để biết phần đã triển khai.

## Chơi thử trên Cloudflare

[Mở bản staging](https://hidden-chess-staging.nbkfucs.workers.dev/). Bản này mở ghép nhanh và bàn mời với tài khoản khách. Google OAuth, chat và đấu xếp hạng chưa bật. Xem [hướng dẫn triển khai](docs/release-runbook.md#staging-cloudflare).

## Dùng trong 5 phút

1. Tạo thư mục dự án, giải nén để README.md, AGENTS.md, docs/ và design/ cùng cấp. Nếu đã có repo, đặt cả bộ vào thư mục kế hoạch riêng, giữ nguyên README và AGENTS hiện tại. Khi đó dẫn Codex tới đúng thư mục trong prompt.
2. Mở thư mục dự án trong Codex. Dán đoạn dưới đây. Chưa cần tài khoản dịch vụ để lập trình phần chơi trên máy.
3. Sau mỗi việc, kiểm tra bảng PROGRESS.md, xem diff và chơi thử bản vừa làm. Chọn prompt tiếp trong PROMPTS.md. Mỗi việc có điều kiện bắt đầu, đầu ra và cách kiểm tra riêng.
4. Khi đổi luật, sửa docs/01 trước, ghi phiên bản và bổ sung ca kiểm thử. Đừng để một quyết định chỉ tồn tại trong lịch sử chat.

> Đọc AGENTS.md, README.md, PROGRESS.md và docs/05-backlog.md. Kiểm tra repo và các hướng dẫn hiện có. Triển khai T00, sau khi các kiểm tra đạt thì làm T01. Viết mã thực tế, chạy kiểm thử, sửa lỗi, cập nhật PROGRESS.md. Dừng sau T01, cho tôi biết cách chạy, bằng chứng kiểm thử, việc còn thiếu. Không triển khai lên mạng hay tạo dịch vụ trả phí.

## Chạy bản local

Trong bản clone sạch, dùng Node theo `.node-version` và cài pnpm đúng phiên bản ghi trong `package.json`.

```sh
npm install --global pnpm@11.17.0
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` áp dụng migration D1 local rồi chạy Vite và API Wrangler (cổng 8787). Mở [sảnh dev](http://localhost:5173/), chọn thời lượng và bấm **Ghép trận nhanh**. Mục **Bảng xếp hạng** ở sảnh hoặc địa chỉ [/?view=leaderboard](http://localhost:5173/?view=leaderboard) hiển thị 200 hồ sơ ảo Elo 200–2000 do migration `0005_virtual_leaderboard.sql` nạp và `0006_replace_historical_names.sql` cập nhật tên người nổi tiếng đương đại. Để thử với hai người, dùng một cửa sổ thường và một cửa sổ ẩn danh, chọn cùng thời lượng trong vòng 5 giây. Nếu chưa có đối thủ, hệ thống ghép bot. Khi dev đang chạy, dùng `pnpm exec playwright test -c playwright.dev.config.ts` để kiểm tra ghép trận qua Vite.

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
| Làm việc gì tiếp theo? | [05 · Backlog](docs/05-backlog.md) • [Prompts](PROMPTS.md) • [Tiến độ](PROGRESS.md) |
| Thử lỗi và nghiệm thu ra sao? | [06 · Kiểm thử](docs/06-tests.md) |
| Tốn bao nhiêu, phát hành khi nào? | [07 · Chi phí và vận hành](docs/07-release.md) |

## Điểm dễ làm sai nhất

- Quân úp có hình Joker nhưng vẫn đi theo ô gốc. Hai quân cùng hình có thể đi khác nhau. Luôn hiện vai trò khi chạm.
- Cả chủ quân lẫn bot đều không được biết danh tính ẩn khi chọn nước. Máy chủ có toàn bộ trạng thái và chỉ gửi phần được phép xem.
- Hoàn nước có thể trả quân về trạng thái úp nhưng người chơi vẫn nhớ quân đã lật. Vì thế chỉ bật cho giao hữu.
- Trước khi đầu tư online, thử ít nhất 10 ván với người thật. Ghi riêng phản hồi về độ dễ hiểu, chênh lệch do lật Hậu và lý do muốn tái đấu.
