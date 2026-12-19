# 05 · Backlog theo thứ tự thực hiện

Mỗi ticket là một phạm vi giao cho Codex. Đọc mục luật liên quan trước khi viết. Giờ là công sức ước tính gồm code và test trong ticket. Có thể tách ticket lớn thành phần logic, nối UI và kiểm tra tích hợp.

## M0 · Nền tảng

### T00 · Khởi tạo repo (4-6 giờ)

- Phụ thuộc –. Đọc tài liệu 03.
- Phạm vi Repo và CI.
- Kiểm kê repo, chọn Node LTS và ghim pnpm. Tạo workspace, tsconfig strict, lint, format, test, build, .env.example và CI. Viết hướng dẫn clone sạch.
- Nghiệm thu: Cài lại từ lockfile, web hiện trang tiếng Việt, test mẫu chạy. Chưa cần khóa cloud.
- Ca bắt buộc: Q01.

## M1 · Luật và trạng thái

### T01 · Bàn và túi quân (5-8 giờ)

- Phụ thuộc T00. Đọc tài liệu 01 03.
- Phạm vi packages/engine.
- Xây kiểu, tọa độ, xáo đều, initial state, fixture builder và projection quân úp. Tách RNG test khỏi crypto.
- Nghiệm thu: Lặp 1.000 seed, đúng túi mỗi bên, vua đúng ô, 30 quân úp. JSON công khai không lộ loại thật.
- Ca bắt buộc: G01 G02.

### T02 · Nước đi và chiếu (9-14 giờ)

- Phụ thuộc T01. Đọc tài liệu 01 03.
- Phạm vi packages/engine.
- Viết attack map, sinh nước cho sáu loại, vật cản, ghim, mô phỏng an toàn Vua, chuyển đổi tọa độ. Tắt hai nước đặc biệt.
- Nghiệm thu: 20 nước khai cuộc cho Trắng với mọi seed, không ăn Vua hoặc đi xuyên quân.
- Ca bắt buộc: G03 G04 G05 G06.

### T03 · Lật, bắt và phong cấp (7-12 giờ)

- Phụ thuộc T02. Đọc tài liệu 01 03.
- Phạm vi packages/engine.
- Cài pipeline hai bước, ghi danh tính quân bị bắt, loại hiệu lực, pendingPromotion, lịch sử có cấu trúc.
- Nghiệm thu: Lật chỉ sau khi chốt, xử lý chiếu do lật, không dò quân bằng UI chọn phong cấp.
- Ca bắt buộc: G07 G08 G09 G10.

### T04 · Kết quả và replay (5-9 giờ)

- Phụ thuộc T03. Đọc tài liệu 01 03.
- Phạm vi packages/engine.
- Viết chiếu hết, hết nước, các bộ đếm hòa, khóa kết quả, phát lại bằng state đầu và log nội bộ. Tách replay công khai.
- Nghiệm thu: Replay nội bộ cho cùng kết quả, tua công khai không lộ tương lai. Chạy test bất biến trên ván ngẫu nhiên.
- Ca bắt buộc: G11 G12 G13.

### T05 · Máy trạng thái ván (8-13 giờ)

- Phụ thuộc T04. Đọc tài liệu 01 03.
- Phạm vi packages/match.
- Tích hợp clock giả lập, offer, undo, tặng giờ, đầu hàng, tái đấu và quyền theo mode. Đặt ID, revision, kiểm tra hết giờ trước lệnh.
- Nghiệm thu: Dùng thời gian giả kiểm thử không sleep, kể cả khi chờ phong cấp hoặc offer.
- Ca bắt buộc: M01 M02 M03 M04 M05 M06.

## M2 · Chơi chung máy

### T06 · Bộ quân và layout (7-11 giờ)

