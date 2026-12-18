# Prompt dùng với Codex

Copy từng khối theo tiến độ. Nếu đã làm xong một phần, yêu cầu kiểm tra diff rồi chỉ làm phần thiếu.

## T00 · Khởi tạo repo

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 03. Làm T00 trong Repo và CI. Đối chiếu phụ thuộc (–) với code thực tế. Kiểm kê repo, chọn Node LTS và ghim pnpm. Tạo workspace, tsconfig strict, lint, format, test, build, .env.example và CI. Viết hướng dẫn clone sạch. Cài lại từ lockfile, web hiện trang tiếng Việt, test mẫu chạy. Chưa cần khóa cloud. Viết và chạy các ca Q01 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T01 · Bàn và túi quân

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 01 03. Làm T01 trong packages/engine. Đối chiếu phụ thuộc (T00) với code thực tế. Xây kiểu, tọa độ, xáo đều, initial state, fixture builder và projection quân úp. Tách RNG test khỏi crypto. Lặp 1.000 seed, đúng túi mỗi bên, vua đúng ô, 30 quân úp. JSON công khai không lộ loại thật. Viết và chạy các ca G01 G02 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T02 · Nước đi và chiếu

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 01 03. Làm T02 trong packages/engine. Đối chiếu phụ thuộc (T01) với code thực tế. Viết attack map, sinh nước cho sáu loại, vật cản, ghim, mô phỏng an toàn Vua, chuyển đổi tọa độ. Tắt hai nước đặc biệt. 20 nước khai cuộc cho Trắng với mọi seed, không ăn Vua hoặc đi xuyên quân. Viết và chạy các ca G03 G04 G05 G06 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T03 · Lật, bắt và phong cấp

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 01 03. Làm T03 trong packages/engine. Đối chiếu phụ thuộc (T02) với code thực tế. Cài pipeline hai bước, ghi danh tính quân bị bắt, loại hiệu lực, pendingPromotion, lịch sử có cấu trúc. Lật chỉ sau khi chốt, xử lý chiếu do lật, không dò quân bằng UI chọn phong cấp. Viết và chạy các ca G07 G08 G09 G10 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T04 · Kết quả và replay

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 01 03. Làm T04 trong packages/engine. Đối chiếu phụ thuộc (T03) với code thực tế. Viết chiếu hết, hết nước, các bộ đếm hòa, khóa kết quả, phát lại bằng state đầu và log nội bộ. Tách replay công khai. Replay nội bộ cho cùng kết quả, tua công khai không lộ tương lai. Chạy test bất biến trên ván ngẫu nhiên. Viết và chạy các ca G11 G12 G13 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T05 · Máy trạng thái ván

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 01 03. Làm T05 trong packages/match. Đối chiếu phụ thuộc (T04) với code thực tế. Tích hợp clock giả lập, offer, undo, tặng giờ, đầu hàng, tái đấu và quyền theo mode. Đặt ID, revision, kiểm tra hết giờ trước lệnh. Dùng thời gian giả kiểm thử không sleep, kể cả khi chờ phong cấp hoặc offer. Viết và chạy các ca M01 M02 M03 M04 M05 M06 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T06 · Bộ quân và layout

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 02. Làm T06 trong apps/web và design. Đối chiếu phụ thuộc (T00) với code thực tế. Vẽ 12 SVG chuẩn và hai Joker theo A. Tạo theme, board component từ fixture, hàng người chơi, đồng hồ và trang xem bộ quân ở 3 cỡ. Ảnh desktop và mobile, nhìn rõ đủ 30 Joker và 2 Vua. Kiểm tra hai chiều bàn. Viết và chạy các ca U01 U02 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T07 · Chơi chung thiết bị

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 01 02 03. Làm T07 trong apps/web. Đối chiếu phụ thuộc (T05, T06) với code thực tế. Nối LocalSession với setup, chọn quân, click, kéo, keyboard, history, popup phong cấp và kết thúc. Hiển thị vai trò ẩn khi chọn. Chơi một ván thực từ đầu đến kết quả, xác nhận lỗi nước không đổi bàn, thử đổi màu tái đấu. Viết và chạy các ca U03 U04 M06 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T08 · Điều khiển và lưu ván

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 02 03. Làm T08 trong apps/web. Đối chiếu phụ thuộc (T07) với code thực tế. Gắn đề nghị, hoàn, +15s, đồng hồ, IndexedDB, khóa nhiều tab, âm thanh đi và chiếu, phục hồi, hướng dẫn chơi. Tải lại ở ba thời điểm, không đổi danh tính, không nhân âm, đúng bên nhận giờ. Xuất bản thử local để người dùng tự mở trên máy. Viết và chạy các ca U05 U06 M02 M04 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T09 · Bot một cấp

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 01 03. Làm T09 trong packages/bot và web worker. Đối chiếu phụ thuộc (T08) với code thực tế. Viết bot theo view, bộ gán mẫu, fallback, timer, lựa chọn màu và tái đấu. Gắn UI đang suy nghĩ. Chạy bot đấu bot ít nhất 50 seed có giới hạn lượt. Báo tỉ lệ lệnh sai, thời gian và ván bị cắt. Viết và chạy các ca B01 B02 B03 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T10 · Dịch vụ và migration

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 03 04. Làm T10 trong apps/api và migrations. Đối chiếu phụ thuộc (T05) với code thực tế. Dựng Wrangler local, DO SQLite, D1, cấu hình binding, route health, adapter clock và repo. Chuẩn bị migration và seed riêng. Chạy migration trên DB mới, nâng cấp fixture, thử transaction thất bại, không đụng production. Viết và chạy các ca N01 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T11 · Tài khoản và khách

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 02 04. Làm T11 trong apps/api/auth và web/account. Đối chiếu phụ thuộc (T10, T07) với code thực tế. Thử adapter, đăng nhập nhà cung cấp, tạo profile, guest session, login/logout, sửa tên, avatar và nền, lưu ý định vào bàn. Hai phiên tách biệt, logout mất quyền, reload giữ cài đặt. Nếu thiếu khóa thật ghi rõ kiểm thử tích hợp còn thiếu. Viết và chạy các ca N02 N03 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T12 · Tạo phòng và ghế

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 02 04. Làm T12 trong apps/api/rooms và web/lobby. Đối chiếu phụ thuộc (T11) với code thực tế. Sinh mã, TTL, copy link, giữ ghế, join đồng thời, sẵn sàng và chọn chế độ. Để cờ ranked tắt cho đến T16. Hai context vào đúng ghế, người thứ ba bị từ chối, chủ rời, mã hết hạn, mã trùng đều có test. Viết và chạy các ca N04 N05 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T13 · Đấu online

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 03 04. Làm T13 trong RoomDO và RemoteSession. Đối chiếu phụ thuộc (T12, T08) với code thực tế. Tích hợp socket, command schema, ack, kiểm tra quyền, snapshot, version, dedup, clock, alarm, lưu trước phát. Đi ít nhất 10 nửa nước với hai trình duyệt, so view sau mỗi nước, kiểm tra không rò dữ liệu. Viết và chạy các ca N06 N07 N08 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T14 · Khôi phục và tái đấu

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 01 04. Làm T14 trong RoomDO và web/game. Đối chiếu phụ thuộc (T13) với code thực tế. Nối lại, đổi tab, wake, retry ID, offer, undo, +15s, promote và rematch trong cùng phòng. Xử lý hết giờ khi cả hai offline. Ngắt mạng trước ack và khi chọn phong cấp, không lặp nước, không tăng giờ hai lần, gameId mới sau rematch. Viết và chạy các ca N09 N10 M03 M05 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T15 · Chat và emoji

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 02 04. Làm T15 trong RoomDO và web/chat. Đối chiếu phụ thuộc (T13) với code thực tế. Chat plain text, emoji, tin chưa đọc, tắt chat, giới hạn tin, TTL. Không làm đổi rev của ván. Hai bên chat trong khi đi, nhận đúng thứ tự, không gửi ra phòng khác, rematch xóa đoạn cũ. Viết và chạy các ca N11 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T16 · Elo và kết quả

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 01 04. Làm T16 trong services/results và migrations. Đối chiếu phụ thuộc (T14) với code thực tế. Cài khóa ranked, điểm, outbox, batch, rating events, retry, lịch sử và kết quả. Chỉ bật ranked sau kiểm tra. Test hai kết quả đồng thời, duplicate, lỗi giữa batch, hòa lệch điểm và xử lý sau khởi động lại. Viết và chạy các ca R01 R02 R03 R04 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T17 · Mở khóa skin

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 02 04. Làm T17 trong web/collection và services/unlocks. Đối chiếu phụ thuộc (T16, T06) với code thực tế. Dựng B–F đủ hai màu, gallery, tiến độ, quy tắc đếm, trao thưởng và đồng bộ lựa chọn. Guest chỉ A. Test từng mốc, rớt Elo không mất skin, chọn skin không đổi view luật, tải lại giữ tùy chỉnh. Viết và chạy các ca R05 R06 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T18 · Ổn định bản thử

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 06 07. Làm T18 trong tests, CI và monitoring. Đối chiếu phụ thuộc (T09, T15, T17) với code thực tế. Chạy toàn bộ kiểm thử, đo tải local, rà accessibility, âm thanh, mạng chập chờn, tài sản, báo cáo lỗi. Sửa hồi quy. Ma trận thiết bị và lệnh có bằng chứng, tách rõ chưa thử thực tế, không có lỗi chặn còn mở. Viết và chạy các ca Q01 Q02 Q03 Q04 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## T19 · Chuẩn bị phát hành

