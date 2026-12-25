# Theo dõi thực hiện

Trạng thái TODO, DOING, BLOCKED, REVIEW, DONE. Chỉ DONE khi có bằng chứng.

| ID | Công việc | Cần trước | Trạng thái | Lệnh, kết quả, ghi chú |
|---|---|---|---|---|
| T00 | Khởi tạo repo | – | DONE | Q01 đạt trên bản sao sạch với Node 24.24.0 và pnpm 11.17.0. Chạy `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build`. Orca hiển thị tiếng Việt trên [desktop](docs/evidence/t00-desktop.png) và [điện thoại giả lập cảm ứng](docs/evidence/t00-mobile.png). |
| T01 | Bàn và túi quân | T00 | DONE | `pnpm test` đạt 5/5 ca toàn workspace. G01 kiểm đủ 64 ô và 1.000 seed. Phần JSON của G02 đạt với hai thế chỉ khác danh tính kín. Danh sách nước của G02 đã kiểm ở T02. Nhãn aria đã kiểm ở T06–T08. |
| T02 | Nước đi và chiếu | T01 | DONE | `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (11/11), `pnpm build` đều đạt. G02 phần danh sách nước và G03–G06 đạt. Chạy riêng bằng `pnpm exec vitest run packages/engine/src/moves.test.ts packages/engine/src/initial.test.ts`. |
| T03 | Lật, bắt và phong cấp | T02 | DONE | G07–G10 qua. Kiểm lật sau nước hợp lệ, chiếu theo loại thật, quân bị bắt, chọn phong cấp và reload ván dở. |
| T04 | Kết quả và replay | T03 | DONE | G11–G13 qua. 100 seed đến 200 nửa nước mỗi ván. So state phát lại, số quân và phép chiếu công khai ở từng thời điểm. |
| T05 | Máy trạng thái ván | T04 | DONE | M01–M06 qua bằng đồng hồ giả. Có kiểm tra retry, alarm cũ và phong cấp khi cả hai mất kết nối ở tầng trạng thái. |
| T06 | Bộ quân và layout | T00 | DONE | 12 SVG quân thật và 2 Joker A nguyên bản. [Desktop](docs/evidence/t06-desktop.png), [mobile](docs/evidence/t06-mobile.png), bàn 64 ô với 30 Joker. Kiểm hai hướng bàn, nhãn quân úp và bố cục 320–1366 px. |
| T07 | Chơi chung thiết bị | T05, T06 | DONE | Playwright kiểm chọn quân, phím, kéo, nước sai, đầu hàng và tái đấu đổi màu. G11 kiểm chiếu hết và hết nước với fixture. |
| T08 | Điều khiển và lưu ván | T07 | DONE | Kiểm reload trước và sau nước, reload khi chờ phong cấp, khóa tab, lỗi IndexedDB, tặng giờ đúng bên và một âm mỗi nước. |
| T09 | Bot một cấp | T08 | DONE | Bot chỉ nhận view qua Worker. B01–B03 qua. Lượt kiểm 50 seed: 3.383 lệnh, 0 lỗi, 0 ván chạm 200 ply, p50 4,04 ms, p95 4,33 ms với ngân sách thử 4 ms. |
| T10 | Dịch vụ và migration | T05 | DONE | Wrangler local, D1 và DO SQLite. Ba migration trên DB sạch, kiểm nâng profile có sẵn và rollback batch bằng D1 local. |
| T11 | Tài khoản và khách | T10, T07 | REVIEW | Khách, hồ sơ, đăng xuất và tài khoản giả chạy E2E. Better Auth local khởi tạo OAuth qua HTTP 200, xác nhận redirect Google, callback đúng origin, state và PKCE S256 với cấu hình mẫu. Đổi mã và đăng nhập thật chờ OAuth client hợp lệ. |
| T12 | Tạo phòng và ghế | T11 | DONE | Mã mời có TTL, ghế nguyên tử, retry tạo bàn cùng ID, tranh ghế cuối, kiểm cấu hình và sẵn sàng. Chạy E2E online và protocol. |
| T13 | Đấu online | T12, T08 | DONE | Hai context đi 10 nửa nước và so bàn từng nước. Kiểm quyền, revision, ID lặp, snapshot kín và đồng hồ. |
| T14 | Khôi phục và tái đấu | T13 | DONE | Khôi phục qua reload, lệnh gửi lại khi bỏ ack, hết giờ ở bước phong cấp và tái đấu. Kiểm hết giờ khi offline bằng fixture local. |
| T15 | Chat và emoji | T13 | DONE | Kiểm 200/201 ký tự, giới hạn 5 tin/10 giây, HTML dạng chữ, chat độc lập với revision và xóa chat khi tái đấu. |
| T16 | Elo và kết quả | T14 | DONE | D1 kiểm khóa nguyên tử, Elo, rollback, retry và digest khác. Browser kiểm đầu hàng chốt điểm cho cả hai. Ranked mặc định tắt. |
| T17 | Mở khóa skin | T16, T06 | DONE | SVG B–F, gallery, mốc mở khóa, trang bị theo hồ sơ. D1 kiểm dưới/đúng/vượt mốc và quyền sở hữu sau khi giảm Elo. |
| T18 | Ổn định bản thử | T09, T15, T17 | DONE | Format, lint, typecheck, build, 35 unit/integration và 36 Playwright qua. Q03 chạy 20 phòng trong 602 giây, 5.686 lệnh, 484 retry ID, 190 reconnect, 0 lỗi, p95 28,87 ms trên loopback. |
| T19 | Chuẩn bị phát hành | T18 | REVIEW | Có cấu hình staging/production, cờ tắt online/chat/ranked và [sổ tay vận hành](docs/release-runbook.md). Staging giả lập local trả health 200 và chặn tạo bàn 503 theo mặc định. Sao lưu D1 local và phục hồi sang bản riêng giữ đủ 3 migration, hồ sơ mẫu khớp. Thiếu diễn tập trên hạ tầng thật và 10 ván người thật. |

## Nhật ký quyết định

| Ngày | Ticket | Quyết định | Lý do | Tài liệu và test đã sửa |
|---|---|---|---|---|
| 2026-12-14 | T00 | Ghim Node 24.24.0 và pnpm 11.17.0. Dùng workspace mới ở gốc. | Workspace ban đầu chỉ có kế hoạch và ảnh, chưa có Git hay lockfile. | README, CI, Q01 |
| 2026-12-14 | T01 | Phân túi riêng từng bên, theo hàng đáy a–h bỏ Vua rồi đến hàng Tốt a–h. ID là tọa độ gốc. | Thứ tự cố định giúp tái hiện bằng seed; ID độc lập với loại thật. | G01, G02 |

Kiểm tra tay T00 bằng `pnpm dev` rồi mở địa chỉ Vite in ra. Ứng dụng hiện tiêu đề “Cờ vua úp”. CI đã có cấu hình, kiểm tra Q01 chạy local trên bản sao loại trừ các thư mục cài đặt và build.

## Lệnh tái hiện

Xem [bảng bằng chứng local](docs/evidence/local-validation.md) cho số ca, môi trường và điều kiện kiểm thử.

- Dùng `pnpm dev` cho chung máy và bot, hoặc `pnpm db:migrate:local` rồi `pnpm dev:all` cho phòng mời.
- Dùng `pnpm test` cho luật, match, bot và D1 local. Dùng `pnpm test:e2e` cho Chromium, WebKit và khung cảm ứng.
- Các fixture đặt bàn và tài khoản giả chỉ được nạp từ cấu hình Playwright local. Cấu hình staging/production giữ xếp hạng tắt.

## Giao diện lấy trực tiếp từ Stitch

Sảnh, khung bàn đấu và bộ sưu tập nạp HTML xuất từ `stitch_vietnamese_chess_lobby_ui`. Nối mã mời, thiết lập ván, bàn cờ, đồng hồ, chat và mỹ phẩm với trạng thái thật. Ảnh minh họa từ URL bản xuất yêu cầu đăng nhập nên vị trí đó dùng SVG Joker trong repo. Hồ sơ, luật và phòng chờ tiếp tục dùng các màn hình chức năng của ứng dụng vì không có HTML Stitch tương ứng.

- [Sảnh desktop](docs/evidence/stitch-export-desktop.png)
- [Sảnh điện thoại](docs/evidence/stitch-export-mobile.png)
- [Bàn đấu](docs/evidence/stitch-export-game.png)
- [Bộ sưu tập](docs/evidence/stitch-export-collection.png)

Kiểm chứng local bằng `pnpm format:check`, `pnpm lint`, `pnpm typecheck` và `pnpm build`. `pnpm test` đạt 35 ca, Playwright đạt 39 ca trên Chromium, WebKit desktop và iPhone 13 mô phỏng. Ca hồi quy giữ yêu cầu phông chữ ở trạng thái chờ khi mở chế độ đấu máy, dùng thao tác chạm trong cấu hình iPhone.

Kiểm tra tay bằng `pnpm dev:all`. Tại sảnh, chọn đấu máy hoặc chung máy rồi bắt đầu ván. Dùng hai phiên trình duyệt để kiểm tra tạo và vào phòng bằng mã mời.

## Bộ quân theo hai ảnh mẫu

Vẽ lại 24 SVG gồm sáu loại quân lộ mặt và sáu skin quân úp A–F cho hai phe. Bộ sưu tập Stitch dùng cùng tệp với bàn cờ. Quân Tượng dùng tệp `*-Bishop.svg` để phân biệt với skin B trong bộ chọn phong cấp và trên bàn.

Kiểm chứng bằng build, lint, typecheck, 35 ca Vitest và 39 ca Playwright. Ca phong cấp kiểm tra ảnh quân Tượng. Ca trang bị skin kiểm tra hai ảnh Shadow trong bộ sưu tập và 30 quân úp trên bàn. Mở bàn mới để xem Joker và Vua, hoặc dùng Bộ sưu tập để xem cả sáu skin.

- [Đối chiếu 24 SVG](docs/evidence/pieces-reference-check.png)
- [Bàn desktop](docs/evidence/pieces-board-desktop.png)
- [Bàn iPhone mô phỏng](docs/evidence/pieces-board-mobile.png)

## Bot xét nước đáp trả

Bot cờ vua úp lấy mẫu danh tính từ thông tin công khai. Với mỗi mẫu, bot thử nước hợp lệ và nước đáp trả mạnh nhất của đối thủ bằng engine. Bot chấm điểm các vòng mẫu đã hoàn thành và giữ phương án nhanh khi hết ngân sách. Worker tiếp tục chạy với tối đa 400 ms suy nghĩ trong ván.

Ca hồi quy B02 xác nhận bot tránh thế bị chiếu hết sau một nước đáp trả. B03 chạy 50 ván tự đấu với ngân sách thử 4 ms mỗi lệnh, ghi nhận 3.295 lệnh, 0 lỗi và 0 ván chạm 200 nửa nước. Format, lint, typecheck, build và 36 ca Vitest đạt. Sáu ca Playwright cho luồng vào đấu máy và Worker trả nước đạt trên Chromium, WebKit và iPhone 13 mô phỏng.

## Ghép trận nhanh với 100 hồ sơ bot

Chọn 3, 5 hoặc 10 phút ở sảnh rồi bấm **Ghép trận nhanh**. Hai phiên cùng thời lượng sẽ vào chung một bàn giao hữu. Nếu chờ đủ 5 giây mà chưa có người, bàn có kết nối đang mở sẽ ghép với một hồ sơ bot. Đã áp dụng migration `0004_bot_profiles.sql` ở local và kiểm đếm đủ 100 tên riêng. Các hồ sơ không dùng phiên đăng nhập, không tính Elo hay mở khóa và chỉ chạy thuật toán trong ván đang hoạt động.

`pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, 36 ca Vitest và 48 ca Playwright đạt. Playwright kiểm ghép người, mốc 5 giây, bot đáp nước, tải lại để vào đúng bàn, hủy và ghép lại trên Chromium, WebKit và iPhone mô phỏng.

- [Sảnh desktop](docs/evidence/quick-match-desktop-lobby.png)
- [Sảnh điện thoại](docs/evidence/quick-match-mobile-lobby.png)
- [Bàn bot desktop](docs/evidence/quick-match-desktop-bot.png)
- [Bàn bot điện thoại](docs/evidence/quick-match-mobile-bot.png)