- Phụ thuộc T00. Đọc tài liệu 02.
- Phạm vi apps/web và design.
- Vẽ 12 SVG chuẩn và hai Joker theo A. Tạo theme, board component từ fixture, hàng người chơi, đồng hồ và trang xem bộ quân ở 3 cỡ.
- Nghiệm thu: Ảnh desktop và mobile, nhìn rõ đủ 30 Joker và 2 Vua. Kiểm tra hai chiều bàn.
- Ca bắt buộc: U01 U02.

### T07 · Chơi chung thiết bị (9-14 giờ)

- Phụ thuộc T05, T06. Đọc tài liệu 01 02 03.
- Phạm vi apps/web.
- Nối LocalSession với setup, chọn quân, click, kéo, keyboard, history, popup phong cấp và kết thúc. Hiển thị vai trò ẩn khi chọn.
- Nghiệm thu: Chơi một ván thực từ đầu đến kết quả, xác nhận lỗi nước không đổi bàn, thử đổi màu tái đấu.
- Ca bắt buộc: U03 U04 M06.

### T08 · Điều khiển và lưu ván (8-13 giờ)

- Phụ thuộc T07. Đọc tài liệu 02 03.
- Phạm vi apps/web.
- Gắn đề nghị, hoàn, +15s, đồng hồ, IndexedDB, khóa nhiều tab, âm thanh đi và chiếu, phục hồi, hướng dẫn chơi.
- Nghiệm thu: Tải lại ở ba thời điểm, không đổi danh tính, không nhân âm, đúng bên nhận giờ. Xuất bản thử local để người dùng tự mở trên máy.
- Ca bắt buộc: U05 U06 M02 M04.

## M3 · Đấu máy

### T09 · Bot một cấp (10-17 giờ)

- Phụ thuộc T08. Đọc tài liệu 01 03.
- Phạm vi packages/bot và web worker.
- Viết bot theo view, bộ gán mẫu, fallback, timer, lựa chọn màu và tái đấu. Gắn UI đang suy nghĩ.
- Nghiệm thu: Chạy bot đấu bot ít nhất 50 seed có giới hạn lượt. Báo tỉ lệ lệnh sai, thời gian và ván bị cắt.
- Ca bắt buộc: B01 B02 B03.

## M4 · Online giao hữu

### T10 · Dịch vụ và migration (6-10 giờ)

- Phụ thuộc T05. Đọc tài liệu 03 04.
- Phạm vi apps/api và migrations.
- Dựng Wrangler local, DO SQLite, D1, cấu hình binding, route health, adapter clock và repo. Chuẩn bị migration và seed riêng.
- Nghiệm thu: Chạy migration trên DB mới, nâng cấp fixture, thử transaction thất bại, không đụng production.
- Ca bắt buộc: N01.

### T11 · Tài khoản và khách (10-17 giờ)

- Phụ thuộc T10, T07. Đọc tài liệu 02 04.
- Phạm vi apps/api/auth và web/account.
- Thử adapter, đăng nhập nhà cung cấp, tạo profile, guest session, login/logout, sửa tên, avatar và nền, lưu ý định vào bàn.
- Nghiệm thu: Hai phiên tách biệt, logout mất quyền, reload giữ cài đặt. Nếu thiếu khóa thật ghi rõ kiểm thử tích hợp còn thiếu.
- Ca bắt buộc: N02 N03.

### T12 · Tạo phòng và ghế (7-12 giờ)

- Phụ thuộc T11. Đọc tài liệu 02 04.
- Phạm vi apps/api/rooms và web/lobby.
- Sinh mã, TTL, sao chép link, chọn chế độ lúc tạo bàn, giữ ghế khi vào đồng thời và tự bắt đầu khi đủ hai người. Để cờ ranked tắt cho đến T16.
- Nghiệm thu: Hai context vào đúng ghế, người thứ ba bị từ chối, chủ rời, mã hết hạn, mã trùng đều có test.
- Ca bắt buộc: N04 N05.

### T13 · Đấu online (12-19 giờ)