~~~text
Đọc AGENTS.md, PROGRESS.md, docs/05 và các tài liệu số 07. Làm T19 trong docs vận hành và cấu hình. Đối chiếu phụ thuộc (T18) với code thực tế. Chuẩn bị staging, cấu hình tách môi trường, backup, smoke, cờ tắt ranked, rollback và phiếu playtest. Chỉ triển khai khi chủ dự án yêu cầu. Chứng minh quy trình local, ghi các bước còn cần cấu hình hoặc quyền. Có báo cáo quyết định phát hành. Viết và chạy các ca Q05 Q06 từ docs/06 cùng test hồi quy liên quan. Cập nhật PROGRESS.md, báo kết quả và cách kiểm tra tay. Dừng ở phạm vi này, không deploy.
~~~

## Khi cần tiếp tục sau khi đổi phiên

> Đọc AGENTS.md, PROGRESS.md và git diff. Đối chiếu việc đang làm với docs/05 và test trong docs/06. Tiếp tục ticket dở gần nhất, giữ thay đổi của tôi. Nếu mọi ticket trước đã đạt thì lấy ticket TODO đầu tiên đủ phụ thuộc. Chạy test, báo kết quả và dừng sau ticket đó.

## Khi gặp lỗi

> Tái hiện lỗi bên dưới bằng ca nhỏ nhất. Ghi seed và chuỗi lệnh giả lập nếu phù hợp. Viết test đỏ, sửa nguyên nhân, chạy lại cùng các test lân cận và ghi kết quả. Không thay đổi luật chơi để làm test xanh. Mô tả lỗi của tôi như sau …

## Khi cần rà soát trước phát hành

> Chỉ review diff và test. Ưu tiên lỗi lộ quân úp, bot biết bài, clock hết giờ, kết quả trùng, cộng Elo sai, mất ván khi nối lại. Với mỗi lỗi ghi file, cách tái hiện, hậu quả và đề xuất test. Đánh dấu riêng giả thuyết chưa xác minh.