[Đo tải ghép nhanh](docs/evidence/local-validation.md#đo-tải-ghép-nhanh) hoàn thành cả hai kịch bản 100 kết nối. Người với người đạt p95 ghép 1,71 giây và xác nhận nước đi 114 ms. Người với bot đạt p95 ghép 5,07 giây và p95 nhận nước đáp 4,54 giây trong đợt 100 người đánh gần đồng thời. Kiểm tra tiếp trên staging để đo độ trễ mạng và giới hạn tài nguyên thực tế.

## Hạn nước đầu cho mỗi bên

Ván mới ở mọi chế độ có hạn 10 giây cho nước đầu của Trắng, rồi 10 giây riêng cho Đen. Bàn hiển thị đếm ngược cạnh đồng hồ chính. Lượt mở đầu giữ nguyên giờ chính. Nếu nước đầu cần phong cấp, giờ chính chạy từ lúc chốt ô đích và đồng hồ mở đầu của đối thủ chỉ bắt đầu sau khi chọn quân phong cấp. Ván bị hủy khi chạm hạn, giữ trạng thái qua tải lại, không ghi kết quả thắng hòa thua và giải phóng khóa xếp hạng. Ván lưu theo luật cũ tiếp tục dùng đồng hồ cũ.

Kiểm tra tay bằng `pnpm dev:all`. Mở hai phiên trình duyệt, chọn cùng thời lượng rồi ghép nhanh. Cho Trắng đi trước và để Đen chờ đủ 10 giây. Cả hai phiên phải thấy thông báo hủy và đồng hồ chính giữ nguyên. Tạo ván khác, đi nước đầu cho cả hai bên trước hạn rồi kiểm tra giờ chính giảm ở bên tới lượt.

## Khung đồng hồ rộng hơn trong ván Stitch

Đồng hồ trong khung "Ván cờ" có khung rộng tối thiểu 120 px, chữ canh giữa và giữ nguyên cỡ 26 px. Chỉ đổi CSS trong `liveCSS` của iframe, không đổi bố cục bàn hay kích thước chữ.

Ca Playwright U01 kiểm tra khung đồng hồ rộng ít nhất 120 px và cỡ chữ 26 px. Build, lint, typecheck, 37 ca Vitest và 7 ca Playwright của `local.spec.ts` trên Chromium đạt.

`pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build` và 37 ca Vitest đạt. Playwright đạt 50/51 trong lần chạy đầy đủ. Ca âm thanh trên iPhone mô phỏng bị timeout khi tìm nút Bắt đầu. Lần chạy lại ca âm thanh và ca hủy ván trên Chromium, WebKit và iPhone mô phỏng đạt 6/6. Ảnh đếm ngược trên [desktop](docs/evidence/opening-countdown-desktop.png) và [iPhone mô phỏng](docs/evidence/opening-countdown-mobile.png).

## Vào bàn đi ngay và ghi chép theo lượt

Bàn local mở với các nước Trắng đã khả dụng. Nước hợp lệ đầu tiên tạo ván và được lưu cùng ván. Chọn cầm Đen thì bot tự mở lượt Trắng. Sảnh vẫn cho chọn ván mới hoặc tiếp tục ván trên máy đã lưu. Bàn online và tái đấu tiếp tục dùng mốc nước đầu đã chốt.

Bàn local và online dùng cùng bảng ghi chép. Mỗi hàng có số lượt, nước Trắng và nước Đen, ký hiệu quân, bắt quân, chiếu và phong cấp. Hai nút biểu tượng dưới bảng là đầu hàng và hoàn một nước. Sau khi ván local kết thúc có thể bấm từng nước để xem lại.

Kiểm tra tay bằng cách mở `/game`, đi Mã Trắng từ b1 đến c3 rồi đi một nước Đen. Hai nước hiện chung hàng số 1. Dùng nút mũi tên để xin hoàn và nút lá cờ để đầu hàng. Có thể về sảnh rồi chọn đấu máy để vào một bàn mới.

Build, lint, typecheck, format, 37 ca Vitest và 51 ca Playwright đạt. Playwright kiểm nước đầu bằng bàn phím, kéo quân, hai nút biểu tượng, vào ván mới từ sảnh và bảng ghi chép đồng bộ sau khi tải lại. Ảnh bằng chứng trên [desktop](docs/evidence/move-record-desktop.png) và [iPhone mô phỏng](docs/evidence/move-record-mobile.png).

## Thiết lập trước khi vào bàn

Chế độ, bên cầm và thời gian của ván local mới được chọn trên màn **Thiết lập ván**, trước khi bấm **Vào bàn**. Bàn chỉ mở sau khi xác nhận. Nếu cầm Đen, bot bắt đầu đi ở thời điểm vào bàn. Các ván đang lưu vẫn có thể tiếp tục trực tiếp. Kiểm tra tay bằng cách mở `/game` trong phiên mới hoặc chọn chế độ ở sảnh. Ảnh trên [desktop](docs/evidence/setup-before-game-desktop.png) và [iPhone mô phỏng](docs/evidence/setup-before-game-mobile.png).

Build, lint, typecheck, format và 37 ca Vitest đạt. Bộ Playwright ban đầu đạt 49/51. Hai ca WebKit hết hạn ở bước chụp ảnh do yêu cầu phông chữ đang được giữ chờ trong chính ca đó. Đã chuyển việc chụp ảnh sang phiên riêng. Chạy lại 6 ca thiết lập và bot trên Chromium, WebKit và iPhone mô phỏng đều đạt.

## Luật up-2 · Nhập thành và bắt Tốt qua đường

Ván mới dùng luật up-2. Nhập thành di chuyển Vua và quân góc còn úp trong một lượt, rồi lật quân góc theo danh tính thật. Bắt qua đường chỉ ở lượt ngay sau nước tiến hai ô mà quân vừa đi vẫn là Tốt. Ván lưu theo up-1 vẫn dùng luật cũ. Engine, bot và mạng dùng chung nước hợp lệ. Lịch sử hiển thị O-O, O-O-O hoặc e.p., và khôi phục nước đặc biệt khi hoàn hoặc phát lại.

52 ca Vitest, typecheck, lint và build đạt. Các ca Playwright G14–G15 đạt trên Chromium, WebKit và iPhone mô phỏng, gồm nhập thành, vòng bắt trên ô trống, ký hiệu và hoàn nước. Ảnh trên iPhone mô phỏng gồm [nhập thành](docs/evidence/castling-mobile.png) và [bắt Tốt qua đường](docs/evidence/en-passant-mobile.png). Kiểm tra định dạng các tệp thay đổi đạt. Tệp gỡ lỗi tạm `tests/e2e/.debug-p07.spec.ts` đã được xóa.

Bộ Playwright của `local.spec.ts` và `online.spec.ts` đạt 45/48 trên Chromium, WebKit và iPhone mô phỏng; ba ca R06 không chạy được vì fixture chỉ nhận cổng 8788 cố định trong khi máy đang dùng cổng tạm 8790. Ba ca P07 đạt trên cả ba nền tảng sau khi đồng bộ trạng thái sẵn sàng giữa hai trình duyệt và thu hẹp bộ chọn thông báo.

## Tốt tiến hai ô từ hàng nhà và phân tích sau ván

Bổ sung cho T02–T04. Ván mới dùng luật `up-3`: Tốt đã lộ mặt tiến được hai ô từ hàng 1 của Trắng hoặc hàng 8 của Đen nếu đường trống. Luật bắt qua đường áp dụng ở lượt ngay sau. Ván đã tạo giữ phiên bản luật cũ.

Kiểm tra tay bằng cách mở `/game`, chơi vài nước rồi đầu hàng. Bấm **Xem lại**, chọn một nước trong nhật ký, dùng nút tua và đánh thử cho cả hai bên. Bấm **Bỏ nước thử, về thế trong ván** để trở lại mốc đã chọn. Bàn phân tích dùng danh tính đã biết từ ván online và lấy mẫu phần còn ẩn. Nước thử chỉ tồn tại trong phiên phân tích. Ảnh trên [desktop](docs/evidence/game-analysis-chromium.png) và [iPhone mô phỏng](docs/evidence/game-analysis-mobile.png).

Kiểm tra trên Node 24.24.0 và pnpm 11.17.0. `pnpm lint`, `pnpm format:check`, `pnpm typecheck` và `pnpm build` đạt. `pnpm test` đạt 76 ca, benchmark arena tùy chọn được bỏ qua theo mặc định. T19 vẫn còn kiểm thử với người thật và diễn tập trên hạ tầng thật.

24 ca Playwright liên quan đạt trên Chromium, WebKit và iPhone mô phỏng, gồm tua nhật ký, thử nước chung máy và online, tái đấu, nước đi trước và luồng bot. G14–G15 đạt sau khi sửa kỳ vọng ký hiệu bắt qua đường có chiếu thành `exf2+ e.p.`. Tái hiện hai luồng mới bằng `pnpm exec playwright test tests/e2e/local.spec.ts tests/e2e/online.spec.ts -g 'Xem lại ván|G14|10 nửa'`.

Bảng phân tích đã bỏ dòng báo lượt, hướng dẫn đi thử và ghi chú danh tính giả định. Nút trở về thế trong ván xuất hiện khi đang thử nước. Ảnh desktop và điện thoại ở trên được cập nhật theo giao diện mới.

Nút **Xem lại** nằm trong khu vực nhật ký sau ván. Hộp kết quả chỉ hiển thị các hành động tái đấu và tìm đối thủ theo chế độ chơi. Tiêu đề bảng xem lại dùng **Xem lại** hoặc **Review** theo ngôn ngữ. Chạy lại 9 ca Playwright liên quan trên Chromium, WebKit và iPhone mô phỏng đều đạt.

## Kéo thả có phản hồi và nước đi trước

Kéo quân giờ hiện một quân bay theo con trỏ và viền vàng ở ô xuất phát; thả đúng đích thì đi, thả sai hoặc thả ngoài bàn thì bỏ chọn. Bắt đầu kéo phải di chuyển ít nhất 4 px để không cướp cú chạm. Sự kiện `pointermove`/`pointerup` được gắn ở document của iframe nên kéo vẫn theo dõi khi con trỏ ra ngoài bàn.

Khi chưa tới lượt, bàn chuyển sang chế độ xếp nước đi trước: chạm hoặc kéo quân của mình, ô đi và ô đến có viền tím, dòng gợi ý đọc được bằng trình đọc màn hình. Nước đi trước chỉ áp dụng ở ván đấu máy và ván online, không áp dụng khi hai người chơi chung thiết bị. Khi tới lượt, nước đã xếp được gửi nếu vẫn còn trong danh sách hợp lệ; nếu không thì bỏ và báo "Nước đi trước không còn hợp lệ nên đã bỏ". Ván kết thúc thì bỏ im lặng. Có nút **Bỏ nước đi trước** trong bảng điều khiển.

Engine thêm `premoveMoves(board, color)` dựng quân từ trạng thái công khai (quân úp dùng `role`, quân mở dùng `kind`) rồi gọi `legalMoves`, nên không cần máy chủ và không lộ danh tính. Hàm thuần `settlePremove` quyết định giữ, gửi hay bỏ.

52 ca Vitest, `pnpm format:check`, `pnpm lint`, `pnpm typecheck` và `pnpm build` đạt. `local.spec.ts` đạt 24/24 trên Chromium, WebKit và iPhone mô phỏng, gồm ca U01 kiểm tra quân bay khi kéo. Ca P07 đạt 3/3 trên ba nền tảng: Đen xếp b8 → c6 khi Trắng đang đi, sau nước của Trắng nước đi trước tự vào lịch sử. Hai ca N02–N03 và R06 dùng cổng 8788 cố định trong fixture nên không chạy được trên cổng tạm 8790; riêng N02–N03 đã sửa để lấy origin từ URL hiện tại và đạt, R06 vẫn cần cổng 8788. Kiểm tra tay: mở `/game`, chọn đấu máy hoặc vào một bàn online, kéo quân khi đang chờ lượt rồi xem nước tự chạy.

## Phong cấp trực tiếp trên ô đích và kéo quân

Bàn local và online mở bảng chọn Hậu, Mã, Xe, Tượng ngay trên ô Tốt vừa tới. Nút Hậu trùng ô đích ở cả hai hướng xoay bàn, các nút còn lại xếp về phía trong bàn. Trong lúc chờ chọn, quân vẫn là Tốt ngửa trong trạng thái ván. Khi kéo, quân chỉ hiện theo con trỏ, ô gốc có viền và ánh sáng. Kết thúc kéo sẽ hiện lại quân theo trạng thái bàn.

Build, lint, typecheck, format và 53 ca Vitest đạt. 9 ca Playwright U01, G10 và N10 đạt trên Chromium, WebKit và iPhone mô phỏng. Kiểm tra vị trí bảng chọn trước và sau khi xoay bàn, khôi phục khi tải lại và ẩn quân ở ô kéo. Ảnh bảng phong cấp trên [desktop](docs/evidence/promotion-board-desktop.png) và [iPhone mô phỏng](docs/evidence/promotion-board-mobile.png).

## Thiết lập ván dạng biểu tượng và thời gian cộng giây

Màn **Thiết lập ván** dùng các thẻ chọn thay cho ô chọn: chế độ chơi chung hiển thị cặp Vua, đấu máy hiển thị đầu robot; bên cầm hiển thị Vua Trắng, Vua Đen hoặc cặp quân cho ngẫu nhiên; thời gian có các mốc 3+0, 3+2, 5+0, 5+3, 10+0, 10+5 (mặc định 5+0). Chọn biểu tượng vẫn dùng radio gốc nên bàn phím và trình đọc màn hình hoạt động như trước.

`Match` mang thêm `incrementMs`. Sau mỗi nước hoàn tất (kể cả nước phong cấp), đồng hồ bên đi được cộng thêm số giây cộng; không cộng khi đang chờ chọn quân phong cấp. Ván local lưu cũ thiếu trường này được đọc với giá trị 0, và tái đấu giữ nguyên thời lượng lẫn giây cộng. Sảnh Stitch vẫn chọn 3/5/10 phút không cộng giây khi mở thiết lập.

`pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build` và 54 ca Vitest đạt, gồm ca M07 kiểm tra cộng giây sau nước và khi phong cấp. `local.spec.ts` đạt 9/9 trên Chromium desktop, gồm ca mới chọn đấu máy, bên cầm, 3+2 rồi kiểm tra đồng hồ 3:02 sau nước đầu. Kiểm tra giao diện bằng Chromium giả lập iPhone 13 (390 px) và 320 px: không tràn ngang, chạm chọn được các thẻ; ảnh [desktop](docs/evidence/setup-before-game-desktop.png) và [iPhone mô phỏng](docs/evidence/setup-before-game-mobile.png). Hai project Playwright WebKit/mobile chưa chạy được trong môi trường hiện tại vì WebKit gửi toạ độ con trỏ sai (mọi cú click đều trúng `<html>`), kể cả trên trang thử tối giản.

### 18/12/2026 · Bảng trạng thái ván chung máy và đấu máy

App.tsx, MoveHistory.tsx, stitch/Stitch.tsx và local.ts đặt đồng hồ cùng thanh thời gian ở hai đầu bảng từ 1024 px, giữ sát bàn trên màn hình nhỏ. Menu ☰ chứa xoay bàn và âm thanh. Có thể xem lại nước khi đồng hồ chạy, trở về thế cuối để chơi tiếp. Nút ½ dùng luồng hòa hiện có. Giữ xác nhận tái đấu từng bên, không thêm phân tích.

Đạt pnpm typecheck, pnpm lint, pnpm format:check, pnpm test (54/54) và HC_CHROME_EXECUTABLE="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" pnpm test:e2e local.spec.ts --project=chromium --timeout=13000 (build và 11/11). Node 26 cảnh báo dự án yêu cầu 24. Vào /game, đi một nước, thử ☰ và ½ rồi đồng ý hòa. Ảnh [desktop](docs/evidence/status-desktop.png), [kết quả](docs/evidence/status-result-desktop.png), [chạm mô phỏng](docs/evidence/status-touch.png), [kết quả trên điện thoại](docs/evidence/status-result-touch.png). Chưa thử thiết bị thật.

### 18/12/2026 · Ghép trận nhanh qua Vite dev

`pnpm dev` chạy migration D1 local (đã áp dụng 0005), Vite và Wrangler. Proxy trong apps/web/vite.config.ts chuyển HTTP và WebSocket, chỉ đổi Origin trùng Host local. Kiểm tra tại http://localhost:5173/ theo README. `pnpm exec playwright test -c playwright.dev.config.ts` đạt 3/3 trên Chrome hệ thống qua HC_CHROME_EXECUTABLE, gồm hai phiên vào cùng ván, bot sau 5 giây và hủy rồi tìm lại. WebSocket trả 101, POST /api/guest từ nguồn lạ trả 403. Lint, Prettier các file sửa và tsc --noEmit đạt. Typecheck API riêng còn lỗi kiểu URL tại apps/api/src/leaderboard.test.ts:35 và các dòng 40–43, ngoài phạm vi ghép trận.

### 18/12/2026 · Bảng xếp hạng với 200 hồ sơ ảo

Migration `migrations/0005_virtual_leaderboard.sql` nạp 200 hồ sơ ảo vào `profiles` với ID `virtual:001`–`virtual:200`, tên người nổi tiếng Việt duy nhất (đứng đầu là `Trấn Thành`) và Elo cách đều từ 2000 xuống 200 theo công thức `round(2000 - i * 1800 / 199)`. Hồ sơ không có tài khoản hay phiên đăng nhập, không ghi thắng thua và giữ nguyên dữ liệu người dùng hiện có. Đã áp dụng migration vào D1 local.

Thêm `GET /api/leaderboard` công khai trả thứ hạng theo Elo giảm dần, tối đa 500 hồ sơ; `Leaderboard.tsx` và mục **Bảng xếp hạng** trong điều hướng sảnh Stitch, sidebar và đường dẫn `/leaderboard` hoặc `/?view=leaderboard`. Thêm liên kết vào thanh điều hướng desktop và di động của iframe Stitch. Bảng có cuộn nội bộ, nhãn trợ năng, huy hiệu ba hạng đầu và hiển thị Elo người chơi đang đăng nhập.

`apps/api/src/leaderboard.test.ts` kiểm tra migration đủ 200 hồ sơ, ID và tên duy nhất, phân phối Elo đều 200–2000, có `Trấn Thành` hạng 1, cùng endpoint trả đủ 200 thứ hạng giảm dần. `tests/e2e/leaderboard.spec.ts` kiểm tra mở từ sảnh, đủ 200 hàng và không tràn ngang. Kết quả: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (56/56) và Playwright `leaderboard.spec.ts` đạt trên Chromium và iPhone 13 mô phỏng. Node 26 vẫn cảnh báo dự án yêu cầu Node 24.

Kiểm tra tay: chạy `pnpm dev`, mở `http://localhost:5173/?view=leaderboard` hoặc bấm **Bảng xếp hạng** ở sảnh. Đầu bảng phải là `Trấn Thành` (2000), cuối bảng `Khoai Lang Thang` (200), tổng 200 kỳ thủ và cuộn được hết danh sách. Ảnh bằng chứng: [desktop](docs/evidence/leaderboard-desktop.png) và [iPhone mô phỏng](docs/evidence/leaderboard-mobile.png).

Bổ sung migration `migrations/0006_replace_historical_names.sql` thay 59 tên anh hùng lịch sử, nhân vật lịch sử, nhà văn/nhà thơ lịch sử và kỳ thủ cờ vua bằng 59 tên người nổi tiếng đương đại Việt Nam (diễn viên, ca sĩ, người mẫu, hoa hậu, vlogger, đạo diễn và vận động viên ngoài cờ vua), giữ nguyên ID và Elo. Đã áp dụng migration vào D1 local; kiểm tra DB có 200 hồ sơ với 200 tên duy nhất và không còn các tên đã bỏ. `apps/api/src/leaderboard.test.ts` bổ sung ca hồi quy kiểm 59 tên cũ vắng mặt và tên mới đúng vị trí.

### 18/12/2026 · Đồng bộ bàn online và bàn local

App.tsx và Online.tsx dùng chung GamePanel.tsx cho đồng hồ, người chơi, điều hướng, menu và kết quả. Online giữ chat và rời bàn ở cuối bảng, chuyển sao chép link vào ☰. reviewBoard.ts chỉ dựng lại thế cờ từ lịch sử công khai. Thử bằng hai phiên tại `pnpm dev`, chọn ghép nhanh cùng thời lượng, đi một nước, xem lại, xoay bàn rồi thử ½. Ảnh [desktop](docs/evidence/online-game-desktop.png), [cảm ứng mô phỏng](docs/evidence/online-game-touch.png), [kết quả](docs/evidence/online-panel-result.png).

Đạt lint, typecheck, Prettier các file sửa, build, Vitest 58/58 gồm reviewBoard.test.ts. `pnpm test:e2e local.spec.ts online.spec.ts --project=chromium` với HC_CHROME_EXECUTABLE trỏ đến Chrome hệ thống đạt 19/19 khi chạy lại toàn bộ sau một lần timeout tại nút Vào bàn local. Chưa kiểm tra trên thiết bị thật.

### 18/12/2026 · Chờ ghép nhanh ngay tại sảnh

App.tsx giữ nguyên sảnh và thời lượng đang chọn. Online.tsx và style.css hiển thị hộp “Đang ghép trận…” có nút hủy đến khi ván sẵn sàng. GamePanel.tsx hiển thị “Bạn” và “Đối thủ” trong ghép nhanh, kể cả khi tải lại. Chỉ ẩn nhãn trên giao diện, giữ nguyên quyền thao tác và dữ liệu giao thức.

Thử tại `pnpm dev` bằng cách chọn 3 phút, ghép, hủy và ghép lại. Ảnh [desktop](docs/evidence/quick-search-desktop.png), [cảm ứng mô phỏng](docs/evidence/quick-search-touch.png), [vào ván](docs/evidence/quick-anonymous.png). Đạt 3/3 ca dev, 8/8 ca online.spec.ts trên Chromium, 58/58 Vitest, typecheck, lint, build và Prettier các file sửa.

### 18/12/2026 · Avatar cá nhân và bảng xếp hạng ba cột

Hồ sơ cho phép tải JPG, PNG hoặc WebP tối đa 5 MB, xem trước và đổi lại một trong 6 emoji. Avatar.tsx cắt giữa ảnh thành JPEG 80 × 80, tối đa 7400 ký tự kể cả tiền tố để vừa yêu cầu 8192 byte. API kiểm tra định dạng và kích thước khung JPEG, lưu trong avatar_id hiện có. Ảnh công khai đi cùng dữ liệu bảng nên dung lượng phản hồi tăng theo số người dùng ảnh. Account.tsx, App.tsx, Leaderboard.tsx và style.css đồng bộ hiển thị khi tải lại, giữ đúng ba cột Xếp hạng, Kỳ thủ, Elo.

Chạy pnpm dev, đăng nhập tài khoản thử, vào Hồ sơ → Tải ảnh lên → Lưu hồ sơ. Tải lại rồi mở /leaderboard, kiểm tra ảnh cạnh tên và thử đổi về emoji. Đạt pnpm typecheck, pnpm lint, Prettier các file sửa, pnpm test (58/58), pnpm test:e2e leaderboard.spec.ts --project=chromium --project=mobile (build và 4/4, HC_CHROME_EXECUTABLE trỏ tới Chrome hệ thống, HC_EVIDENCE=1). Node 26 cảnh báo dự án yêu cầu Node 24. [Hồ sơ desktop](docs/evidence/avatar-profile-chromium.png), [hồ sơ iPhone mô phỏng](docs/evidence/avatar-profile-mobile.png), [bảng desktop](docs/evidence/avatar-chromium.png), [bảng iPhone mô phỏng](docs/evidence/avatar-mobile.png). Chưa thử trên điện thoại thật.

### 18/12/2026 · Mốc skin 5 và 10 ván, avatar ở sảnh

Chọn mở B/C sau 5 ván, D/E/F sau 10 ván theo games_count hiện có (giao hữu hoặc xếp hạng giữa hai tài khoản, ít nhất 10 nửa nước hoặc chiếu hết). results.ts và migration 0006_skin_games.sql cấp theo tổng số ván, giữ mọi skin đã mở. Đã chạy pnpm db:migrate:local. App.tsx tải lại hồ sơ khi mở Bộ sưu tập. Account.tsx và Stitch.tsx hiển thị mốc mới theo docs/02-design.md. Sảnh trước đây gán cố định Joker, nay hiển thị avatar tài khoản và cho bấm vào ảnh để mở Hồ sơ.

Tại http://localhost:5173/ mở Bộ sưu tập kiểm tra mốc và bấm avatar ở sảnh để đổi ảnh sau khi đăng nhập. Đã kiểm tra trực tiếp dev trên [desktop](docs/evidence/skins-5-10-desktop.png) và [iPhone mô phỏng](docs/evidence/skins-5-10-mobile.png). Đạt pnpm test 60/60, pnpm typecheck, pnpm lint, Prettier các file TS/TSX đã sửa, build và Playwright 6/6 với pnpm test:e2e leaderboard.spec.ts online.spec.ts -g "R06|Bảng xếp hạng|Ảnh cá nhân" --project=chromium --project=mobile (Chrome hệ thống). Chưa thử thiết bị thật.

### 18/12/2026 · Đính chính mốc mở skin

Thay hai mốc trên bằng B 5, C 10, D 15, E 20, F 25 ván hợp lệ trong results.ts, Account.tsx, 0006_skin_games.sql và docs/02. Giữ các skin đã cấp trên dev. Mở sảnh dev → Bộ sưu tập để kiểm tra [desktop](docs/evidence/skins-5-25-desktop.png) và [mobile mô phỏng](docs/evidence/skins-5-25-mobile.png). Đạt pnpm test 60/60, typecheck, lint, Prettier các file TS/TSX đã sửa và pnpm test:e2e online.spec.ts -g R06 --project=chromium --project=mobile 2/2 với Chrome hệ thống.

### 18/12/2026 · T19 Cloudflare staging và GitHub

Tạo D1 hidden-chess-staging tại APAC, áp dụng đủ 7 migration và triển khai Worker cùng assets, Durable Object RoomDO theo apps/api/wrangler.jsonc. [Sảnh staging](https://hidden-chess-staging.nbkfucs.workers.dev/) bật online cho khách. Google OAuth chưa thiết lập, chat, xếp hạng và đăng nhập thử tắt, production chưa triển khai. README và docs/release-runbook.md ghi lệnh triển khai thủ công.

Đạt format:check, lint, typecheck, Vitest 60/60, build và Wrangler dry-run. Health và leaderboard trả 200. Thử staging trên hai phiên Chrome độc lập (desktop và cảm ứng mô phỏng), ghép nhanh, đi b1–c3, kiểm tra lịch sử trên hai bàn, gửi và nhận hòa. Chưa thử hai thiết bị thật hoặc hai mạng.

### 18/12/2026 · Hồ sơ, lịch sử và biểu đồ Elo

Account.tsx, App.tsx, ProfileHistory.tsx, profile.css và apps/api/src/index.ts dùng dữ liệu ván online và rating_events của phiên hiện tại. Ảnh và tên lấy từ hồ sơ hiện tại, Elo lấy tại thời điểm trước ván. Biểu đồ dùng 30 ngày hoặc toàn bộ kỳ, danh sách tải 20 ván mỗi lần. Xem docs/04-online.md.

Mở /?view=account, đăng nhập, chơi một ván xếp hạng rồi mở lại Hồ sơ, chọn 30 ngày và đối chiếu điểm với kết quả. Playwright với Chrome hệ thống và iPhone mô phỏng đạt 4/4 ca N02–N03 và Ảnh cá nhân sau khi sửa giả định người tạo bàn luôn cầm Trắng trong test. Đạt build, typecheck, lint, Prettier các file sửa và pnpm test. Đã mở trang dev ở chế độ chưa đăng nhập. Luồng có tài khoản dùng phiên thử trên máy chủ test, chưa kiểm tra Google thật hay điện thoại thật. [Desktop](docs/evidence/profile-history-chromium.png) · [Mobile](docs/evidence/profile-history-mobile.png).

### 18/12/2026 · Hồ sơ mẫu Linh trên dev local

Bật LOCAL_TEST_AUTH trong apps/api/.dev.vars cục bộ. Tại http://localhost:5173/?view=account chọn **Thử với Linh**. Đã nạp D1 local 30 ván giả lập (25 xếp hạng và 5 giao hữu, không có replay), Elo 1251, đỉnh 1298, đủ 6 skin. Dữ liệu chỉ có trong DB local hiện tại. Đã kiểm tra nút Xem thêm tải từ 20 lên 30 ván, biểu đồ đổi từ 25 sang 16 ván trong 30 ngày tại thời điểm tạo và tải lại giữ phiên trên [desktop](docs/evidence/demo-linh-desktop.png) và [iPhone mô phỏng](docs/evidence/demo-linh-mobile.png).

### 18/12/2026 · Điều hướng trong Hồ sơ

Mở /?view=account, kiểm tra sáu lối tắt có nhãn thay thanh bên và chọn Về sảnh. Giữ điều hướng các trang khác. Đạt pnpm build, typecheck, lint và 4/4 ca Playwright online.spec.ts với -g 'tích hợp lối|R06' trên [Chrome](docs/evidence/profile-nav-chromium.png) và [iPhone mô phỏng](docs/evidence/profile-nav-mobile.png). Chạy Node 26 thay vì 24, chưa thử máy thật.

### 18/12/2026 · Ảnh nền hồ sơ

Account.tsx, Avatar.tsx, App.tsx và API /api/me dùng background_id cho ảnh bìa JPEG 960 × 320 hoặc màu có sẵn. Vào Hồ sơ → Chỉnh sửa hồ sơ → Tải ảnh nền lên, lưu và tải lại. Chọn Than rồi lưu để bỏ ảnh. Typecheck, lint, build, Vitest 60/60 và Playwright leaderboard.spec.ts 4/4 ca avatar và ảnh nền đạt trên [Chrome](docs/evidence/cover-chromium.png) và [iPhone mô phỏng](docs/evidence/cover-mobile.png). Chưa thử máy thật.

### 18/12/2026 · Điều hướng chung thay lưới lối tắt Hồ sơ

Navigation.tsx và navigation.css dùng chung cho Sảnh, Xếp hạng, Bộ sưu tập, Hồ sơ. Dưới 1024px chuyển xuống đáy. Vào Sảnh để tạo hoặc tham gia ván, Học luật để xem Bộ quân Joker. Trong ván chỉ giữ lối về Sảnh trên thanh điều hướng. Thử Hồ sơ → Sảnh → Bộ sưu tập → Hồ sơ. Đạt build, typecheck, lint, Prettier file sửa, 60/60 unit và Playwright -g 'Thanh điều hướng|R06|Sảnh Stitch|200 kỳ' 8/8. Node 26, chưa thử máy thật. Một số biểu tượng cũ trong nội dung Sảnh hiện chữ khi font chưa tải.
[Hồ sơ desktop](docs/evidence/shared-nav-chromium.png) · [Hồ sơ mobile](docs/evidence/shared-nav-mobile.png) · [Sảnh desktop](docs/evidence/shared-nav-lobby-chromium.png) · [Sảnh mobile](docs/evidence/shared-nav-lobby-mobile.png).

### 18/12/2026 · Biểu tượng xoay bàn và âm thanh trong ván

Hai nút trong menu ☰ của `RecordNav` (GamePanel.tsx) đổi sang biểu tượng SVG: xoay bàn và loa tắt/bật âm. Giữ nguyên `aria-label` và `title` là “Xoay bàn”, “Tắt âm” hoặc “Bật âm” để trình đọc màn hình và kiểm thử vẫn nhận đúng. CSS trong `liveCSS` của Stitch.tsx xếp hai nút thành lưới đôi và mở menu hướng lên trên dưới 1024 px để không bị khuất ở đáy màn hình điện thoại. `local.spec.ts` kiểm tra biểu tượng SVG hiển thị ở cả hai nút và trạng thái bật/tắt âm.

Kiểm tra trên `http://127.0.0.1:8787/game` ở desktop và iPhone 13 mô phỏng: biểu tượng hiện rõ, xoay bàn đổi ô đầu thành `7`, tắt âm đổi sang biểu tượng loa tắt. Đạt `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (60/60) và Playwright `local.spec.ts` trên Chromium (11/11). Ảnh [desktop](docs/evidence/game-tools-icons-desktop.png) và [điện thoại](docs/evidence/game-tools-icons-mobile.png). Chưa thử thiết bị thật.

### 18/12/2026 · Thanh bên thu gọn

Từ 1024px, rê chuột hoặc dùng Tab vào thanh bên để mở từ 72 lên 208px. Vùng giữa giữ nguyên vị trí và kích thước. Di chuột ra để thu lại. Đạt build, typecheck, lint, Prettier và 4/4 ca Playwright -g 'Thanh điều hướng|200 kỳ' trên Chrome và iPhone mô phỏng (cổng thử 8797). [Thu gọn](docs/evidence/nav-rest-chromium.png) · [Mở rộng](docs/evidence/nav-hover-chromium.png) · [Mobile](docs/evidence/nav-rest-mobile.png).

### 18/12/2026 · R2 cho avatar và ảnh nền

Đã cấu hình Wrangler local, test và staging, cập nhật API và giao diện hồ sơ. Kiểm tra bucket hiddenchess và địa chỉ công khai bằng Wrangler, dry-run staging nhận đúng DB và PHOTOS. Chưa deploy hoặc ghi lên R2 thật. Đạt typecheck, lint, build, Vitest 60/60 và Playwright 4/4 ca ảnh trên Chrome và iPhone mô phỏng ở cổng 8897 do 8788 bận. Thử ở /?view=account bằng cách tải ảnh, lưu, tải lại, lưu tên rồi đổi về nền Than. Kiểm tra URL không đổi khi lưu tên và trả 404 sau khi bỏ ảnh. Bước tiếp theo là kiểm tra với tài khoản staging khi triển khai.

### 18/12/2026 · Sảnh bớt đáy dư và biểu tượng thời gian

Khối bọc trang Sảnh trong `stitch_vietnamese_chess_lobby_ui/home/code.html` đổi `min-h-[1024px]` sang `min-h-screen` nên trang cao bằng khung nhìn, hết khoảng cuộn trống phía dưới ở cửa sổ 1440×900. Ba nút thời gian thay chữ “Siêu chớp”, “Cờ chớp”, “Cờ nhanh” bằng biểu tượng Material Symbols `rocket_launch`, `bolt`, `timer`, giữ `aria-label` và `title` để trình đọc màn hình, chú thích chuột và kiểm thử vẫn đọc đúng tên. `local.spec.ts` thêm ca kiểm tra biểu tượng ẩn với trình đọc màn hình, không còn chữ phụ và chiều cao trang không vượt khung.

Kiểm tra tại `http://127.0.0.1:8787/` trên desktop 1440×900 và iPhone 13 mô phỏng. Đạt `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` (60/60) và Playwright 4/4 ca `-g 'Sảnh Stitch|không dư đáy trang'` trên Chrome và iPhone mô phỏng. Ảnh [desktop](docs/evidence/lobby-time-icons-desktop.png) và [điện thoại](docs/evidence/lobby-time-icons-mobile.png). Chưa thử thiết bị thật.

### 18/12/2026 · Chín mốc phút + giây

Sảnh, thiết lập ván, bàn mời và ghép nhanh dùng chung timePresets trong packages/match. Giữ 5+0 mặc định, thay 5+3 và 10+5 theo danh sách mới. Thử chọn 1+2 rồi Đấu với máy, kiểm tra mốc được giữ. Tạo bàn 30+0, đổi sang 10+15 và xem đồng hồ Trắng hiện 10:15 sau nước đầu. API tách hàng đợi 1+0 và 1+2, từ chối 1+15.

Đạt build, typecheck, lint, Prettier file TS sửa, 60/60 unit. Hai lượt Playwright đạt 12/12 và 6/6 (có lặp ca giao diện) trên [Chrome](docs/evidence/time-controls-chromium.png) và [iPhone mô phỏng](docs/evidence/time-controls-mobile.png), cổng 8797. Chạy với -g 'Sảnh Cờ vua|Sảnh Stitch|Thiết lập ván|Ghép nhanh ưu|Ghép nhanh có|Ghép nhanh tách|N02–N11|N02–N03'. Node 26, chưa thử thiết bị thật.

### 18/12/2026 · Sắp xếp repo trước khi push

Chuyển HTML từ stitch_vietnamese_chess_lobby_ui sang apps/web/src/stitch/templates, gom ảnh và tài liệu thiết kế vào design, chuyển PROMPTS.md vào docs. Cập nhật import, README, .prettierignore và .gitignore. Kiểm tra git add -A bằng index tạm, Git nhận 7 file đổi đường dẫn và loại dữ liệu local. Đạt format:check, lint, typecheck, build và 60/60 Vitest trên Node 26. Playwright Sảnh Stitch và Sảnh Cờ vua úp đạt 3/4 lượt đầu trên Chrome và iPhone mô phỏng, ca Chrome dư 21 px đạt khi build lại và chạy riêng. Kiểm tra tay bằng pnpm dev rồi mở sảnh, bàn chơi và bộ sưu tập.

### 18/12/2026 · Nhóm thời gian theo ảnh tham khảo

Stitch.tsx đặt biểu tượng ở tiêu đề mỗi hàng, ghi phút khi không cộng giây và giữ 9 mốc đã chốt. Mở Sảnh và chọn 3 + 2 để xem viền xanh chuyển từ 5 phút. Đạt build, typecheck, lint, Prettier và 10/10 ca Playwright với -g 'Sảnh Cờ vua|Sảnh Stitch|Ghép nhanh ưu|Ghép nhanh có|N02–N11' sau khi chỉnh chiều cao nút desktop. [Chrome](docs/evidence/time-controls-chromium.png) · [iPhone mô phỏng](docs/evidence/time-controls-mobile.png).

### 18/12/2026 · Lịch sử ván đấu chỉ tô màu kết quả

ProfileHistory.tsx bỏ chữ “Thắng”/“Thua” khỏi `.past-result`, chỉ giữ màu xanh/đỏ ở cột kết quả và Elo, chữ “Hòa” vẫn hiện. Thêm `.sr-only` trong profile.css để trình đọc màn hình vẫn đọc được kết quả. Cập nhật ca N02–N03, R01 trong online.spec.ts kiểm tra `data-result="loss"`, chữ ẩn “Thua” và Elo.

Kiểm tra tại `http://127.0.0.1:8787/?view=account` với tài khoản thử Linh trên desktop 1440×900 và iPhone 13 mô phỏng. Đạt `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` (60/60) và Playwright 2/2 ca `-g 'N02–N03, R01'` trên Chrome và iPhone mô phỏng. Ảnh [desktop](docs/evidence/history-result-color-desktop.png) và [điện thoại](docs/evidence/history-result-color-mobile.png). Chưa thử thiết bị thật.

### 18/12/2026 · Workers Builds từ thư mục gốc

Build 3656b44b của commit 8e07efd dừng vì Wrangler tự dò ứng dụng ở gốc workspace. Thêm wrangler.jsonc tại gốc cho hiddenchess, ghim Wrangler 4.173.1 và thay bước build CI bằng dry-run có chạy pnpm build. Bản sao sạch commit trên kèm cấu hình, package.json và lockfile mới đạt pnpm install --offline --frozen-lockfile và npx wrangler deploy --dry-run (33 file, D1 staging, R2 hiddenchess, RoomDO). D1 staging không còn migration chờ. Prettier đạt. Chưa push hay deploy thật. Sau push kiểm tra Workers Builds của hiddenchess và /api/health.

### 18/12/2026 · Tải trước ảnh quân cờ

Board.tsx tải trước 10 SVG có thể lật trong iframe của bàn, dùng ảnh cùng ứng dụng khi tải R2 lỗi. Wrangler gốc đặt VITE_PIECE_ORIGIN khi build hiddenchess. Dev mặc định vẫn dùng ảnh local. Đối chiếu 24/24 SVG trên R2 giống bản local. Ca Tải trước quân trong local.spec.ts thất bại trước thay đổi và đạt sau sửa. Typecheck, lint, Vitest 60/60, Wrangler dry-run và Playwright 4/4 trên Chrome và iPhone mô phỏng đạt. Trên bản preview vào bàn chung máy, chờ 1,2 giây rồi đi b1–c3, Chrome ghi nhận 0 yêu cầu ảnh quân mới cả khi dùng R2 thật và khi chặn R2. Chưa deploy hoặc đo độ trễ WebSocket.

### 18/12/2026 · Phản hồi nước đi và hiệu ứng

Bàn chung máy và đấu bot cập nhật trước khi lưu IndexedDB, đồng hồ tự cập nhật trong Player. Online hiển thị nước đi tạm, giữ quân úp đến khi server xác nhận. Hiệu ứng theo docs/02-design.md và thẻ kết quả có thể đóng. Mở /game, đi b1–c3, thử kéo thả, đầu hàng rồi Xem lại. [Desktop](docs/evidence/motion-desktop.png) · [Cảm ứng mô phỏng](docs/evidence/motion-mobile.png).

Đạt build, format:check, lint, typecheck, 60/60 Vitest và 20/20 Playwright Chrome và mobile (Tải trước, U01–U04, U05, U06, G14, B02, N02–N11, P07). P07 mô phỏng lệnh sai revision trễ 100 ms và lệnh hợp lệ trễ 500 ms, kiểm tra trả quân và chờ xác nhận mới lật. Preview Chrome local 24 nước tự động, p95 từ click đến callback khung hình tiếp theo 18 ms. Chưa đo thời gian hiển thị thực trên điện thoại hoặc bản deploy. Bước tiếp theo đo lại với hai thiết bị sau triển khai.

### Ghép nhanh xếp hạng và Elo bot trên D1 local

Đăng nhập thử, chọn Xếp hạng → Ghép trận nhanh. Đợi 5 giây, kiểm tra tên Bot và 1200 Elo. Đầu hàng, đối chiếu Elo với Hồ sơ rồi thử tái đấu. Hàng đợi tách theo mode và thời gian. Chỉ tài khoản thật được khóa và ghi điểm, bot không tăng tiến độ skin. Chỉ bật ranked local. D1 cloud hiddenchess báo 0 bảng và khác binding hidden-chess-staging ở cấu hình gốc, chưa đổi binding hay triển khai cloud.

Đạt build, typecheck, lint, 61/61 Vitest. Playwright trên cổng 8797 với D1 tạm đạt 6/6 ca 'Ghép nhanh xếp|Ghép nhanh chờ|Ghép nhanh ưu' và 8/8 ca 'Ghép nhanh xếp|N02–N03|Ghép nhanh có' (có lặp). [Chrome](docs/evidence/ranked-bot-chromium.png) · [iPhone mô phỏng](docs/evidence/ranked-bot-mobile.png). Chưa thử máy thật. Trước phát hành cần xác nhận D1 đích và đánh giá nguy cơ cày điểm bot.

### Chỉnh sửa hồ sơ trong tab riêng

Mở Hồ sơ, bấm Chỉnh sửa hồ sơ cạnh tên để mở /?view=edit-profile. Đổi nền rồi lưu, tab cũ tự tải lại thông tin và giữ lịch sử. Đăng xuất vẫn ở Hồ sơ. Đạt build, typecheck, lint và 6/6 ca Playwright với -g 'Ảnh cá nhân|Ảnh nền hồ sơ|N02–N03' trên [Chrome](docs/evidence/profile-editor-chromium.png) và [iPhone mô phỏng](docs/evidence/profile-editor-mobile.png). Chưa thử trên thiết bị thật.

### Bố cục tab chỉnh sửa hồ sơ

Account.tsx, profile.css và style.css tách phần xem trước, tên hiển thị, ảnh đại diện, ảnh nền và hàng lưu. Mở Chỉnh sửa hồ sơ, chọn avatar, thay nền và lưu. Đạt build, typecheck, lint và 6/6 ca Playwright -g 'Ảnh cá nhân|Ảnh nền hồ sơ|N02–N03'. [Desktop](docs/evidence/profile-editor-chromium.png) · [iPhone mô phỏng](docs/evidence/profile-editor-mobile.png). Chưa thử máy thật.

### Biệt danh tiếng Anh trên bảng xếp hạng

Đã áp dụng 0007_english_nicknames.sql trên D1 local và D1 Cloudflare hidden-chess-staging. Chỉ đổi display_name của virtual:001–200. Mở /?view=leaderboard kiểm tra SilentKnight đứng đầu nhóm hồ sơ ảo. API MaskChess trả đúng biệt danh và Elo cho 200/200 hồ sơ ảo. Vitest leaderboard.test.ts đạt 3/3, Playwright -g '200 kỳ thủ' đạt 2/2 trên Chrome và iPhone mô phỏng.

### Đổi tên thương hiệu thành MaskChess

Cập nhật tiêu đề tab, thanh điều hướng, iframe, mẫu giao diện, tên ứng dụng Better Auth, tài liệu và kiểm thử. Giữ khóa lưu trữ, tên package và binding Cloudflare. Mở sảnh, kiểm tra tiêu đề tab và rê chuột vào thanh bên. Đạt build, typecheck, lint, Vitest 61/61 và Playwright 6/6 với -g 'Sảnh MaskChess|200 kỳ thủ|Ghép nhanh ưu'. [Desktop](docs/evidence/maskchess-chromium.png) · [iPhone mô phỏng](docs/evidence/maskchess-mobile.png). Chưa triển khai cloud.

### Tiếng Việt và English

Đổi ngôn ngữ ở đầu Sảnh. Mặc định vi, lưu maskchess-language trên trình duyệt và tải lại sảnh. Màn hình nhỏ (rộng tối đa 600px và cao tối đa 860px) ẩn hình Joker trang trí để dành chỗ cho bộ chọn. Không dịch tên người chơi và nội dung chat. Kiểm tra đổi sang English, tải lại, thử xếp hạng khi chưa đăng nhập, mở Collection, Profile, Pass and play rồi chuyển về Tiếng Việt. Đạt build, typecheck, lint, 61/61 Vitest và 8/8 Playwright với -g 'Đổi ngôn ngữ|Sảnh MaskChess|Ghép nhanh xếp hạng từ chối|Sảnh Stitch'. [Chrome](docs/evidence/language-chromium.png) · [iPhone mô phỏng](docs/evidence/language-mobile.png). Chưa triển khai cloud.

### Đăng nhập Google từ sảnh
Dùng chung Better Auth với Hồ sơ, giữ liên kết mời và cho thử lại khi hủy. Mở sảnh khi là khách, chọn Đăng nhập bằng Google. Đã kiểm tra chuyển hướng local đến Google với callback 127.0.0.1:8787, chặn trước khi gửi tới Google. Build, typecheck, lint, 61/61 unit và 2/2 Playwright với -g 'Google đăng nhập' (mô phỏng lỗi OAuth) đạt. [Desktop](docs/evidence/google-chromium.png) · [Mobile](docs/evidence/google-mobile.png). Còn kiểm tra đăng nhập thật.

### Mã bàn tại sảnh và Google trên hiddenchess
Chọn Tạo bàn, sao chép mã sáu ký tự, rời bàn hoặc chờ người thứ hai nhập mã để tự mở phòng. Kiểm tra local bằng build, typecheck, lint, 61/61 Vitest và Playwright trên Chrome và iPhone mô phỏng (Mã bàn thay, N02–N11, P07, N02–N03 và hủy ghép nhanh). Clipboard được mô phỏng trong test. [Desktop](docs/evidence/invite-chromium.png) · [Mobile](docs/evidence/invite-mobile.png). Chưa phát hành giao diện này.
Worker hiddenchess đã nhận ba secret OAuth. Sảnh deploy hiện nút, API đăng nhập trả 200. Google trả redirect_uri_mismatch, cần thêm https://hiddenchess.nbkfucs.workers.dev/api/auth/callback/google vào Authorized redirect URIs của OAuth client rồi thử lại.

### Đổi tên Worker miễn phí sang maskchess
Đổi tên trên Cloudflare, giữ nguyên ID Worker và namespace RoomDO. Cập nhật wrangler.jsonc, README và runbook. Đã kiểm tra https://maskchess.nbkfucs.workers.dev/api/health trả ok, /api/auth/options bật Google, ba secret còn nguyên, wrangler deploy --dry-run đạt. Địa chỉ cũ trả 404. Chrome mở sảnh mới và bấm Google, API trả 200 nhưng Google trả redirect_uri_mismatch. Cần đăng ký callback mới trong Google Cloud. Chưa push code.

### Xác minh Google trên MaskChess
Đã cập nhật hai secret Google của Worker maskchess, giữ cấu hình local và khóa phiên. Chrome mở sảnh deploy, bấm đăng nhập, xác nhận API 200, đúng client mới và Google hiển thị bước nhập email. Chưa kiểm tra tạo phiên sau đăng nhập tài khoản thật. Đã kiểm tra Git bỏ qua tệp OAuth bằng git check-ignore.

### Kiểm tra trước khi push MaskChess
Sửa kiểm thử hủy ván để kiểm tra đúng dòng trạng thái ở cả hai phía và sau tải lại. Chờ phông chữ trước khi đo bố cục thanh bên. Đạt lint, format:check, typecheck, build, 61/61 Vitest và wrangler deploy --dry-run. Chạy Playwright tuần tự sau khi build lại bản local, đạt 101/102 ở lượt đầy đủ. Bài thanh bên lỗi trước khi chờ phông chữ, chạy lại nhóm hồ sơ và điều hướng đạt 6/6 sau sửa. Khi chạy lại dùng pnpm test:e2e với cấu hình mặc định để tránh dùng chung hàng đợi giữa các bài và giữ đúng cổng fixture. Không chạy dry-run đồng thời vì bước build thay đổi nguồn ảnh.

### Biểu đồ Elo trong hồ sơ

Bỏ chú thích khi chưa có dữ liệu và dòng tóm tắt phía trên biểu đồ. Mở Hồ sơ rồi chuyển giữa 30 ngày và Tất cả để kiểm tra. Đạt build, typecheck, lint và Playwright 2/2 với ca N02–N03, R01, gồm trạng thái trống và sau ván xếp hạng. [Desktop](docs/evidence/profile-history-chromium.png) · [iPhone mô phỏng](docs/evidence/profile-history-mobile.png).

### Thời gian trong lịch sử và kỳ thủ ảo khi ghép nhanh
Hồ sơ hiển thị ngày giờ bắt đầu theo múi giờ trình duyệt và thời lượng tính từ dữ liệu D1, áp dụng cả ván cũ. Ghép nhanh dùng tên và ảnh của hồ sơ ảo có sẵn từ migration 0005 và 0007. Hiển thị nhãn Kỳ thủ ảo trong ván và lịch sử, giữ logic Elo. Tái hiện bằng tài khoản thử, ghép nhanh xếp hạng, đợi đối thủ ảo, kết thúc ván và mở Hồ sơ. Build, typecheck, lint, Vitest 61/61 đạt. Playwright Chrome và iPhone mô phỏng kiểm tra ghép bot, Elo và lịch sử. Nhóm đầu đạt 5/6, bài hai người trên iPhone không vào bàn kịp và đạt khi chạy lại riêng. Kiểm tra lại ván xếp hạng với đối thủ ảo đạt 2/2. [Chrome](docs/evidence/virtual-match-history-chromium.png) · [iPhone](docs/evidence/virtual-match-history-mobile.png). Chưa triển khai.

### Màu quân thắng và Elo trên thẻ kết quả
Thẻ kết quả hiển thị Trắng thắng hoặc Đen thắng, Elo sau ván và mức thay đổi có dấu. Giữ lý do kết thúc, hòa và hủy. Kiểm tra bằng hai tài khoản thử ghép xếp hạng, cho Linh đầu hàng, xác nhận cả hai thấy đúng màu quân thắng cùng Elo đúng dấu. Build, typecheck, lint, Playwright ván chung máy và xếp hạng 4/4; xác minh lại xếp hạng và lưu ảnh 2/2. [Chrome](docs/evidence/result-rating-chromium.png) · [iPhone](docs/evidence/result-rating-mobile.png). Chưa triển khai.

### Tên hai người chơi trên bàn
Bỏ tiền tố màu khỏi tên người chơi và bỏ nhãn Kỳ thủ ảo khỏi tên và lịch sử. Ván online lấy cả hai tên từ snapshot, ván chung máy vẫn dùng màu để nhận diện ghế. Thẻ kết quả giữ màu quân thắng và Elo. Kiểm tra bằng build, typecheck, lint và nhóm chơi online trên Chrome và iPhone mô phỏng. Chạy lại nhóm bot, ghép xếp hạng và lịch sử 6/6, lưu lại ảnh kết quả và lịch sử. Chưa triển khai.

### Đối thủ mới sau ghép nhanh
Sau ván ghép nhanh, hàng công cụ được thay bằng Đối thủ mới. Nút mở lượt ghép khác với chế độ và mốc thời gian cũ. Tái hiện bằng hai tài khoản thử ghép xếp hạng, đầu hàng, chọn Xem lại, bấm Đối thủ mới rồi hủy tìm. Build, typecheck, lint và Playwright Chrome và iPhone mô phỏng 4/4 đạt. [Chrome](docs/evidence/new-opponent-chromium.png) · [iPhone](docs/evidence/new-opponent-mobile.png). Chưa triển khai.

### Mở đấu xếp hạng trên Worker maskchess

Bật `RANKED_ENABLED` trong wrangler.jsonc ở gốc. Triển khai từ commit 2951066 với riêng thay đổi này. Cloudflare xác nhận phiên bản 9061141e-cb93-41a5-85f7-f4364137958f nhận 100% lưu lượng và cờ xếp hạng là true. Dry-run, health, tùy chọn Google và đọc bảng xếp hạng từ D1 đều đạt. Playwright local 4/4 trên Chrome và iPhone mô phỏng với nhóm Ghép nhanh xếp hạng. Bước xác nhận trên cloud là đăng nhập Google, chọn Xếp hạng → Ghép trận nhanh, hoàn thành một ván và đối chiếu Elo cùng lịch sử trong Hồ sơ.

### Bàn mời tự bắt đầu khi đủ hai người
Chọn chế độ và mốc thời gian ở sảnh, tạo bàn và gửi mã hoặc link. Chủ bàn vẫn ở sảnh đến khi người thứ hai vào thành công, sau đó cả hai mở cùng ván. Không có bước sẵn sàng. Kiểm tra cạnh tranh ghế, xác nhận cùng gameId, nối lại và Elo ván mời xếp hạng. Build, typecheck và lint đạt. Nhóm online và giao thức ban đầu đạt 31/32, bài Chrome còn so đồng hồ theo thiết lập cũ. Sửa bài kiểm tra để chọn 10+15 ở sảnh và chạy lại nhóm bàn mời 6/6 trên Chrome/iPhone. [Chrome](docs/evidence/invite-auto-start-chromium.png) · [iPhone](docs/evidence/invite-auto-start-mobile.png). Chưa triển khai.

### Chế độ thời gian trong lịch sử ván

Lưu thời gian ban đầu và thời gian cộng mỗi nước cùng bản ghi ván trong D1. Mở Hồ sơ sau một ván 3+2 hoặc 5 phút để đối chiếu với thiết lập ở sảnh. Ván cũ thiếu dữ liệu thời gian chỉ hiện ngày giờ và kết quả. Đạt build, typecheck, lint, Vitest 61/61 và Playwright 4/4 với nhóm hồ sơ và ghép nhanh xếp hạng với bot. [Desktop](docs/evidence/history-time-control-chromium.png) · [iPhone mô phỏng](docs/evidence/history-time-control-mobile.png). Chưa triển khai Cloudflare.

### Chặn tự đấu xếp hạng từ hai phiên
Ngoài chế độ thử local, cùng tài khoản không thể dùng mã mời xếp hạng của mình, chiếm hai ghế hoặc tiếp quản lượt tìm đang chờ của phiên khác. Lệnh thử lại cùng phiên vẫn hoạt động. Luồng tài khoản thử trong dev giữ nguyên và kiểm tra D1 từ chối cấp hai ghế Elo cho cùng user ID. Kiểm chứng bằng các ca RoomDO mô phỏng cấu hình production và dev, kiểm tra khóa D1 và Playwright bàn mời/ghép nhanh xếp hạng trên Chrome/iPhone (4/4). Build, typecheck và lint đạt. Chưa triển khai.

### Thẻ kết quả và thông tin hai người chơi
Thẻ kết quả online giữ Tái đấu, thêm Đối thủ mới và dấu × để đóng. Logo Joker ở đầu màn hình điện thoại dẫn về sảnh. Hàng tên dùng ảnh đại diện từ hồ sơ công khai và căn Elo bên phải. Elo cập nhật sau quyết toán và giữ đúng khi đổi màu tái đấu. Tài khoản khách không hiện Elo. Kiểm tra bằng hai tài khoản thử ghép xếp hạng, đầu hàng, đóng thẻ và mở lượt ghép mới từ thẻ của người còn lại. Build, typecheck, lint, Vitest 65/65, Playwright ván chung máy và xếp hạng 6/6, kiểm tra lại Elo khi tái đấu 4/4 và bố cục cuối 2/2. [Thẻ kết quả](docs/evidence/result-actions-mobile.png) · [Hàng người chơi](docs/evidence/player-identity-mobile.png). Chưa triển khai.

### Số ván ở sảnh và mốc Bộ sưu tập

Thẻ hồ sơ ở sảnh đếm toàn bộ ván đã lưu trong lịch sử online. Bộ sưu tập dùng số ván xếp hạng đã chốt, gồm cả ghép xếp hạng với bot, và giữ các skin đã mở. Bỏ thẻ Ván trên máy và chỉ hiện nút Tiếp tục ván cạnh các chế độ offline khi có ván đang chơi dở. Kiểm tra bằng hai ván xếp hạng và một ván giao hữu, đối chiếu thẻ sảnh và Hồ sơ tăng ba ván, Bộ sưu tập tăng hai ván. Đạt build, typecheck, lint, Vitest 65/65 và Playwright 6/6 trên Chrome và iPhone mô phỏng. [Desktop](docs/evidence/lobby-history-count-chromium.png) · [iPhone mô phỏng](docs/evidence/lobby-history-count-mobile.png). Chưa triển khai Cloudflare.

### Kiểm tra mức sẵn sàng phát hành

Bản mã trong workspace đạt build, lint, typecheck, Vitest 65/65 và Playwright 102/102 trên Chrome, WebKit và iPhone mô phỏng. Dry-run Worker maskchess đạt. Bản cloud đang bật xếp hạng, Google hoạt động ở bước tùy chọn đăng nhập, D1 đã đủ migration và API trả 200 hồ sơ ảo. Khi kiểm tra, D1 có 10 ván online đã lưu và chưa có kết quả xếp hạng. Các thay đổi mới vẫn ở workspace. Bước xác nhận trước khi mở rộng là cập nhật bản beta rồi chơi một ván xếp hạng bằng Google trên hai thiết bị thật, kiểm tra nối lại, Elo và lịch sử. Chưa xác minh chính sách dữ liệu và khôi phục D1.

### Chỉnh sửa hồ sơ trong tab hiện tại

Mở Hồ sơ → Chỉnh sửa hồ sơ, đổi nền, lưu rồi bấm Về hồ sơ. Trang chỉnh sửa và trang hồ sơ dùng cùng một tab. Build, typecheck, lint và Playwright N02–N03, R01 đạt 2/2 trên Chrome và iPhone mô phỏng. [Desktop](docs/evidence/profile-editor-chromium.png) · [iPhone mô phỏng](docs/evidence/profile-editor-mobile.png). Chưa triển khai Cloudflare.

### Tiếng Anh trong Bộ sưu tập

Bổ sung bản dịch mô tả của sáu bộ quân úp trong Stitch và sửa tiêu đề theo ngôn ngữ. Bỏ các cụm dịch cũ từng thay một phần câu. Đổi sang English ở sảnh, mở Collection và chọn từng bộ quân để kiểm tra mô tả, mốc xếp hạng, nút và nhãn hỗ trợ đọc màn hình. Đổi lại Tiếng Việt và kiểm tra mốc 5 ván. Ca hồi quy thấy mô tả Joker tiếng Việt trước khi sửa. Đạt build, typecheck, lint và Playwright 9/9 trên Chrome, WebKit và iPhone mô phỏng. [Desktop](docs/evidence/collection-english-chromium.png) · [iPhone mô phỏng](docs/evidence/collection-english-mobile.png). Chưa triển khai Cloudflare.

### Elo riêng theo mốc thời gian

Migration `0008_time_control_ratings.sql` đã áp dụng vào D1 local. Điểm và sự kiện Elo chung được giữ ở Chớp. Tài khoản thật bắt đầu Siêu chớp và Nhanh ở 1200, còn hồ sơ ảo giữ điểm mẫu hiện có cho cả ba nhóm. Chốt ván dùng nhóm thời gian ban đầu của ván. Vào Xếp hạng để đổi nhóm bằng thanh ngang. Vào Hồ sơ để xem Elo hiện tại, đỉnh Elo và ba đường biến động có nhãn bên phải. Có thể thử với Linh và Minh qua ba ván xếp hạng 1+2, 3+2 và 10+15 rồi đối chiếu điểm giữa bàn cờ, hồ sơ và bảng xếp hạng.

Đạt lint, typecheck, build, Vitest 67/67 và 12 ca Playwright liên quan trên Chrome và iPhone mô phỏng. [Biểu đồ desktop](docs/evidence/rating-categories-chromium.png) · [Biểu đồ iPhone](docs/evidence/rating-categories-mobile.png) · [Xếp hạng desktop](docs/evidence/leaderboard-categories-chromium.png) · [Xếp hạng iPhone](docs/evidence/leaderboard-categories-mobile.png). Khi phát hành, áp dụng migration D1 trước khi cập nhật Worker.

### Đường biến động Elo theo mốc kết thúc ván

Nối Elo sau mỗi ván bằng đoạn thẳng và gộp các điểm trùng thời gian. Khi phạm vi nằm trong một ngày, biểu đồ hiển thị ngày đó một lần. Mở Hồ sơ → Biến động Elo → Tất cả và kiểm tra chuỗi 1200 → 1184 → 1201. Đạt build, typecheck, lint và bốn ca Playwright về biểu đồ và ba mức Elo trên Chrome và iPhone mô phỏng. [Chrome](docs/evidence/rating-line-chromium.png) · [iPhone](docs/evidence/rating-line-mobile.png).

### Áp dụng migration Elo trên production

Đã áp dụng `0008_time_control_ratings.sql` vào D1 mà Worker `maskchess` đang dùng. Xác nhận 201 hồ sơ có đủ bốn cột Elo mới và API bảng xếp hạng của cả ba nhóm trả HTTP 200. Nút đăng nhập trên bản deploy mở được màn hình Google. Bước Google xác thực tài khoản rồi quay lại MaskChess cần kiểm tra bằng phiên đăng nhập thật.

### Bot bậc 2 cho cờ úp

Bot bậc 2 dùng giá trị kỳ vọng theo số quân chưa lộ của từng màu để chấm quân úp có thể bắt ngay. Ví dụ giá trị kỳ vọng 3 và vai trò Xe ở góc có điểm vị trí 0 thì giá trị là 3. Bộ chấm cộng trọng số vị trí theo vai trò đang đi, thưởng nhỏ cho quân đã lộ và Tốt tiến sâu, rồi xét nước đáp cho tối đa năm nước được chấm cao nhất. Bot trên máy và bot ghép nhanh dùng bậc 2. Bậc 1 vẫn có thể chạy trong bộ đối chứng.

Chạy `HC_BOT_ARENA=24 pnpm exec vitest run packages/bot/src/bot.arena.test.ts` để lặp lại 24 thế xuất phát đổi màu. Hai bậc dùng tối đa hai mẫu và 200 bước kiểm tra mỗi lượt. Kết quả 48 ván gồm 26 thắng, 21 hòa và 1 thua cho bậc 2, tương đương 76,0% điểm nếu tính hòa nửa điểm. Bậc 2 thắng 14 ván cầm Trắng và 12 ván cầm Đen. Không có nước sai hoặc ván bị cắt ở 200 nửa nước. Trong bốn lượt đo song song, p95 bậc 2 là 76,89–86,95 ms và bậc 1 là 75,94–85,07 ms. Arena dùng giới hạn bước cố định để lặp lại kết quả, không đo độ trễ Cloudflare.

Đạt build, lint, typecheck, 68 ca Vitest và bốn ca Playwright trên Chrome và iPhone mô phỏng. Để thử tay, mở Đấu với máy hoặc Ghép trận nhanh xếp hạng trong môi trường local và kiểm tra bot đáp nước hợp lệ. Chưa triển khai production.

### Thử độ sâu tìm nước của bot bậc 2

Thử cục bộ trên 36 thế cờ từ 12 seed với cùng cách chấm và năm ứng viên gốc. Bản thử 3 nửa nước xét thêm một lượt của bot sau nước đáp, có cắt nhánh khi nước đáp đã không thể hạ điểm thấp nhất. Khi bỏ trần thời gian và cho hoàn tất một mẫu, độ sâu 2 có p50/p95 28,86/78,49 ms, độ sâu 3 có p50/p95 246,76/1044,80 ms. Khi dùng ngân sách online 75 ms, 200 bước và tối đa hai mẫu, độ sâu 2 hoàn tất ít nhất một vòng tìm kiếm trên 33/36 thế, còn độ sâu 3 trên 0/36 thế. Các lệnh trả về đều hợp lệ. Kết quả đo trên máy local, chưa đo sức chơi của độ sâu 3. Giữ cấu hình chạy hiện tại và gỡ mã đo tạm.

### Thử độ sâu bot theo nhóm giờ ở local

Bot Đấu với máy trên localhost và bot ghép trận với cấu hình thử dùng Siêu chớp 2, Chớp 3 và Nhanh 4 nửa nước. Sau khi có kết quả ở độ sâu 2, bot thử sâu 3 trên ba ứng viên tốt nhất rồi sâu 4 trên hai ứng viên nếu còn ngân sách. Khi dừng giữa vòng, bot dùng kết quả của độ sâu đã hoàn tất gần nhất. Ngân sách thử cho Chớp là 650 ms, Nhanh là 1700 ms và còn phụ thuộc đồng hồ. Production vẫn dùng độ sâu 2.

Thử tay tại http://127.0.0.1:8787/game bằng cách chọn Đấu máy, cầm Đen và chọn 1, 5 hoặc 10 phút để xem bot đi trước. Đã đối chiếu bản build đang được phục vụ tại cổng 8787 và thử một ván Nhanh. Đạt build, lint, typecheck, 69 ca Vitest và sáu ca Playwright kiểm tra đủ ba nhóm giờ trên Chrome và iPhone mô phỏng.

Playwright kiểm tra thêm bốn lượt ghép bot Giao hữu 10 phút và Xếp hạng 5 phút trên Chrome và iPhone mô phỏng. Ca xếp hạng chờ đồng hồ người chơi chạy trước khi đầu hàng để lệnh dùng đúng phiên bản nước đi sau lượt mở đầu của bot.

### Giảm đổi quân ngang của bot bậc 2

Tái hiện với thế cờ cân quân có Xe trắng ở h4, Xe đen ở a4 và Vua đen ở a5. Bản cũ đi h4–a4 và cho phép Vua bắt lại. Bản mới trừ 0,3 điểm Tốt cho nhánh bắt rồi bị bắt lại ngay khi chênh lệch vật chất trước nước đi nhỏ hơn một Tốt. Bot chọn h4–h5 trong thế đó và vẫn bắt Xe a4 nếu dời Vua đen để Xe mất bảo vệ. Lượt chấm nhanh dùng giá trị kỳ vọng theo màu cho quân còn úp trong nước bắt của đối thủ. Kiểm tra giữ Xe, bắt Xe không được bảo vệ và giá trị kỳ vọng của quân úp bằng các thế cố định trong `packages/bot/src/bot.test.ts`.

Đạt build, lint, typecheck, 70 ca Vitest và tám ca Playwright trên Chrome và iPhone mô phỏng. Bản build đang được phục vụ ở cổng 8787. Chưa đo lại tỷ lệ đổi quân qua loạt đấu đối chứng, chưa triển khai production.

### Giải vòng tròn bot local

Arena xếp hạng bốn cấu hình Classic (bậc 1, sâu 2), Scout (bậc 2, sâu 2), Tactician (bậc 2, sâu tối đa 3) và Strategist (bậc 2, sâu tối đa 4). Mỗi cặp đấu hai ván trên mỗi seed và đổi màu. Mỗi lượt có tối đa 600 bước kiểm tra và hai mẫu, với giới hạn bước cố định để tái lập. Thắng được 1 điểm, hòa hoặc chạm trần 200 nửa nước được 0,5 điểm. Ván chạm trần có cột riêng và mọi lệnh sai làm phép thử thất bại. Arena chạy local, bảng điểm độc lập với Elo người chơi.

Chạy `HC_BOT_ARENA=4 pnpm exec vitest run packages/bot/src/bot.arena.test.ts` hai lần với `HC_BOT_FIRST_SEED=0` và `HC_BOT_FIRST_SEED=4` để tái hiện 96 ván. Hai lượt hoàn tất trong 333 và 347 giây khi chạy song song trên máy local, không có lệnh sai hoặc ván chạm trần.

| Bot | Thắng | Hòa | Thua | Điểm / 48 |
| --- | ---: | ---: | ---: | ---: |
| Tactician | 18 | 17 | 13 | 26,5 |
| Strategist | 18 | 17 | 13 | 26,5 |
| Scout | 16 | 20 | 12 | 26 |
| Classic | 2 | 30 | 16 | 17 |

Tactician và Strategist thắng nhau 8–8. Scout cân bằng 5 thắng, 6 hòa, 5 thua trước mỗi bot sâu hơn. Độ sâu là mức tối đa, và số liệu chưa ghi nhận mức thực sự hoàn tất theo lượt. P95 local qua hai lượt là 145–168 ms cho Scout và 220–231 ms cho hai bot sâu hơn. Đạt 70 ca Vitest thường, lint và typecheck. Cấu hình ghép trận giữ nguyên.

### Thử năm cấu hình bot bậc 2

Arena vòng tròn gồm Scout và bốn biến thể thử nghiệm. Keeper tăng chi phí đổi quân ngang lên 0,6 Tốt, Explorer tăng thưởng lật quân lên 0,25 Tốt, Sentinel thưởng tối đa bốn quân đồng minh kề Vua với 0,08 Tốt mỗi quân, Wide Scout xét tám ứng viên thay vì năm. Các biến thể được truyền qua `BotLimits.variant`, không được cấu hình trong các lối chơi hiện tại. Mỗi cặp đổi màu trên cùng tám seed, 600 bước kiểm tra mỗi lượt, hai mẫu và tối đa 200 nửa nước. Thắng một điểm, hòa hoặc chạm trần nửa điểm. Chạy `HC_BOT_ARENA=8 pnpm exec vitest run packages/bot/src/bot.arena.test.ts` để tái hiện.

| Bot | Thắng | Hòa | Thua | Điểm / 64 | p95 mỗi lệnh |
| --- | ---: | ---: | ---: | ---: | ---: |
| Wide Scout | 27 | 18 | 19 | 36 | 244,23 ms |
| Explorer | 24 | 19 | 21 | 33,5 | 176,96 ms |
| Keeper | 25 | 13 | 26 | 31,5 | 198,67 ms |
| Scout | 24 | 13 | 27 | 30,5 | 203,54 ms |
| Sentinel | 17 | 23 | 24 | 28,5 | 195,78 ms |

Không có lệnh sai hoặc ván chạm trần. Lượt đầu in ra sau 842 giây nhưng Vitest đánh dấu quá hạn 600 giây. Đã tăng giới hạn riêng cho arena lên 1200 giây và chạy lại thành công sau 843 giây với cùng thắng/hòa/thua và thứ hạng. Bộ test thường đạt 70 ca, lint và typecheck đạt. Chưa thống kê tỷ lệ bắt rồi bị bắt lại hoặc số lượt thực sự hoàn tất độ sâu 2.

### Bot thử nghiệm với cây xác suất và tìm sâu dần

Ordered Scout xếp nước bắt theo giá trị quân đích và thưởng nhỏ cho nước lật quân. Deep Scout kết hợp thứ tự này với độ sâu tối đa 4, giữ kết quả vòng hoàn chỉnh gần nhất. Oracle và Deep Oracle dùng Expectiminimax với độ sâu tối đa lần lượt 2 và 3. Chúng xét tối đa năm ứng viên gốc, tính xác suất theo số quân từng loại còn úp của mỗi màu và cập nhật phân bố sau mỗi kết quả. Star Pruning và ISMCTS là hạng mục tương lai.

Chạy `HC_BOT_ENTRANTS='Scout,Ordered Scout,Deep Scout,Oracle,Deep Oracle' HC_BOT_ARENA=1 pnpm exec vitest run packages/bot/src/bot.arena.test.ts` để thử cả nhóm. Lượt kiểm tra 6 ván với `HC_BOT_ENTRANTS='Scout,Oracle,Deep Scout'` không có lệnh sai hay ván chạm trần. Scout và Deep Scout đạt 2,5/4, Oracle đạt 1/4. Lượt này dùng một seed để kiểm tra tích hợp. Đạt 10 ca test bot, lint và typecheck.

Lượt vòng tròn đủ năm bot dùng seed 0–3 với `HC_BOT_ARENA=1` và `HC_BOT_FIRST_SEED` tương ứng. Cả 80 ván hoàn tất, không có nước sai hoặc ván chạm trần. Deep Scout đạt 23/32 điểm (18 thắng, 10 hòa, 4 thua). Scout và Ordered Scout cùng đạt 20,5/32 (16 thắng, 9 hòa, 7 thua). Oracle và Deep Oracle cùng đạt 8/32 (2 thắng, 12 hòa, 18 thua). Dùng cùng giới hạn 600 bước mỗi lượt. Arena chưa ghi nhận độ sâu hoàn thành nên bảng điểm phản ánh cả thuật toán lẫn ngân sách thử.

#### Mở rộng lên 320 ván

Chạy thêm 240 ván trên seed 4–15 bằng bốn lượt `HC_BOT_ARENA=3` với `HC_BOT_FIRST_SEED` lần lượt là 4, 7, 10 và 13. Dùng danh sách năm bot và ngân sách 600 bước như đợt trước. Cả bốn lượt đạt, không có nước sai hay ván chạm trần. Thời gian p95 đo mỗi lần gọi bot trên máy local khi bốn lượt chạy song song. Bảng ghi khoảng từ p95 thấp nhất đến cao nhất của từng bot.

| Bot | Thắng mới | Hòa mới | Thua mới | Điểm mới / 96 | Điểm gộp / 128 | p95 mỗi lệnh |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Deep Scout | 58 | 24 | 14 | 70 | 93 | 243–268 ms |
| Scout | 53 | 26 | 17 | 66 | 86,5 | 158–198 ms |
| Ordered Scout | 53 | 26 | 17 | 66 | 86,5 | 159–204 ms |
| Deep Oracle | 3 | 33 | 60 | 19,5 | 27,5 | 189–208 ms |
| Oracle | 2 | 33 | 61 | 18,5 | 26,5 | 198–207 ms |

Deep Scout đứng đầu ba trong bốn lượt mới. Trong 24 ván gặp trực tiếp Scout ở đợt mới, Deep Scout thắng 9, hòa 8 và thua 7.

### Benchmark đối đầu và tìm kiếm thích ứng

Đã thêm Adaptive Scout, Hybrid Scout, Deep Scout TT, Deep Scout Q và Deep Scout PVS vào bộ thử nghiệm. Adaptive dùng độ sâu 1 với khai cuộc còn ít nhất 16 quân úp khi Vua an toàn, Hybrid cho một số thế còn quân úp và ít nước hợp lệ, rồi Deep Scout với trần độ sâu 3 hoặc 4 tùy số quân trên bàn. Hybrid liệt kê kết quả lật ở nước gốc rồi xét một nước đáp trên một mẫu quân úp. Quiescence bổ sung tối đa hai nửa nước bắt quân hoặc thoát chiếu sau lá tìm kiếm.

Đã chạy 900 ván đối đầu, 100 ván mỗi cặp, chia đều cho 600 bước mỗi lượt và 75 ms mỗi lượt. Báo cáo và lệnh tái hiện nằm trong [benchmark bot](docs/bot-search-benchmark.md). Adaptive đạt 24,5/100 trước Deep Scout. Deep Scout Q đạt 54,5/100 trước Deep Scout, nhỉnh hơn trong cả hai ngân sách thử. Arena thử nghiệm dùng Deep Scout làm đối chứng. Đạt 72 ca Vitest thường, typecheck và lint. Lượt test thường chạy cùng nhiều tiến trình arena gặp ba lỗi quá hạn và đã qua khi chạy lại lúc các lượt đấu gần hoàn tất.

### Đấu thử Deep Scout Q trong dev

Chế độ Đấu máy trên localhost dùng Deep Scout Q. Trần độ sâu lần lượt là 2, 3 và 4 cho Siêu chớp, Chớp và Nhanh. Mở http://127.0.0.1:8787/game, chọn Đấu máy và cầm Đen để bot đi trước. Bản build mới đã được phục vụ tại cổng 8787. Đạt build, typecheck và chín ca Playwright xác nhận cấu hình worker và nước khai cuộc trên Chromium, WebKit và iPhone mô phỏng.

### Thử điểm vai trò quân úp trong Đấu máy dev

Deep Scout Q trên localhost cộng giá trị vai trò úp nhân 0,1 vào phần chấm. Xe úp nhận 0,5 điểm và Tốt úp nhận 0,1 điểm. Lượt chấm nhanh, sắp xếp nước bắt và cây chiến thuật dùng điểm này. Khi quân lật, phần điểm vai trò úp biến mất. Mở http://127.0.0.1:8787/game và chọn Đấu máy để thử sau khi tải lại trang. Chưa đo lại bằng giải đối đầu.

Đối đầu bản Deep Scout Q gốc trên 25 seed mới (61–85), đổi màu ở cả hai ngân sách. Bản cộng điểm vai trò úp thắng 23, hòa 11, thua 16 ở 600 bước mỗi lượt và thắng 20, hòa 12, thua 18 ở 75 ms mỗi lượt. Tổng 54,5–45,5 sau 100 ván, không có lệnh sai hoặc ván chạm trần. P95 ở lượt 75 ms là 80,32–87,97 ms cho bản mới và 81,06–86,03 ms cho bản gốc, đo theo nhiều nhóm chạy song song. Chọn cặp bằng `HC_BOT_ENTRANTS='Deep Scout Q,Deep Scout Q + vai trò úp'` trong arena.

### Mười mức Đấu máy trong dev

Đấu máy localhost có mười mức từ 200 đến 2000, cách nhau 200. Bậc thấp giới hạn độ sâu và số bước tìm. Bậc 200 chọn trong nhóm năm nước được chấm nhanh cao nhất, còn 2000 dùng Deep Scout Q đầy đủ với điểm vai trò quân úp. Mức được lưu cùng ván local. Các mốc dùng làm nhãn thử nghiệm, chưa hiệu chuẩn Elo bằng đối đầu. Mở http://127.0.0.1:8787/game, chọn Đấu máy, sức chơi và cầm Đen để xem nước đầu. Đã xác nhận bản build ở cổng 8787, đạt build, typecheck, lint và tám ca Playwright trên Chromium và iPhone mô phỏng.

### Thanh kéo sức chơi và bậc bot ghép nhanh

Đấu máy trên dev chọn sức chơi bằng thanh kéo 200–2000, bước 200. Khi ghép nhanh gặp máy, server lấy Elo của hồ sơ đối thủ theo nhóm thời gian và dùng cấu hình độ khó gần nhất. Ví dụ 1850 dùng bậc 1800, 1900 dùng bậc 2000. Elo hiển thị và Elo dùng để tính biến động xếp hạng là Elo hồ sơ. Ván cũ thiếu Elo đối thủ dùng 1200.

Thử tại http://127.0.0.1:8787/game và sảnh ghép nhanh. Đạt 81 ca Vitest, typecheck, lint, build và sáu ca Playwright cho thanh kéo, ghép bot và chốt Elo trên Chromium và iPhone mô phỏng. Sức chơi của các bậc vẫn là cấu hình thử nghiệm.

### Hướng dẫn Cách chơi

Đổi nhãn ở sảnh thành Cách chơi. Trang Việt và Anh trình bày theo thứ tự bắt đầu ván, đi và lật quân, nước đặc biệt, rồi kết quả ván. Có ví dụ b1–c3 lật Xe, cách đọc đồng hồ 3 + 2 và điều kiện nhập thành, bắt qua đường, phong cấp. Mở http://127.0.0.1:8787/ rồi chọn Cách chơi. Đạt build, typecheck và hai ca Playwright trên Chromium và iPhone mô phỏng. Lint toàn repo báo import `profileRating` chưa dùng trong `Leaderboard.tsx`, ngoài phần hướng dẫn.

### 20/12/2026 · Bảng xếp hạng hiện hạng của bạn

API `/api/leaderboard` nhận phiên đăng nhập và trả thêm `me` gồm hạng, Elo theo đúng cột đang chọn (tìm trong 500 hạng đầu, ngoài danh sách thì đếm theo thứ tự Elo, tên, mã). Leaderboard.tsx thay nhãn “Elo của bạn” bằng “Hạng của bạn #N”, bỏ dòng phụ “N kỳ thủ · Elo …”, ẩn nhãn khi là khách. leaderboard.test.ts thêm ca cho `me`, leaderboard.spec.ts bỏ kiểm tra dòng phụ và xác nhận khách không thấy nhãn hạng, online.spec.ts so hạng hiển thị với cột Xếp hạng của Linh ở cả ba chế độ.

Kiểm tra tại `http://127.0.0.1:8787/leaderboard` sau khi **Thử với Linh** trên desktop 1440×900 và iPhone 13 mô phỏng: nhãn hiện “Hạng của bạn #84”, đổi Siêu chớp/Chớp/Nhanh cập nhật đúng hạng. Đạt `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` (82 đạt, 1 bỏ qua) và Playwright 6/6 ca `-g 'Bảng xếp hạng có 200|Ảnh cá nhân|Ba Elo độc lập'` trên Chrome và iPhone mô phỏng. Ảnh [desktop](docs/evidence/leaderboard-rank-desktop.png) và [điện thoại](docs/evidence/leaderboard-rank-mobile.png). Chưa thử thiết bị thật.

### Queen Strike

Bàn cờ local và online dùng chung `QueenStrikeEffect` khi quân đang đi lật thành Hậu hoặc Tốt phong Hậu. Hiệu ứng kéo dài 680 ms, dùng lại nhịp quân cũ trước khi Hậu rơi, phát tiếng va ở mốc 220 ms và giới hạn hai vệt vàng trong bàn. Nước đi và lượt được xử lý ngay. Nếu nước đó kết thúc ván, thẻ kết quả xuất hiện sau pha va chạm. Tắt âm vẫn giữ hiệu ứng hình. Giảm chuyển động chỉ cập nhật quân và phát tiếng va ngay nếu đã bật âm.

Thử ở http://127.0.0.1:8787/game bằng cách lật Hậu hoặc chọn Hậu ở hộp phong cấp. Ảnh pha sóng va chạm trên [desktop](docs/evidence/queen-strike-desktop.png) và [iPhone mô phỏng](docs/evidence/queen-strike-mobile.png).

Đạt build, lint, typecheck, 82 ca Vitest và 18 ca Playwright trên Chromium, WebKit và iPhone mô phỏng. Playwright kiểm tra lật Hậu, phong Hậu, tắt âm, giảm chuyển động, dọn hiệu ứng, kết nối lại và nước đi trước. Chưa thử loa trên điện thoại thật.

### Giảm thời gian mở bàn trên bản deploy

Xóa ảnh avatar mẫu mã hóa base64 khỏi template bàn cờ. Ảnh này bị bỏ khi giao diện React gắn bàn thật, nhưng trước đó vẫn phải tải trong gói JavaScript. `pnpm build` cho gói bàn 41,21 KB (gzip 8,11 KB), trước sửa là 807,94 KB (gzip 577,32 KB).

Đo Chrome với cấu hình iPhone 13, CPU chậm 4 lần, độ trễ 90 ms và tải xuống 200 KB/s. Để tái hiện, mở phiên trình duyệt mới ở `/game`, bấm **Vào bàn**, đo từ thao tác bấm đến khi ô b1 hiển thị và xem số byte phản hồi của `game-*.js`. Cùng điều kiện thử, local trước sửa mất khoảng 3,59 giây và bản deploy mất khoảng 3,72 giây. Local sau sửa mất khoảng 1,05 giây. Phép thử kéo 80 khung ở CPU chậm 6 lần trên bản deploy có p95 16,7 ms, chưa tái hiện khựng khi kéo. Chưa đo xác nhận nước đi trên phiên xếp hạng thật. Bản sửa đang ở local.

Đạt build, lint, typecheck, 7 ca Chrome desktop và 4 ca Chrome mô phỏng Pixel 7. Trên WebKit mô phỏng iPhone, thao tác chạm thật trong trình duyệt tự động vào bàn và đi b1–c3 thành công ở local và bản deploy. Một số ca dùng click tự động ở nút Vào bàn bị quá hạn trên cả hai bản. Dừng nhóm WebKit sau khi đối chiếu lỗi với bản deploy.

### Nhịp đi của bot và lật quân online

Bot local chờ đủ 1.000 ms kể từ lúc tới lượt, kể cả khi Worker tìm xong sớm hoặc phải dùng nước dự phòng. Phòng ghép nhanh chỉ cho bot đi khi tới cùng mốc. Nếu bot phải phong cấp, thao tác chọn quân vẫn thuộc nước đang xử lý. Đồng hồ của ván quyết định hết giờ như thường lệ.

Khi nhận xác nhận nước đi, quân lật thường đổi mặt sau 40 ms và hoàn tất sau 80 ms. Queen Strike bỏ 70 ms chờ di chuyển nếu quân đã tới ô đích bằng bản xem tạm. Máy chủ gửi bộ trạng thái qua ACK cho người vừa đi và broadcast cho đối thủ, đồng thời kiểm tra phiên song song với việc đọc phòng. Thử tại `/game` với bot và ở sảnh với Ghép trận nhanh. Các ca B02 và Ghép nhanh đo chênh lệch từ mốc lượt bằng đồng hồ của ván. Ca P07 giả lập mạng chậm để kiểm tra xem tạm, lật quân, nước đi trước và phục hồi nếu bị từ chối.

Đạt build, lint, format, typecheck và 82 ca Vitest. Bộ kiểm tra tập trung chạy lại đạt 10/10 trên Chrome desktop và Chrome mô phỏng Pixel 7. Lượt rộng đầu qua 21/22, với một lần quá hạn mở màn ở ca ghép bot khi dùng click chuột trên mô phỏng cảm ứng. Ca chạy lại dùng thao tác chạm và qua ở cả hai môi trường.

### Logo tab và màn hình tải khi reload

Dùng logo Joker hiện có của MaskChess cho favicon và màn hình tải nền tối. HTML hiển thị logo trong lúc tải ứng dụng. Màn hình tải tiếp tục xuất hiện khi đọc ván trên máy, kết nối lại phòng online hoặc tải khung sảnh, bàn cờ hay bộ sưu tập. Sau khi nội dung sẵn sàng, màn hình tải biến mất ngay. Nếu không tải được gói của khung giao diện, màn hình hiện nút Tải lại.

Thử tại http://127.0.0.1:8787/. Tải lại với chế độ giới hạn tốc độ tải để kiểm tra logo tab và màn hình tải. Sau đó tải lại từ một ván đã đi nước để kiểm tra khôi phục ván. Đã đạt build, lint, format và typecheck.

Đã kiểm tra favicon, màn hình tải tiếng Việt và tiếng Anh, rồi mở lại sảnh trên Chrome desktop và Pixel 7 mô phỏng. Ảnh [desktop](docs/evidence/loading-desktop.png) và [điện thoại](docs/evidence/loading-mobile.png).

Đạt 6/6 ca Playwright tập trung trên desktop và Pixel 7 mô phỏng. Ca reload sảnh trì hoãn JavaScript và gói giao diện. Ca reload ván trên máy trì hoãn đọc ván. Ca reload online trì hoãn phản hồi WebSocket bằng dữ liệu thử. Lượt kiểm tra rộng trước đó ghi nhận quá hạn thao tác ở hai ca desktop.

### Ghép nhanh xếp hạng trong 100 Elo và quay lại bàn

Hàng đợi giữ nhiều phòng cùng thời lượng, ưu tiên người thật gần Elo nhất và kiểm tra lại chênh lệch trước khi xếp hạng. Bot xếp hạng được chọn trong 200 hồ sơ ảo theo Elo của đúng nhóm Siêu chớp, Chớp hoặc Nhanh. Nếu sau 5 giây chưa có người và cũng không có hồ sơ ảo trong phạm vi 100 Elo, sảnh báo chưa có đối thủ phù hợp. Ghép giao hữu dùng cấu hình cũ.

Nút **Về sảnh** giữ ván online đang chạy. **Quay lại ván** dưới thẻ hồ sơ mở lại phòng trên cùng trình duyệt, kể cả khi đã đóng tab. Worker kiểm tra quyền vào phòng và ván còn chạy. Sau khi ván kết thúc, sảnh ẩn nút. Thử ở http://127.0.0.1:8787/.

Bộ Playwright tập trung đạt 8/8 ca trên Chrome desktop và Pixel 7 mô phỏng, bao gồm giới hạn 100/101 Elo, hồ sơ bot, trạng thái thiếu đối thủ và quay lại đúng phòng. Ảnh [điện thoại](docs/evidence/resume-online-touch-chromium.png).

Đạt build, lint, format, typecheck và 82 ca Vitest. Chạy lại riêng giới hạn Elo và quay lại phòng trên desktop đạt 2/2. Ảnh [desktop](docs/evidence/resume-online-chromium.png).

### Thế cờ xem trước ở sảnh

Thẻ **Quay lại ván** dưới hồ sơ có ảnh xem trước thế cờ do máy chủ xác nhận, xoay theo bên người chơi cầm và đánh dấu nước vừa đi. Hình dùng lại bộ quân đang trang bị và giữ nguyên hình Joker cho quân chưa lật. Worker chỉ trả dữ liệu quân công khai cho thành viên của bàn. Thử bằng cách đi b1–c3 rồi về sảnh. Hai ca Playwright trên Chrome desktop và Pixel 7 mô phỏng xác nhận ảnh khớp thế cờ sau khi đóng tab, nút mở đúng bàn và thẻ biến mất sau khi ván kết thúc. Ảnh [desktop](docs/evidence/resume-online-chromium.png) và [điện thoại](docs/evidence/resume-online-touch-chromium.png).

### Chat trong ván giao hữu

Chat mặc định thu gọn dưới lịch sử nước đi. Trên desktop, khung mở trong cột bên phải. Trên điện thoại, ngăn mở ở đáy và dịch lên theo vùng nhìn thấy khi bàn phím chiếm chỗ. Nút hiển thị số tin chưa đọc. Có emoji nhanh, ẩn tin phía người nhận và đóng bằng nút hoặc Escape.

Máy chủ chỉ nhận và gửi tin trong ván giao hữu đang diễn ra giữa hai người. Dùng WebSocket và RoomDO hiện có, giới hạn 200 ký tự và 5 tin mỗi 10 giây, giữ tối đa 50 tin trong 30 phút rồi xóa khi sang ván mới. Cấu hình Worker MaskChess sẽ bật chat ở lần phát hành tiếp theo. Thử local tại http://127.0.0.1:8787/ bằng hai cửa sổ và một mã bàn giao hữu.

Đạt build, typecheck, lint, format và 82 ca Vitest. Playwright xác nhận chat giao hữu, vô hiệu hóa chat ở xếp hạng và ván gặp bot, gửi nhanh tối đa 5 tin, khôi phục tin khi tải lại, xóa tin khi tái đấu và vị trí ngăn khi mô phỏng bàn phím. Hai ca xếp hạng với bot chạy lại đều đạt sau khi sửa tra tên hồ sơ ảo trong lịch sử. Ảnh [desktop](docs/evidence/match-chat-desktop.png) và [điện thoại](docs/evidence/match-chat-mobile.png).

### Chat khi ghép giao hữu với máy

Ván ghép nhanh giao hữu gặp bot dùng chung khung chat với ván gặp người. Người chơi gửi tin và emoji qua luồng WebSocket hiện có. Bot tiếp tục dùng engine cờ để đi nước. Quy tắc chat xếp hạng giữ theo phạm vi giao hữu.

Đạt typecheck, build và hai ca Playwright trên Chrome. Kiểm tra gửi tin thành công trong ván gặp bot và quy tắc chat xếp hạng.

### Giữ bàn cờ trong vùng nhìn

Trang ván bỏ chiều cao mẫu cố định 1024 px. Trên desktop, bàn cờ co theo chiều cao cửa sổ và trang ván giữ nguyên vị trí khi lăn chuột. Nếu cột thông tin cao hơn màn hình, nội dung như lịch sử và chat cuộn trong cột, còn đồng hồ nằm ngoài vùng cuộn. Chặn cuộn lan trên cả trang ngoài và khung ván để hạn chế cử chỉ điều hướng của trình duyệt. Chỉ để đường về sảnh ở thanh bên trên desktop và giữ nút trong khung thông tin trên điện thoại. Thử ở http://127.0.0.1:8787/game bằng cửa sổ thấp.

Đạt build, typecheck, lint, format và hai lượt Playwright tập trung 4/4. Chrome desktop ở 1100 × 590 giữ cả bàn lẫn đồng hồ trong khung nhìn khi lăn chuột. Ca cảm ứng mô phỏng xác nhận vẫn đi quân và về sảnh rồi mở lại bàn. Ảnh [desktop](docs/evidence/game-viewport-desktop.png) và [điện thoại](docs/evidence/game-viewport-mobile.png).

### Bot luôn phong Hậu

Engine chung của Đấu máy và Ghép nhanh trả lệnh phong Hậu ngay khi tới bước chọn quân. Ca hồi quy kiểm tra cả hai bậc engine khi đã hết ngân sách và bàn còn quân úp. Người chơi vẫn có đủ bốn lựa chọn trong hộp phong cấp.

Đạt 17 ca test bot, gồm 50 ván tự đấu, typecheck, lint và build. Trước khi sửa, ca hồi quy tái hiện việc engine lấy mẫu quân úp khi xử lý phong cấp.

### Tiếng Anh mặc định

Sảnh, bàn cờ và màn hình tải của MaskChess dùng tiếng Anh khi trình duyệt chưa lưu lựa chọn. Tiếng Việt đã chọn tiếp tục được dùng sau reload. Tham số `?lang=vi` hoặc `?lang=en` đổi ngôn ngữ cho lần mở đó. Bộ E2E có dữ liệu tiếng Việt riêng cho các ca cũ và có ca với trình duyệt chưa lưu ngôn ngữ.

Đạt build, typecheck, lint, format và ba ca Playwright tập trung cho màn hình tải, ngôn ngữ mặc định và đổi ngôn ngữ. Các ca Chrome liên quan đến bố cục bàn, ghép bot gửi chat và quay lại bàn cũng đã qua trong lượt kiểm tra bản phát hành.

### Hủy nước đi trước và xem quân đã ăn

Nhấp chuột phải trên bàn để hủy nước đi trước đã xếp trên desktop. Trên màn hình cảm ứng, dùng nút **Bỏ nước đi trước**. Các quân đã ăn hiện cạnh tên bên bắt và cập nhật khi tua lại. Chỉ bên bắt thấy danh tính của quân bị bắt khi còn úp, kể cả khi truy cập lịch sử ván qua API. Bên mất quân và người chơi chung màn hình thấy Joker. Danh tính đã công khai của quân mở vẫn hiện cho cả hai bên.

Thử local bằng hai cửa sổ vào cùng bàn. Xếp một nước khi chờ lượt, nhấp chuột phải rồi cho đối thủ đi để xác nhận nước đã xếp không chạy. Sau khi ăn quân còn úp, đối chiếu hàng quân đã ăn, lịch sử và nút tua ở hai cửa sổ. Ảnh [desktop](docs/evidence/captures-chromium.png) và [iPhone mô phỏng](docs/evidence/captures-mobile.png).

Đạt build, typecheck, lint, format, 84 ca Vitest (1 ca arena tùy chọn được bỏ qua) và 10 ca Playwright trên Chrome desktop và WebKit mô phỏng iPhone. Playwright xác nhận quyền xem từ hai phiên độc lập, cả trong ván lẫn API bản đã lưu. Môi trường kiểm tra dùng Node 26 và pnpm báo dự án yêu cầu Node 24. Chưa kiểm tra trên điện thoại thật.

### Gom quân đã ăn theo loại và skin

Trên desktop, hai cụm quân đã ăn nằm dọc mép trái, sát đầu bàn của bên bắt và đổi vị trí khi xoay bàn. Trên điện thoại, cụm nằm cạnh tên người chơi. Quân cùng loại dùng chung một hình và có số đếm từ hai quân trở lên. Khi bên xem chưa biết danh tính của quân bị ăn lúc còn úp, cụm dùng mặt nạ theo skin đang trang bị.

Ca Playwright với skin Shadow đi b1–c3, a7–a6, c3×c7, a6–a5, c7×d7. Trắng thấy Tốt ×2 và Đen thấy mặt nạ Shadow ×2. Kiểm tra thêm xoay bàn, tua nước, hủy premove và quyền xem trong API lịch sử. Đạt build, typecheck, lint, format, 84 ca Vitest và 4 ca Playwright trên Chrome desktop và iPhone mô phỏng. Ảnh góc nhìn Đen trên [desktop](docs/evidence/grouped-captures-chromium.png) và [iPhone mô phỏng](docs/evidence/grouped-captures-mobile.png).

### Đồng nhất nút tua trên Safari và tăng cỡ quân đã ăn

Bốn nút tua và nút tùy chọn dùng biểu tượng SVG cùng kiểu trên Chrome và Safari. Quân đã ăn rộng 24 px trên điện thoại và lên đến 42 px trên desktop tùy kích thước bàn. Khi kiểm tra tay, đi một nước rồi so thanh tua trên Safari và Chrome, sau đó ăn quân để xem cỡ biểu tượng và số đếm.

Đạt build, typecheck, lint, format và 6 ca Playwright trên Chrome, WebKit desktop và iPhone mô phỏng. Đã đối chiếu ảnh riêng của thanh tua trên ba môi trường. Ảnh bàn cờ trên [Chrome](docs/evidence/game-ui-chromium.png) và [iPhone mô phỏng](docs/evidence/game-ui-mobile.png).

### Bảng kết quả thắng và thua

Bảng kết quả dùng cúp vàng cho bên thắng và vua bạc nghiêng cho bên thua. Ba ô thống kê hiển thị thời lượng thực từ khi tạo ván, số nước đã hoàn tất của cả hai bên và Elo mới kèm mức thay đổi. Ván không xếp hạng hiện dấu gạch ở ô Elo. Bản lưu cũ thiếu mốc giờ bắt đầu hiện dấu gạch ở ô thời gian. Ván hết giờ chốt thời lượng theo hạn của đồng hồ, kể cả khi xử lý trễ. Nút Phân tích ván đấu mở phần xem lại từ bảng kết quả.

Đạt build, typecheck, lint, format, 85 ca Vitest (1 ca arena tùy chọn được bỏ qua) và 6 ca Playwright trên Chrome desktop và iPhone mô phỏng. Đã kiểm tra ván xếp hạng ở hai góc nhìn, ván chung máy có phân tích và ván hủy khi quá hạn khai cuộc. Ảnh [thắng desktop](docs/evidence/match-result-victory-desktop.png), [thua desktop](docs/evidence/match-result-defeat-desktop.png), [thắng trên iPhone mô phỏng](docs/evidence/match-result-victory-mobile.png) và [thua trên iPhone mô phỏng](docs/evidence/match-result-defeat-mobile.png).

### Hủy premove bằng chuột trái

Nhấp chuột trái, chuột phải hoặc chạm vào một ô trên bàn để hủy nước đi trước đang xếp. Thử bằng cách kéo b8–c6 khi chưa tới lượt, hủy rồi cho Trắng đi b1–c3. Kiểm tra b8 vẫn còn quân và lịch sử chỉ có nước của Trắng. Nút **Bỏ nước đi trước** vẫn hoạt động.

Đạt build, typecheck, lint, định dạng các file sửa, 6 ca Vitest liên quan và 6 ca Playwright trên Chrome, WebKit desktop và iPhone mô phỏng. Ảnh sau khi hủy trên [desktop](docs/evidence/premove-cancelled-chromium.png) và [iPhone mô phỏng](docs/evidence/premove-cancelled-mobile.png).

### Nhiều ván đang chơi ở sảnh

Sảnh hiển thị các ván giao hữu, xếp hạng, đấu máy và chơi chung máy dưới thẻ hồ sơ. Mỗi ván có thế cờ hiện tại và nút **Quay lại ván**. Khi có nhiều ván, vuốt ngang trên điện thoại, kéo bàn xem trước bằng chuột hoặc dùng mũi tên để chuyển thẻ. Đồng hồ vẫn chạy khi chuyển ván và bot offline có thể trả lời trong tab đang mở. Ván xếp hạng vẫn có khóa một ván cho mỗi tài khoản.

IndexedDB lưu riêng từng ván offline theo ID và vẫn đọc được bản lưu cũ. D1 dùng migration `0009_active_games.sql` để tra phòng và giữ tối đa 20 suất online mỗi người theo môi trường. Durable Object giữ state của từng ván và cung cấp thế cờ đã lọc cho sảnh. Giao diện đếm cả ván online và ván offline khi có kết nối. Ván offline gắn với trình duyệt; giới hạn giữa các thiết bị chỉ áp dụng cho ván online.

Kiểm tra tay bằng cách bắt đầu một ván chơi chung và một ván đấu máy, đi nước đầu hai bên rồi về sảnh. Kéo qua các thẻ, mở lại từng ván và tải lại trang để kiểm tra đúng thế cờ. Với giao hữu, vào hai phòng khác nhau rồi về sảnh để kiểm tra cả hai phòng có mặt. Ảnh [desktop](docs/evidence/active-games-desktop.png) và [iPhone mô phỏng](docs/evidence/active-games-mobile.png).

Đạt build, typecheck, lint, format, 85 ca Vitest (1 ca arena tùy chọn được bỏ qua) và 27 ca Playwright trên Chrome, WebKit desktop và iPhone mô phỏng. Đã kiểm tra 20 ván offline, ván hết giờ giải phóng suất và hai phòng tranh suất online thứ 20. Chưa thử trên điện thoại thật hoặc triển khai production. Bước phát hành kế tiếp là áp dụng migration D1 trước khi cập nhật Worker.

### Ghép xếp hạng bị kẹt khi D1 thiếu migration 0009

D1 của `maskchess.online` báo còn chờ `0009_active_games.sql`. Tái hiện trên D1 local riêng chỉ có schema đến 0008. Đăng nhập tài khoản thử, chọn Xếp hạng → Ghép trận nhanh, đợi bot rồi bấm Hủy ghép trận. Hộp chờ hiện “Ván đã bắt đầu” vì phòng đã giữ khóa xếp hạng và đang thử lại bước ghi vào bảng `active_games` còn thiếu. Sau khi áp dụng riêng 0009 trên cùng D1 local, Chrome mở lại được ván đó và iPhone mô phỏng ghép được ván mới. [Sổ tay phát hành](docs/release-runbook.md#staging-cloudflare) ghi cách đối chiếu migration production và kiểm tra ghép trận sau khi phát hành.

Đạt build và 6 ca Playwright trên Chrome desktop và iPhone mô phỏng cho ghép người, hủy rồi tìm lại, và ghép xếp hạng với bot có cập nhật Elo. Đã áp dụng migration 0009 trên D1 production sau khi được duyệt. Wrangler xác nhận hết migration đang chờ, truy vấn D1 thấy bảng `active_games` và chỉ mục `active_games_room`, và `https://maskchess.online/api/health` trả HTTP 200. Chưa xác nhận một lượt ghép bằng tài khoản thật trên production.

### 22/12/2026 · Giảm tương phản và thu nhỏ quân đã ăn

Rail quân đã ăn trên desktop trong `liveCSS` của Stitch.tsx giảm từ 52 px xuống 40 px, cỡ quân từ tối đa 42 px xuống tối đa 30 px, khoảng cách và chữ số đếm nhỏ lại. Ảnh quân dùng `opacity: .66` để dịu tương phản trên nền tối; chữ số đếm đổi sang `#e2e2e8`. Quân đã ăn trên điện thoại giữ cỡ 24 px nhưng cũng giảm tương phản. Ca Playwright "Hủy nước đi trước và xem quân đã ăn theo từng bên" kiểm tra thêm kích thước quân và độ mờ.

Kiểm tra tay bằng ván online có bắt quân: mở bàn trên desktop, xem rail bên trái bàn. Đạt `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (85 đạt, 1 bỏ qua) và Playwright ca trên Chromium lẫn iPhone 13 mô phỏng. Chưa thử thiết bị thật.

### 22/12/2026 · Bố cục ván đấu trên điện thoại

Hai dải thông tin người chơi và đồng hồ nằm sát mép trên và dưới bàn. Hàng nút hoàn nước, cầu hòa, đầu hàng và tùy chọn nằm ngay dưới bàn. Dải nước đi vuốt ngang ở hàng kế tiếp, giữa các nút tua. Khi đi quân hoặc tua, chỉ dải lịch sử cuộn để đưa nước được chọn vào khung. Các tác vụ và lịch sử dạng bảng trên desktop giữ bố cục hiện tại.

Kiểm tra tay với ván chơi chung hoặc bàn mời. Đi vài nước rồi vuốt dải lịch sử, chạm một nước để xem lại, bấm về đầu hoặc cuối ván và mở menu xoay bàn. Ảnh [iPhone mô phỏng](docs/evidence/mobile-game-layout.png) và [Chrome desktop](docs/evidence/mobile-game-layout-desktop.png).

Đạt build, typecheck, lint, định dạng các file sửa và 85 ca Vitest (1 ca arena tùy chọn được bỏ qua). Các ca Playwright đạt trên Chrome desktop, WebKit desktop, WebKit mô phỏng iPhone và Chrome mô phỏng Pixel 7. Kiểm tra thêm ở chiều rộng 320 px, khi chọn Joker, lúc gửi đề nghị hòa, khi tua và khi hủy nước đi trước. Đã chạy với Node 26, pnpm báo dự án yêu cầu Node 24. Chưa thử điện thoại thật hoặc phát hành giao diện.

### 22/12/2026 · Gỡ menu tùy chọn trong ván

Bỏ menu Tùy chọn và nút tắt âm, xoay bàn khỏi thanh tua của ván chơi và màn xem lại. Bàn online tự hiển thị theo màu ghế. Quyền xem quân úp đã ăn và thiết lập âm thanh đã lưu vẫn được áp dụng. Nút Sao chép link nằm cạnh mã bàn mời. Thông báo sao chép được dọn khi phòng đóng.

Kiểm tra tay bằng cách mở một ván, tua bốn nút, mở màn xem lại và kiểm tra chỉ còn nút tua. Với bàn mời, bấm Sao chép link cạnh mã bàn rồi để đối thủ rời bàn. Tham khảo ảnh đã cập nhật trên [iPhone mô phỏng](docs/evidence/mobile-game-layout.png) và [Chrome desktop](docs/evidence/mobile-game-layout-desktop.png).

Đạt build, typecheck, lint, định dạng các file sửa, 85 ca Vitest (1 ca arena tùy chọn được bỏ qua) và Playwright trên Chrome desktop, WebKit desktop và iPhone mô phỏng. Ca bàn mời trên iPhone và bộ Vitest đạt khi chạy riêng sau lần chạm giới hạn thời gian lúc chạy song song.

### 22/12/2026 · Sắp xếp lại hành động chính ở sảnh

Ghép trận nhanh trở thành nút tím đặc chính; Tạo bàn là nút phụ nền tối có viền. Khối minh họa thu nhỏ và thêm dòng tóm tắt cấu hình cập nhật theo chế độ, thời gian đang chọn (ví dụ `Giao hữu · Chớp 5+0 · ~5 giây tìm trận`; 5 giây là mốc hệ thống ghép bot). Nút đổi ngôn ngữ chuyển từ header cạnh Cách chơi xuống thẻ hồ sơ; chữ phụ ở sảnh và thanh điều hướng được làm sáng hơn. Ảnh [Chrome desktop](docs/evidence/lobby-actions-chromium.png), [WebKit desktop](docs/evidence/lobby-actions-webkit.png) và [iPhone 13 mô phỏng](docs/evidence/lobby-actions-mobile.png).

Kiểm tra tay tại sảnh: đổi chế độ và mốc thời gian để xem dòng tóm tắt đổi theo, chọn ngôn ngữ trong thẻ hồ sơ, rồi thử Ghép trận nhanh và Tạo bàn. Ca Playwright mới kiểm tra màu, chiều cao, viền hai nút, ảnh minh họa, nội dung tóm tắt, vị trí nút ngôn ngữ ngoài header và độ sáng chữ phụ; đạt trên Chrome, WebKit desktop và iPhone mô phỏng. Các ca sảnh liên quan về ngôn ngữ, Cách chơi, mã bàn và ghép nhanh cũng đạt. `pnpm --filter @hidden-chess/web build` và `pnpm test` (85 đạt, 1 bỏ qua) đạt. `pnpm format:check`, `pnpm lint` và `pnpm typecheck` đang báo lỗi ở `apps/web/src/Leaderboard.tsx` do thay đổi song song ngoài phạm vi này; các tệp đã sửa của phần sảnh qua ESLint, Prettier và build. Chưa thử trên thiết bị thật.

### 22/12/2026 · Bảng xếp hạng tương tác, tìm kiếm và bố cục rộng hơn

Bảng xếp hạng dùng gần hết chiều cao khung (trừ mép trên/dưới, tối đa 1560 px ngang) thay vì hộp 68vh. Thanh cuộn dọc dày 16 px trên desktop và 12 px trên điện thoại, rãnh tối có viền và nút kéo sáng, hover tím. Nút **Hạng của bạn** giờ là nút bấm: cuộn mượt tới dòng của mình, tô nền tím và làm nổi viền vàng khoảng 2,4 giây (tôn trọng giảm chuyển động), kể cả khi bộ lọc đang che mất thì tự xoá lọc. Dòng của bạn có nhãn BẠN; người ngoài 500 hạng đầu được ghim ở chân bảng bằng tên, ảnh, hạng và Elo của hồ sơ.

Thêm ô tìm theo tên (không phân biệt hoa thường và dấu tiếng Việt), bộ lọc khoảng Elo, dòng đếm kết quả, nút xoá tìm kiếm và trạng thái không có kết quả kèm nút xoá bộ lọc. API chưa có dữ liệu khu vực hay mùa giải nên chưa dựng bộ lọc đó để tránh hiển thị thông tin giả; chế độ thời gian vẫn lọc theo ba cột Elo.

Kiểm tra tay tại `/leaderboard`: đăng nhập tài khoản thử, bấm **Hạng của bạn** để tới dòng của mình, tìm “nguyen” hoặc “SILENT”, đổi khoảng Elo và xoá lọc, kéo thanh cuộn bên phải. Đạt `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (85 đạt, 1 bỏ qua), 6 ca `tests/e2e/leaderboard.spec.ts` trên Chrome desktop và WebKit iPhone 13 mô phỏng, cùng ca “Ba Elo độc lập trên ván đấu, hồ sơ và bảng xếp hạng” trên Chrome. Ảnh [desktop](docs/evidence/leaderboard-jump-chromium.png) và [iPhone mô phỏng](docs/evidence/leaderboard-jump-mobile.png). Chưa thử thiết bị thật.

### 22/12/2026 · Đồng bộ trạng thái chọn và nhãn ở sảnh

Trạng thái chọn của tab Giao hữu/Xếp hạng và các mốc thời gian đổi sang viền tím kèm nền tím nhạt, bỏ viền xanh lá. Các nút thời gian ghi thống nhất dạng `1+0`, `1+2`, …, có chú thích ngay dưới nhóm: “1 + 2 = 1 phút, cộng 2 giây mỗi nước”. Thẻ đấu máy đổi thành “Luyện tập với bot” (bản tiếng Anh “Practice against a bot”). Dòng thông tin hồ sơ tách hai dòng chủ đích: thể loại · Elo và số ván đã chơi, không còn để “ván” rơi riêng dòng.

Kiểm tra tay tại sảnh: đổi tab và mốc thời gian để xem viền/nền tím, bấm Đấu với máy để xem nhãn mới, đăng nhập tài khoản thử để xem hai dòng hồ sơ. Ca Playwright “Sảnh ưu tiên Ghép trận nhanh…” kiểm tra thêm màu viền/nền mục đang chọn và nhãn thời gian; đạt trên Chrome, WebKit desktop và iPhone 13 mô phỏng, kèm các ca sảnh về ngôn ngữ, Cách chơi và chuyển màn. Đạt `pnpm --filter @hidden-chess/web build`, `pnpm test` (85 đạt, 1 bỏ qua), ESLint và Prettier trên các tệp đã sửa. Ảnh bằng chứng cập nhật tại `docs/evidence/lobby-actions-{chromium,webkit,mobile}.png`.

### 22/12/2026 · Gọn lại thẻ chơi ở sảnh

Bỏ minh họa bên phải thẻ chính để nút và cấu hình dùng trọn chiều ngang; dòng tóm tắt cấu hình chuyển xuống ngay dưới nút Ghép trận nhanh. Chú thích thời gian đổi thành `1+2 = 1 phút, cộng 2 giây mỗi nước` khớp nhãn nút, có khoảng 8 px trên dưới. Tab chế độ đang chọn chỉ còn nền tím không viền, còn mốc thời gian đang chọn giữ viền tím kèm nền tím nhạt để phân cấp hai lớp. Họa tiết bàn cờ góc trên phải mờ dần bằng mặt nạ gradient thay vì bị cắt ngang. Trên desktop thu gọn nhẹ khoảng cách và chiều cao nút thời gian để sảnh vẫn vừa khung 900 px không cuộn dọc.

Kiểm tra tay: đổi tab/mốc thời gian, đọc dòng tóm tắt ngay dưới Ghép trận nhanh, xem chú thích thời gian và góc bàn cờ mờ dần. Ca Playwright sảnh đạt trên Chrome, WebKit desktop và iPhone 13 mô phỏng (có lần chạy chung bị ngắt kết nối server do tiến trình Playwright khác dùng cổng 8788, chạy riêng đạt); các ca sảnh, `pnpm test` (85 đạt, 1 bỏ qua), build, ESLint và Prettier các tệp sửa đều đạt. Ảnh bằng chứng đã cập nhật.

### 22/12/2026 · Bỏ họa tiết góc và làm phẳng dòng tóm tắt

Bỏ hẳn họa tiết bàn cờ ở góc thẻ chính để không còn chồng lên tab Xếp hạng. Dòng tóm tắt cấu hình bỏ viền, nền và bo góc; đổi thành chữ xám nhỏ 12 px ngay dưới Ghép trận nhanh, không còn giống nút bị vô hiệu. Xác nhận Elo trong thẻ hồ sơ đổi theo mốc thời gian đang chọn: 1+0/1+2/2+1 hiện Siêu chớp, 3+0/3+2/5+0 hiện Chớp, 10+0/10+15/30+0 hiện Nhanh (ca “Ba Elo độc lập trên ván đấu, hồ sơ và bảng xếp hạng” kiểm tra trực tiếp); thêm `aria-live="polite"` cho cụm thông tin hồ sơ.

Kiểm tra tay: chọn lần lượt 1+2, 5+0, 10+15 khi đăng nhập để thấy nhãn Elo đổi giữa Siêu chớp/Chớp/Nhanh; xem dòng tóm tắt chữ xám không viền dưới Ghép trận nhanh và góc thẻ không còn họa tiết. Ca Playwright sảnh kiểm tra thêm dòng tóm tắt không nền/viền; các ca sảnh đạt trên Chrome, WebKit desktop, iPhone 13 mô phỏng; build, ESLint, Prettier và `pnpm test` (85 đạt, 1 bỏ qua) đạt. Ảnh bằng chứng cập nhật tại `docs/evidence/lobby-actions-{chromium,webkit,mobile}.png`.

### 22/12/2026 · Tinh chỉnh màn Bộ sưu tập

Thẻ Joker đang dùng đổi sang pill xanh lá đặc chữ tối để nổi bật hơn. Bỏ thanh tiến độ phần trăm ở góc phải đầu trang (trùng với badge `1/6 đã mở`); ngay dưới tiêu đề thêm dòng **Chơi thêm ván xếp hạng để mở khóa bộ quân mới.** để nói rõ chỉ ván xếp hạng được tính. Bảng xem trước bỏ dòng **Đang dùng** trùng với badge trên thẻ và ẩn dòng **Đã mở khóa** với bộ đã mở. Nút **Đặt lại mặc định** chỉ hiện khi bộ đang dùng không phải Joker (và đang xem chính bộ đó), gọi `PATCH /api/me` để trang bị lại Joker `A`; không còn trạng thái mờ vô hiệu. Thanh tiến độ trên thẻ khóa vẫn hiện phần trăm cạnh số ván, thuộc tính `role="progressbar"`, `aria-valuenow` và `title` dạng `4 / 5 ván (80%)`; bảng xem trước hiện `4 / 5 ván · 80%`. Bố cục rộng dùng khung tối đa 1400 px, cột thư viện co giãn và cột xem trước 336 px nên hai bên cân đối ở 1600–1920 px.

Kiểm tra tay: mở Bộ sưu tập với tài khoản có 4 ván xếp hạng, xem dòng hướng dẫn ván xếp hạng, badge đã mở và % của Shadow/Mystery; chọn Joker để thấy không còn lặp Đang dùng/Đã mở khóa và không có nút đặt lại; trang bị Shadow rồi chọn lại Shadow để bấm Đặt lại mặc định và thấy Joker được trang bị lại; thử ở chiều rộng 1280, 1440 và 1920 px cùng bản tiếng Anh. Ảnh [desktop rộng](docs/evidence/collection-polish-desktop.png), [desktop đang dùng Shadow](docs/evidence/collection-polish-equipped-desktop.png) và [iPhone mô phỏng](docs/evidence/collection-polish-mobile.png).

Đạt `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (85 đạt, 1 ca arena tùy chọn được bỏ qua), ca Playwright “Bộ sưu tập hiện % tiến độ, nhãn Đang dùng rõ và cân bố cục rộng” cùng ca ngôn ngữ sảnh và ca “Đặt lại mặc định trả bộ quân về Joker” / R06 trên Chrome, WebKit desktop và iPhone mô phỏng. Chưa thử điện thoại thật.

### 22/12/2026 · Bảng xếp hạng cuộn theo trang, có cột thống kê và ghim hàng của bạn

Thay bố cục cuộn lồng trong thẻ bằng cuộn cả trang: bảng rộng tối đa khoảng 980 px, tiêu đề cột dính trên đầu khi cuộn, thanh cuộn trang dày 16 px trên desktop và 12 px trên điện thoại. Thêm cột **Số ván** và **Tỉ lệ thắng**, hiệu ứng hover từng hàng; tăng dòng mô tả dưới tiêu đề lên 14 px (13 px trên điện thoại) và tiêu đề cột lên 13 px. Hàng của bạn luôn được ghim ở đáy bảng (trên thanh điều hướng ở điện thoại, kể cả khi bộ lọc che mất), nút **Hạng của bạn** vẫn nhảy tới dòng của mình và làm nổi dòng đó; người ngoài top 500 vẫn ghim bằng tên, ảnh, hạng và Elo. Trên điện thoại ẩn hai cột phụ để tên không bị gãy dòng.

Nút **Hạng của bạn** đổi sang icon crosshair. Ô chọn Elo bỏ nhãn hiển thị “Khoảng Elo” (vẫn giữ nhãn cho trình đọc màn hình) và số kỳ thủ chuyển lên ngay dưới tiêu đề. Ba nút thời gian dùng lại bộ icon tên lửa/tia chớp/đồng hồ của trang chủ qua `apps/web/src/ratingIcons.ts`. API chưa có dữ liệu khu vực, mùa giải hay thay đổi hạng nên chưa thêm bộ lọc/cột đó.

Kiểm tra tay tại `/leaderboard`: đăng nhập tài khoản thử, xem hàng **BẠN** ghim ở đáy, bấm **Hạng của bạn** để cuộn tới dòng mình, cuộn trang xem tiêu đề cột dính, rê chuột qua hàng, tìm “nguyen”/“SILENT” và đổi khoảng Elo. Đạt `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (85 đạt, 1 bỏ qua), 6 ca `tests/e2e/leaderboard.spec.ts` trên Chrome desktop và 6 ca trên WebKit iPhone 13 mô phỏng (kiểm tra thêm hover, tiêu đề cột dính, cuộn trang, độ rộng bảng và hàng ghim), cùng ca “Ba Elo độc lập trên ván đấu, hồ sơ và bảng xếp hạng” trên Chrome. Ảnh [desktop đầu bảng](docs/evidence/leaderboard-top-chromium.png), [desktop nhảy tới hạng](docs/evidence/leaderboard-jump-chromium.png), [iPhone đầu bảng](docs/evidence/leaderboard-top-mobile.png) và [iPhone nhảy tới hạng](docs/evidence/leaderboard-jump-mobile.png). Chưa thử thiết bị thật.

### 22/12/2026 · Dữ liệu mô phỏng trên bảng xếp hạng

Migration `0010_virtual_leaderboard_ratings.sql` cập nhật Elo của 200 hồ sơ bot theo từng nhóm thời gian. Elo tập trung hơn quanh nhóm trung bình và có khoảng cách khác nhau giữa các hạng. Ghép trận và bảng xếp hạng đọc chung các mức Elo này. API bảng xếp hạng tạo số ván và số trận thắng mô phỏng ổn định theo bot và nhóm thời gian. Dữ liệu mô phỏng không tạo lịch sử ván, rating event hoặc sửa thống kê người chơi thật. Giao diện ghi rõ các hàng có nhãn Bot dùng thống kê mô phỏng.

Mở bảng xếp hạng rồi đổi qua Siêu chớp, Chớp và Nhanh để đối chiếu Elo, số ván và tỉ lệ thắng. Kiểm tra tiếp bằng ghép xếp hạng với bot, so Elo trên bàn với cột Elo của cùng hồ sơ. Ảnh [Chrome desktop](docs/evidence/leaderboard-simulated-chromium.png) và [iPhone mô phỏng](docs/evidence/leaderboard-simulated-mobile.png). Chưa áp dụng migration hoặc phát hành Worker lên production.

Đạt build, lint, typecheck, định dạng các file sửa, 86 ca Vitest (1 ca arena tùy chọn được bỏ qua) và 11 ca Playwright tập trung trên Chrome, WebKit desktop và iPhone mô phỏng. Hai lượt khởi động Playwright trên cổng 8788 gặp lỗi kết nối hoặc trùng cổng. Các lượt kiểm tra trên cổng local riêng đạt.

### 22/12/2026 · Hoàn thiện màn Hồ sơ

Thẻ tên thêm tổng số ván và tỉ lệ thắng (cùng cách tính với bảng xếp hạng), xếp hai cột trên desktop và xuống dòng trên điện thoại. Lịch sử ván hiển thị rõ **Thắng**, **Thua**, **Hòa** bằng chữ kèm màu tương ứng; ván không đổi Elo bỏ dòng gạch, còn ván có Elo hiện mức thay đổi màu xám. Cột thông tin ván được nới rộng để “Giao hữu · Ghép nhanh” không gãy dòng, thời gian ghi thống nhất dạng `3+0` thay vì `3 phút`. Ô vuông màu quân có tooltip “Trắng”/“Đen”.

Biểu đồ Elo đổi trục ngang sang thứ tự ván nên nhiều ván cùng thời điểm không còn tạo đoạn thẳng đứng ở đầu đường. Mỗi ván có chấm tròn kèm tooltip chế độ, thời gian, Elo trước → sau và mức thay đổi; mốc trục dọc làm tròn theo bậc 20 (ví dụ 1180 / 1200 / 1220). Hai nút **30 ngày** và **Tất cả** nằm chung một khung chọn; màu tím của Chớp giữ nguyên theo ghi nhận là điểm nhỏ.

Kiểm tra tay: đăng nhập tài khoản thử, mở Hồ sơ xem thống kê thẻ tên, cuộn lịch sử ván có ván giao hữu và xếp hạng, rê chuột các chấm biểu đồ để đọc tooltip, đổi 30 ngày/Tất cả và rê chuột ô màu quân. Ảnh [Chrome desktop](docs/evidence/profile-details-chromium.png) và [iPhone 13 mô phỏng](docs/evidence/profile-details-mobile.png).

Đạt `pnpm typecheck`, `pnpm lint`, `pnpm build` và các ca Playwright `N02–N03`, `Ghép nhanh xếp hạng với bot cập nhật D1`, `Ba Elo độc lập trên ván đấu, hồ sơ và bảng xếp hạng`, `Biểu đồ Elo vẽ theo thứ tự ván, có chấm tooltip và mốc tròn`, `Hồ sơ có thống kê, kết quả màu rõ và điều khiển biểu đồ chung khung` trên Chrome desktop và iPhone 13 mô phỏng. `pnpm test` có 85 ca đạt, 1 ca arena bỏ qua và 1 ca thất bại sẵn có ở `apps/api/src/leaderboard.test.ts` (“chỉ hồ sơ ảo có thống kê mô phỏng ổn định theo từng chế độ”) do phần sửa bảng xếp hạng song song ngoài phạm vi hồ sơ. Chưa thử trên điện thoại thật.

### 22/12/2026 · Bỏ nhãn Bot cạnh tên trên bảng xếp hạng

Bỏ nhãn trên từng hàng. Dòng giới thiệu ghi tổng số hồ sơ dùng thống kê mô phỏng. Mở bảng và đổi thể loại để kiểm tra dữ liệu vẫn hiển thị. Đã cập nhật ảnh [Chrome desktop](docs/evidence/leaderboard-simulated-chromium.png) và [iPhone mô phỏng](docs/evidence/leaderboard-simulated-mobile.png). Build, typecheck, lint và 3 ca Playwright trên Chrome, WebKit desktop và iPhone mô phỏng đều đạt.

### 22/12/2026 · Tối ưu bảng xếp hạng trên mobile

Đầu trang còn một dòng mô tả kèm số kỳ thủ; chú thích về 200 hồ sơ mô phỏng được đưa vào nút icon ⓘ mở bằng chạm hoặc bấm. Bỏ nút **Hạng của bạn**; hàng ghim ở đáy bảng giờ bấm được (và nhận Enter/Space) để cuộn tới vị trí của mình, tự bỏ lọc nếu đang lọc. Ô tìm kiếm và nút **Lọc Elo** nằm chung một hàng; nút mở danh sách khoảng Elo và đổi màu tím khi đang lọc. Tiêu đề cột đầu đổi thành `#`. Trên điện thoại bỏ khung thẻ ngoài, lề ngang 12 px, thu gọn khoảng cách và thêm padding đáy cho danh sách để hàng ghim không che dòng cuối; màn 390×844 hiển thị 11 kỳ thủ đầy đủ.

Kiểm tra tay tại `/leaderboard`: mở bảng ở chiều rộng 390×844, xem dòng mô tả và bấm ⓘ, chạm hàng **BẠN** ghim ở đáy để cuộn tới dòng của mình, mở **Lọc Elo** chọn một khoảng rồi xem nút đổi màu, cuộn xuống cuối để bảng không bị hàng ghim che. Ảnh [iPhone mô phỏng](docs/evidence/leaderboard-mobile-compact-mobile.png) và [Chrome desktop](docs/evidence/leaderboard-top-chromium.png).

Đạt `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm --filter @hidden-chess/web build`, 7 ca `tests/e2e/leaderboard.spec.ts` trên Chrome desktop, WebKit desktop và iPhone 13 mô phỏng (21 lượt đạt) cùng ca “Ba Elo độc lập trên ván đấu, hồ sơ và bảng xếp hạng” trên Chrome và iPhone mô phỏng. Trong lúc chạy xác nhận có sẵn máy chủ cũ giữ cổng 8788 nên Playwright dùng cổng local 8790. Chưa thử trên điện thoại thật.

### 22/12/2026 · Tinh chỉnh giao diện Bộ sưu tập trên điện thoại

Thẻ bộ quân trên điện thoại cao theo nội dung, bỏ chiều cao tối thiểu cố định và cách hình với tên 12 px. Mọi thẻ dùng viền 2 px; thẻ đang dùng chỉ đổi màu viền sang tím, cùng nền với các thẻ khác và không còn pill xanh lá. Phần trăm tiến độ trên thẻ và trong bảng xem trước được thay bằng số ván còn lại, ví dụ **Còn 1 ván** cho Shadow khi hồ sơ có 4/5 ván xếp hạng; thuộc tính `title` của thanh tiến độ cũng bỏ ký hiệu phần trăm. Chạm vào thẻ, kể cả thẻ khóa, mở bottom sheet hiện có với tên, mô tả, bàn cờ xem trước, ghi chú **Chỉ thay đổi hình dáng quân úp** và nút **Dùng bộ này** (vô hiệu nếu chưa mở khóa; bộ đã trang bị giữ nguyên hành vi cũ). Danh sách thẻ có padding đáy trên màn hình nhỏ để hàng cuối không bị thanh điều hướng che.

Kiểm tra tay: mở Bộ sưu tập trên iPhone mô phỏng, xem thẻ Joker viền tím và các thẻ khác viền 2 px, cuộn xuống hàng cuối, chạm thẻ Shadow đang khóa để mở bottom sheet và thấy nút **Dùng bộ này** bị vô hiệu. Ảnh [danh sách trên iPhone mô phỏng](docs/evidence/collection-mobile-list.png) và [bottom sheet Shadow](docs/evidence/collection-mobile-sheet.png).

Đạt `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (86 đạt, 1 ca arena tùy chọn được bỏ qua) và 6 ca Playwright tập trung của Bộ sưu tập/đổi ngôn ngữ trên Chrome, WebKit desktop và iPhone 13 mô phỏng. Chưa thử trên điện thoại thật.

### 22/12/2026 · Bố cục ván đấu mobile 375×667

Trong `Stitch.tsx`, `GamePanel.tsx`, `Online.tsx` và `result.css`, nút **Đối thủ mới** chiếm hàng tím riêng. **Tái đấu** và **Xem lại** chia hàng bên dưới, nền tối và cách 8 px. Kết quả hiển thị tiêu đề thắng, thua hoặc hòa, kèm tỉ số, lý do và chênh lệch Elo của ván xếp hạng. Tọa độ 10 px lấy màu ô cờ còn lại và nằm ngoài hình quân. Quân đã ăn dùng icon 16 px và số đếm 10 px, xếp chồng ngang nếu thiếu chỗ để tên vẫn có thể xuống dòng tự nhiên. `MoveHistory.tsx` giữ nước được chọn ra khỏi hai vùng mờ khi cuộn ngang hoặc đổi kích thước. Dùng lại các thao tác của ván và bảng màu hiện có.

Kiểm tra tay ở 375×667 bằng một ván giao hữu có bắt quân hoặc ván chung máy. Đi vài nước, vuốt dải lịch sử, tua về đầu và cuối. Với ván ghép xếp hạng đã xong, kiểm tra kết quả và đóng bảng nổi để xem cụm nút dưới bàn. [Đang chơi](docs/evidence/match-mobile-375x667.png), [kết quả xếp hạng](docs/evidence/match-result-mobile-375x667.png), [các nút sau khi đóng bảng](docs/evidence/match-actions-mobile-375x667.png).

Đạt build, lint, typecheck, 87 ca Vitest (1 ca arena tùy chọn được bỏ qua), định dạng các file sửa và các lượt Playwright riêng trên Chrome, WebKit desktop và iPhone mô phỏng. Đã kiểm tra tên dài, không cuộn dọc ở 375×667 và vùng bấm 44 px. `pnpm format:check` toàn repo vẫn báo hai file ngoài phạm vi là `profile-stats.test.ts` và `ProfileHistory.tsx`. Chưa thử trên điện thoại thật hoặc phát hành.

### 22/12/2026 · Bàn cờ là trung tâm ở cả mobile lẫn desktop

`StitchGame` dùng một khung chung với CSS ở `apps/web/src/game.css`. Mobile đặt header 48 px, hai hàng người chơi, bàn co theo chiều cao, dải lịch sử ngang và thanh thao tác 56 px. Desktop đưa đồng hồ, hai tab Nước đi và Chat cùng thao tác vào cột tối 360 px cao bằng bàn. Nút về sảnh và thông tin ván nằm trên header; thanh chân phòng trùng thông tin đã được gỡ. Gợi ý quân úp nằm dưới tên người chơi, nút tặng giờ ghi +15s và xác nhận gửi hòa hoặc đầu hàng ở ngay thanh thao tác. `ResultCard` thay thanh thao tác khi ván kết thúc, giữ cúp thắng, vua bạc và hiệu ứng vào trong khối kết quả, cách bàn cờ.

Kiểm tra tay bằng hai phiên giao hữu. Bắt quân để xem hàng quân đã ăn, mở Chat từ icon hoặc tab, gửi tin để kiểm tra chấm báo, tua lịch sử, rồi thử hủy xác nhận cầu hòa trước khi đầu hàng và mở Xem lại. Ảnh [375×667](docs/evidence/game-screen-375x667.png), [390×844](docs/evidence/game-screen-390x844.png), [1440×900](docs/evidence/game-screen-1440x900.png) và [màn kết quả](docs/evidence/game-screen-result-375x667.png).

Đạt build, lint, typecheck, 87 ca Vitest (1 ca arena tùy chọn bỏ qua) và 18 ca Playwright tập trung trên Chrome desktop và WebKit cảm ứng. Đã so kích thước PNG với ba viewport yêu cầu. Ca G14–G15 dùng bàn cờ khởi tạo tùy chỉnh vẫn lỗi khi chế độ xem lại dựng từ bàn chuẩn; phần luật và dữ liệu phát lại nằm ngoài thay đổi giao diện này. Chưa thử trên điện thoại thật hoặc phát hành.

### 22/12/2026 · Khôi phục cửa sổ kết quả và dải quân đã ăn

Cửa sổ kết quả tự bật khi ván kết thúc. Cúp thắng, vua bạc, hiệu ứng và ba nút thao tác nằm trong cửa sổ. Sau khi đóng bằng nút × hoặc Escape, các nút vẫn ở khối kết quả dưới lịch sử. Mở Xem lại rồi quay về ván không bật lại cửa sổ đã đóng. Hai dải quân đã ăn trên desktop nằm dọc mép trái bàn như trước, còn mobile dùng dòng phụ cạnh thông tin người chơi. Dải quân tiếp tục lấy đúng dữ liệu được phép xem theo bên và mốc tua.

Tái hiện bằng hai phiên giao hữu. Bắt quân để xem dải bên trái trên desktop, tua một nước để kiểm tra dải quân cập nhật, sau đó đầu hàng ở một phiên. Cửa sổ tự bật ở cả hai phiên và vẫn có thể xem lại ván sau khi đóng. [Dải quân trên desktop](docs/evidence/game-screen-1440x900.png) và [cửa sổ kết quả mobile](docs/evidence/game-screen-result-375x667.png).

Đạt build, lint, typecheck, định dạng các file sửa và 11 ca Playwright trên Chrome desktop và iPhone mô phỏng. Đã kiểm tra tự mở và đóng cửa sổ ở 375×667, 390×844 và 1440×900. Chưa phát hành.

### 22/12/2026 · Căn giữa quân cờ trên bàn

Bỏ các quy tắc dịch và co quân ở hàng có tọa độ ngang/dọc trong `apps/web/src/game.css`. Quân cờ giờ căn giữa trong mọi ô, kể cả hàng 1, hàng 8, cột a và cột h; nhãn tọa độ vẫn giữ ở góc ô.

Đạt `pnpm test` (87 ca đạt, 1 ca arena tùy chọn bỏ qua) và `pnpm build`. Kiểm tra tay bằng cách mở một ván và xem các quân ở bốn cạnh bàn.

### 22/12/2026 · Đồng bộ tỷ lệ quân ở Bộ sưu tập

Trong `apps/web/src/stitch/templates/collection.html`, quân ở thẻ bộ quân, cặp quân lớn và bàn xem trước 4×4 dùng chung lớp `.hc-piece` rộng/cao 88% ô, `object-fit: contain`, căn giữa như bàn cờ chính thay cho kích thước cố định (`w-8`, `w-16`, `w-20`). Bỏ padding thừa trong các ô xem trước để tỷ lệ quân đồng đều ở mọi kích thước màn hình; `Stitch.tsx` đổi lớp mặc định của ảnh quân sang `hc-piece`.

Đạt `pnpm test` (87 ca đạt, 1 ca arena tùy chọn bỏ qua), `pnpm build` và `pnpm typecheck`. Kiểm tra tay bằng cách mở Bộ sưu tập trên desktop và mobile, xem thẻ Joker/Shadow, cặp quân lớn và bàn 4×4.

### 22/12/2026 · Chiếu tướng không làm bàn cờ co giật trên điện thoại

Chuyển thông báo trạng thái ván (“Đang bị chiếu”, “Trắng/Đen chọn phong cấp”) từ hàng thông báo dưới thanh thao tác vào dòng phụ `.player-detail` cố định 22 px của bên đang tới lượt trong `apps/web/src/GamePanel.tsx`, thêm kiểu `.player-status` trong `apps/web/src/game.css` và bỏ `GameStatus` khỏi `App.tsx`/`Online.tsx`. Bàn cờ không còn đổi chiều cao hay dịch chỗ khi trạng thái xuất hiện. Thêm ca hồi quy `tests/e2e/local.spec.ts` ở 375×667: đi nước chiếu tướng, kiểm tra chữ “Đang bị chiếu” hiển thị và bounding box bàn cờ cùng hai dòng người chơi giữ nguyên.

Đạt `pnpm format:check` (các file sửa), `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test` (90 đạt, 1 ca arena tùy chọn bỏ qua) và 2 ca Playwright tập trung `reload khi chờ phong cấp` + `Chiếu tướng không làm bàn cờ co hoặc giật` trên Chrome desktop, WebKit desktop và iPhone 13 mô phỏng. Chưa thử trên điện thoại thật.

### 22/12/2026 · Chat mobile toàn màn hình và đếm ngược nước đầu trong hàng quân đã ăn

Trong `apps/web/src/Online.tsx`, chat mobile mở thành lớp phủ toàn màn hình (`position: fixed`, cao theo `visualViewport` qua `--chat-keyboard`) nên bàn cờ không co; header gồm nút đóng dạng biểu tượng, tiêu đề “Chat” và đồng hồ hai bên. Bỏ nút “Đóng chat”/“Ẩn tin nhắn”/“Hiện tin nhắn” dạng chữ, bỏ trạng thái ẩn tin; danh sách tin cuộn flex, emoji và ô nhập bám đáy bàn phím. Banner “Đến lượt bạn” đóng chat khi bấm; chat tự đóng khi ván có kết quả; chấm báo tin mới vẫn hoạt động. Lỗi gửi tin (như “Bạn gửi tin quá nhanh.” / “You are sending messages too fast.”) hiển thị ngay trong khung chat khi chat mở, không lặp lại thông báo bên ngoài; khi đóng chat lỗi vẫn hiện ở khung thông tin ván. Chat desktop vẫn nằm trong cột bên. CSS tương ứng ở `apps/web/src/game.css`.

Trong `apps/web/src/GamePanel.tsx`, đồng hồ chỉ còn hiển thị thời gian; đếm ngược nước đầu chuyển vào `.player-detail` của bên đang đến lượt, render một dòng `Nước đầu: 8s` / `First move: 8s`, căn phải, `white-space: nowrap`, số tabular. `.player-detail` giữ chiều cao cố định 22 px mobile và 32 px desktop, `.captured-pieces` cắt phần tràn để không đè lên đếm ngược/ghi chú. Thêm kiểm tra trong `tests/e2e/game-layout.spec.ts` (một dòng, sát phải 12 px, nằm trong hàng cố định, đổi bên khi đi nước, bàn và thẻ người chơi không đổi vị trí/kích thước) và cập nhật `tests/e2e/online.spec.ts` (regex mới, kiểm đồng hồ chỉ có giờ, chat overlay, banner, bàn phím, tự đóng khi kết thúc).

Đạt `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` (90 đạt, 1 ca arena tùy chọn bỏ qua), Prettier trên các file đã sửa, và các ca Playwright tập trung: 3 ca `Màn ván đấu vừa viewport` (Chromium desktop, iPhone 13 mô phỏng), `N02–N11` trên Chromium/WebKit/mobile, `Hủy ván khi Đen chưa đi nước đầu sau 10 giây` trên Chromium/WebKit/mobile. Lưu ảnh minh họa [đếm ngược desktop](docs/evidence/opening-countdown-desktop.png), [đếm ngược iPhone mô phỏng](docs/evidence/opening-countdown-mobile.png), [chat desktop](docs/evidence/match-chat-desktop.png), [chat iPhone mô phỏng](docs/evidence/match-chat-mobile.png).

Lưu ý kiểm tra: `pnpm format:check` toàn repo còn báo 2 file không thuộc thay đổi này (`apps/api/src/profile-stats.test.ts`, `apps/web/src/ProfileHistory.tsx`). Chạy toàn bộ Playwright (bỏ ca tọa độ bàn 375×667) có 188 đạt, 16 ca thất bại ngoài phạm vi chat/đếm ngược (IndexedDB, nhập thành, premove, Elo, thiết lập thời gian); ca `Điện thoại đặt đồng hồ…` lỗi sẵn do `clearOfPiece` của nhãn hàng/cột với quân rộng 88% trên ô 47 px. Cách kiểm tra tay: mở hai phiên, ghép nhanh 5+0, xem đếm ngược ở hàng quân đã ăn của Trắng rồi đi `b1–c3` để chuyển sang Đen; mở Chat trên mobile/desktop, thu bàn phím ảo, bấm banner “Đến lượt bạn”, thử gửi emoji/tin nhắn và kết thúc ván để chat tự đóng. Chưa thử trên điện thoại thật.

### 22/12/2026 · Bỏ nhãn “Đấu máy/Play a bot” khỏi ván online với tài khoản ảo

Trong `apps/web/src/stitch/Stitch.tsx`, thẻ ván đang chơi chỉ hiện “Đấu máy/Play a bot” khi `preview.mode === "bot"` và không có đối thủ (ván đấu máy cục bộ người dùng tự chọn). Ván online gặp tài khoản ảo (`preview.mode === "bot"` nhưng có `opponent`) hiển thị như ván giao hữu bình thường: “Giao hữu · <tên đối thủ>” / “Casual · <opponent>”, không còn nhãn bot. Thêm kiểm tra trong `tests/e2e/online.spec.ts` cho ghép nhanh gặp tài khoản ảo: quay lại sảnh thấy thẻ “Giao hữu · …” và không có chữ “Đấu máy”; ca `Sảnh giữ riêng ván chơi chung và đấu máy` vẫn xác nhận ván đấu máy cục bộ giữ nhãn “Đấu máy”.

Đạt `pnpm prettier --check` các file sửa, `pnpm typecheck`, `pnpm lint`, `pnpm test` (90 đạt, 1 ca arena bỏ qua), `pnpm build` và Playwright `Ghép nhanh chờ 5 giây, ghép bot và bot đáp nước` + `Sảnh giữ riêng ván chơi chung và đấu máy` trên Chromium, WebKit và mobile (6/6 đạt).

### 22/12/2026 · Nước đi online mượt qua lúc máy chủ xác nhận

`apps/web/src/Board.tsx` lấy vị trí và thời gian di chuyển còn lại của quân ngay trước khi kết thúc hoạt ảnh xem trước. Khi máy chủ xác nhận giữa chừng, quân tiếp tục từ vị trí đó rồi mới lật nếu đang úp. `tests/e2e/online.spec.ts` đi `b1–c3` trong bàn mời hai phiên, tạm giữ phản hồi cho người đi đến giữa hoạt ảnh và kiểm tra vị trí bắt đầu lật trùng vị trí trước xác nhận. Trước khi sửa, vị trí bắt đầu lật là ô đích. Cách kiểm tra tay là mở bàn mời trong hai cửa sổ, bấm chọn quân rồi ô đích và nhìn đường đi từ góc nhìn cả hai bên.

Đo WebSocket với hai phiên trên máy local, 10 nửa nước cho mỗi trình duyệt. Từ khi gửi lệnh đến khi nhận xác nhận là 6–19 ms, đến khi đối thủ nhận bàn cập nhật là 5–19 ms. Chưa đo trên hai thiết bị và hai mạng thật. Nếu độ trễ chủ yếu xuất hiện ở phía người nhận trên bản online, bước tiếp theo là đo thời gian truyền và xử lý máy chủ ở môi trường đó.

Đạt `pnpm build`, `pnpm typecheck`, `pnpm lint`, Prettier trên các file TypeScript sửa, `git diff --check` và `pnpm test` (90 đạt, 1 bỏ qua). Chạy 21 ca Playwright về xác nhận giữa hoạt ảnh, đồng bộ hai người, nước đi trước, tải trước ảnh quân và hiệu ứng Hậu trên Chrome, WebKit desktop và iPhone 13 mô phỏng. Báo cáo local `test-results/online-animation-evidence.json` đính kèm vị trí quân trước và sau xác nhận ở cả ba trình duyệt.

### 22/12/2026 · README dành cho người chơi

Viết lại `README.md` thành trang giới thiệu MaskChess trên GitHub: liên kết vào chơi, ảnh bàn cờ, cách quân úp lật và bốn chế độ chơi. Chuyển tài liệu kỹ thuật thành liên kết ngắn ở cuối. Không thay đổi mã game. Kiểm tra định dạng Markdown và đường dẫn ảnh/tài liệu tại repo.

### 22/12/2026 · Tăng tốc hoạt ảnh di chuyển và lật quân

Trong `apps/web/src/Board.tsx`, nước đi bằng cách bấm của quân đã mở giảm từ 100 ms xuống 55 ms, độ nảy khi thả quân giảm từ 60 ms xuống 30 ms và nước đi bằng cách bấm có lật quân thường giảm từ 150 ms xuống 100 ms. Hiệu ứng bắt quân giảm xuống 60 ms và chớp báo chiếu còn 180 ms. `apps/web/src/queen-strike.css` rút riêng thời gian Hậu đáp xuống từ 220 ms còn 110 ms, kèm âm thanh và ánh sáng theo cùng thời điểm. Xác nhận online tiếp tục hoạt ảnh từ vị trí đang hiển thị.

Cách kiểm tra tay là mở một ván, lần lượt đi `e2–e4`, `g8–f6` và `e1–e2` để xem quân úp lật nhanh và Vua di chuyển dứt khoát. Có thể vào bàn mời bằng hai cửa sổ để xem cùng nước đi từ cả hai bên. Chưa phát hành và chưa đo trên điện thoại thật.

Đạt `pnpm build`, `pnpm typecheck`, `pnpm lint`, Prettier trên các file sửa, `git diff --check` và `pnpm test` (90 đạt, 1 bỏ qua). Playwright có 20 ca đạt trên Chrome, WebKit desktop và iPhone 13 mô phỏng. Một ca WebKit giảm chuyển động hết thời gian khi chọn quân ở lượt đầu, rồi đạt trong cả 3 lần chạy riêng.

### 22/12/2026 · Căn giữa mũi tên xin đi lại

Trong `apps/web/src/game.css`, thanh hành động căn biểu tượng phía trên nhãn trên cả desktop và mobile. Khung biểu tượng giữ 20 px để nhãn tiếng Anh “Request takeback” không ép mũi tên lệch. Kiểm tra tay bằng cách chuyển sang tiếng Anh, mở ván chơi chung và nhìn thanh nút dưới lịch sử nước đi.

Đạt `pnpm build`, `pnpm typecheck`, `pnpm lint`, Prettier và `git diff --check`. Chạy 6 ca Playwright gồm căn giữa nhãn tiếng Anh trên Chrome, Safari desktop và iPhone 13 mô phỏng, cùng bố cục ở 375×667, 390×844 và 1440×900. Playwright lưu ảnh thanh nút trong `test-results` cho ba trình duyệt. Chưa phát hành.

### 23/12/2026 · Bổ sung nhiều emoji trong chat

Trong `apps/web/src/Online.tsx`, danh sách emoji chat mở rộng từ 5 lên 40 biểu tượng (cảm xúc, cử chỉ, cờ vua và ăn mừng), giữ nguyên 5 emoji cũ ở đầu danh sách. Các nút dùng `type="button"` và vẫn mang tên trợ năng là chính emoji. `apps/web/src/game.css` tăng cỡ emoji lên 20 px, ẩn thanh cuộn ngang và giữ cuộn ngang liền mạch trên cảm ứng.

`tests/e2e/online.spec.ts` kiểm tra đủ 40 nút emoji, emoji cuối có trong DOM và gửi `😎` thì đối thủ nhận được. Kiểm tra tay bằng hai phiên vào bàn giao hữu, mở Chat, vuốt ngang hàng emoji và gửi vài biểu tượng mới.

Đạt `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` (90 đạt, 1 ca arena tùy chọn bỏ qua), Playwright `N02–N11` trên Chrome desktop và iPhone 13 mô phỏng (2/2), cùng 3 ca `Màn ván đấu vừa viewport` trên Chrome 1440×900 và iPhone 13 mô phỏng (375×667, 390×844). Chưa thử trên điện thoại thật.

### 24/12/2026 · Nới vùng chạm các nút dưới bàn cờ

Trong `apps/web/src/game.css`, nút tua nước ở bố cục điện thoại tăng từ 44×44 lên 52×52 px, thanh Xin đi lại/Cầu hòa/Đầu hàng tăng từ 56 lên 64 px, và nút xác nhận có chiều cao tối thiểu 52 px. Trên màn 375×667, bàn thu còn 363×363 px để toàn bộ thanh nút nằm trong màn hình.

Cách kiểm tra tay trên điện thoại là mở ván chơi chung, đi `b1–c3`, chạm sát mép nút Nước trước rồi Nước sau, sau đó chạm sát mép nút Xin đi lại. Ván phải hiện nút Rút đề nghị. Ca Playwright tương ứng lưu ảnh thanh nút vào `test-results`. Chưa thử trên điện thoại thật và chưa phát hành.

Đạt build, typecheck, lint, Prettier và `git diff --check`. Đợt Playwright đầu đạt 7 ca kiểm tra căn nút, bố cục và chạm sát mép. Một số ca iPhone mô phỏng hết thời gian lúc khởi tạo hoặc tải ván ở lượt chạy lại. Ca chạm sát mép đạt khi chạy riêng trên iPhone mô phỏng, bỏ tải phông ngoài trong ca kiểm thử. Kiểm tra ổn định khi chiếu đạt trên Chrome và WebKit desktop.

### 25/12/2026 · Nới vùng chạm riêng cho lịch sử nước đi

Trong `apps/web/src/game.css`, thu phạm vi thay đổi về dải lịch sử trên điện thoại. Nút tua rộng 52 px và từng nước rộng tối thiểu 56 px, cùng dùng hàng cao 44 px. Khôi phục chiều cao 56 px của thanh hành động và kích thước bàn 375×375 ở màn 375×667.

Cách kiểm tra tay là chơi một nước, chạm sát mép nút Nước trước rồi Nước sau, trở lại đầu ván và chạm sát mép ô nước đi trong dải lịch sử. Ô tương ứng phải được tô sáng. Ca Playwright lưu ảnh dải lịch sử trong `test-results`.

Đạt build, typecheck, lint, Prettier và `git diff --check`. Ca chạm sát mép nút tua và ô nước đi đạt trên iPhone 13 mô phỏng với Wrangler local; ca bố cục desktop hết thời gian ở màn mở ván trong lượt chạy chung. Chưa thử trên máy thật và chưa phát hành.

### 25/12/2026 · Ngăn chọn văn bản khi kéo trên điện thoại

Trong `apps/web/src/game.css`, bàn cờ và các phần tử con chặn chọn văn bản và menu nhấn giữ của WebKit. Dải lịch sử trên điện thoại áp dụng cùng quy tắc, giữ cuộn ngang và chạm nút để xem lại. Tiêu đề và phần chữ ngoài các vùng tương tác vẫn dùng quy tắc chọn văn bản hiện có.

Kiểm tra tay bằng cách nhấn giữ gần ký hiệu cột trên một quân rồi kéo sang ô đích, sau đó vuốt ngang dải lịch sử của ván có nhiều nước. Ca Playwright kiểm tra CSS trên ký hiệu tọa độ và dùng sự kiện con trỏ cảm ứng để kéo `b1–c3`. Ca lịch sử kiểm tra vùng chạm và thuộc tính cuộn ngang. Chưa kiểm tra menu hệ thống trên iPhone thật.

Đạt build, typecheck, lint, Prettier và `git diff --check`. Playwright đạt 7 ca trên Chrome, WebKit desktop và iPhone 13 mô phỏng, gồm kéo quân bằng chuột, kéo bằng sự kiện cảm ứng và chạm mép ô lịch sử. Báo cáo `test-results/board-gesture.json` lưu thuộc tính CSS tính được. Chưa phát hành.