- Phụ thuộc T12, T08. Đọc tài liệu 03 04.
- Phạm vi RoomDO và RemoteSession.
- Tích hợp socket, command schema, ack, kiểm tra quyền, snapshot, version, dedup, clock, alarm, lưu trước phát.
- Nghiệm thu: Đi ít nhất 10 nửa nước với hai trình duyệt, so view sau mỗi nước, kiểm tra không rò dữ liệu.
- Ca bắt buộc: N06 N07 N08.

### T14 · Khôi phục và tái đấu (8-14 giờ)

- Phụ thuộc T13. Đọc tài liệu 01 04.
- Phạm vi RoomDO và web/game.
- Nối lại, đổi tab, wake, retry ID, offer, undo, +15s, promote và rematch trong cùng phòng. Xử lý hết giờ khi cả hai offline.
- Nghiệm thu: Ngắt mạng trước ack và khi chọn phong cấp, không lặp nước, không tăng giờ hai lần, gameId mới sau rematch.
- Ca bắt buộc: N09 N10 M03 M05.

### T15 · Chat và emoji (4-7 giờ)

- Phụ thuộc T13. Đọc tài liệu 02 04.
- Phạm vi RoomDO và web/chat.
- Chat plain text, emoji, tin chưa đọc, tắt chat, giới hạn tin, TTL. Không làm đổi rev của ván.
- Nghiệm thu: Hai bên chat trong khi đi, nhận đúng thứ tự, không gửi ra phòng khác, rematch xóa đoạn cũ.
- Ca bắt buộc: N11.

## M5 · Elo và mỹ phẩm

### T16 · Elo và kết quả (10-17 giờ)

- Phụ thuộc T14. Đọc tài liệu 01 04.
- Phạm vi services/results và migrations.
- Cài khóa ranked, điểm, outbox, batch, rating events, retry, lịch sử và kết quả. Chỉ bật ranked sau kiểm tra.
- Nghiệm thu: Test hai kết quả đồng thời, duplicate, lỗi giữa batch, hòa lệch điểm và xử lý sau khởi động lại.
- Ca bắt buộc: R01 R02 R03 R04.

### T17 · Mở khóa skin (8-14 giờ)

- Phụ thuộc T16, T06. Đọc tài liệu 02 04.
- Phạm vi web/collection và services/unlocks.
- Dựng B–F đủ hai màu, gallery, tiến độ, quy tắc đếm, trao thưởng và đồng bộ lựa chọn. Guest chỉ A.
- Nghiệm thu: Test từng mốc, rớt Elo không mất skin, chọn skin không đổi view luật, tải lại giữ tùy chỉnh.
- Ca bắt buộc: R05 R06.

## M6 · Kiểm thử và phát hành

### T18 · Ổn định bản thử (10-17 giờ)

- Phụ thuộc T09, T15, T17. Đọc tài liệu 06 07.
- Phạm vi tests, CI và monitoring.
- Chạy toàn bộ kiểm thử, đo tải local, rà accessibility, âm thanh, mạng chập chờn, tài sản, báo cáo lỗi. Sửa hồi quy.
- Nghiệm thu: Ma trận thiết bị và lệnh có bằng chứng, tách rõ chưa thử thực tế, không có lỗi chặn còn mở.
- Ca bắt buộc: Q01 Q02 Q03 Q04.

### T19 · Chuẩn bị phát hành (5-9 giờ)

- Phụ thuộc T18. Đọc tài liệu 07.
- Phạm vi docs vận hành và cấu hình.
- Chuẩn bị staging, cấu hình tách môi trường, backup, smoke, cờ tắt ranked, rollback và phiếu playtest. Chỉ triển khai khi chủ dự án yêu cầu.
- Nghiệm thu: Chứng minh quy trình local, ghi các bước còn cần cấu hình hoặc quyền. Có báo cáo quyết định phát hành.
- Ca bắt buộc: Q05 Q06.
