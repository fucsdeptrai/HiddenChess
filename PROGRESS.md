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
