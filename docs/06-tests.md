# 06 · Ma trận kiểm thử

Dùng Vitest cho engine, match và bot. Adapter Cloudflare chạy trên môi trường tương thích Workers local. Playwright dùng hai context độc lập. Fixture cục bộ chỉ chứa quân được liệt kê, mặc định ngửa và Trắng đi trừ khi ghi khác. Luôn có hai Vua. Không đưa API tạo fixture vào production.

## G · Luật

| ID | Dữ liệu và thao tác | Kỳ vọng |
|---|---|---|
| G01 | Duyệt mọi ô, đổi chỉ số sang ký hiệu rồi đổi ngược. Tạo 1.000 ván có seed | 64 giá trị duy nhất, hai Vua, mỗi màu đủ 15 quân còn lại, cùng seed cùng state nếu cố định ID và giờ |
| G02 | Hoán đổi actual của hai quân úp cùng bên, giữ tất cả dữ liệu khác | JSON public, aria, danh sách nước hợp lệ giống nhau. Test không đòi mọi seed đều cho ván khác |
| G03 | Bàn khởi đầu mọi seed | 16 nước Tốt và 4 nước Mã. Không nhập thành, không bắt qua đường |
| G04 | Vua trắng e1, Xe trắng e2, Xe đen e8, Vua đen a8 | Xe trắng không thể sang d2 vì lộ Vua. Có thể đi e3. Thử thêm vật cản cùng màu, khác màu |
| G05 | Vua trắng e1, Vua đen e3 | Cấm d2, e2, f2. Thêm ca Tốt khống chế ô chéo trống và quân ghim vẫn tấn công |
| G06 | Tốt trắng b2 có quân ở b3, địch ở a3. Lặp đối xứng bên Đen | Ăn a3 được, không đi b3/b4. Tốt ngửa ở b1 chỉ tiến b2 nếu trống |
| G07 | Vua e1 và c8, b1 úp vai Mã thực Xe, đường c trống. Đi b1–c3 | Lật Xe, chiếu ngay. Đi b1–b3 sai không phát reveal |
| G08 | Vua e1 và d8, d1 úp vai Hậu thực Mã đi d3 | Không chiếu d8. Với quân thật Xe thì chiếu. Chỉ âm đúng được phát |
| G09 | Vua e1/e8, Xe trắng a2 bắt quân úp đen a7 thật Tượng | Trắng thấy Tượng, Đen thấy Joker, lịch sử ghi đúng ô và màu |
| G10 | Vua e1/e8, a1 úp vai Xe thực Tốt đi thẳng a8, cột trống | Bắt buộc chọn, reload giữ pending. Q/R chiếu e8, N/B không. Không chọn Vua, không hủy nước |
| G11 | Vua đen a8, Vua trắng c6, Đen tới lượt. Thử Hậu trắng b7 rồi c7 | b7 chiếu hết, c7 hòa hết nước. Không thể tiếp tục đi |
| G12 | Chỉ hai Vua, thử riêng thế lặp ba lần và 99→100 nửa nước yên tĩnh trong ván còn lực | Đúng lý do hòa. Lật hoặc bắt reset đếm. Đổi bên đi tạo khóa khác |
| G13 | 100 seed, tối đa 200 nửa nước ngẫu nhiên, phát lại từ đầu | Không mất Vua, không trùng ô hoặc ID, quân còn + bị bắt = 32, state cuối khớp. Phân biệt chạm giới hạn test với hòa thật |

## M · Trạng thái ván

| ID | Thử | Đạt khi |
|---|---|---|
| M01 | Clock 3 phút, nhận lệnh tại 179999ms và 180000ms ở hai fixture | Lệnh đầu hợp lệ, lệnh sau thua giờ. Hết giờ trong PROMOTION cũng kết thúc |
| M02 | Trắng tặng giờ Đen hai lần cùng ID rồi thêm ID mới sau 1 giây | Lần trùng không cộng, tổng +30s, Trắng chỉ mất 1 giây thực |
| M03 | Xin hòa rồi từ chối, thử đi tiếp và bấm đồng ý cũ, thử đồng ý hợp lệ | Không dừng clock, offer cũ vô hiệu, hòa chỉ kết toán một lần |
| M04 | Rút nước vừa lật và bắt quân, thử cả nước phong cấp. Dùng số ở docs/03 | Khôi phục hai quân, loại thật không thay, đúng giờ hai bên, ply giảm một, revision tăng |
| M05 | Xin hoàn sau nước trả lời của đối thủ, ở ranked, sau kết thúc hoặc gửi nhầm offerId | Server từ chối, không đổi bàn. Chỉ người vừa đi được xin |
| M06 | Chấp nhận tái đấu đồng thời, lặp ack, gửi move từ gameId cũ | Một ván mới, đảo màu, xáo mới, reset giờ, ván cũ bất biến |

## U và B · Trải nghiệm và bot

| ID | Thử | Đạt khi |
|---|---|---|
| U01 | 320×640, 390×844, 768×1024, 1366×768, khung ngang, phóng to chữ | Bàn vuông, không cắt cột, không tràn ngang. Mọi nút truy cập được |
| U02 | Hiện 30 Joker, chọn B–F khi đã có, xoay bàn | Màu phân biệt được ở cả hai nền, tọa độ đúng, không hiện quân thật khi hover |
| U03 | Chạm, kéo và phím cùng b1–c3. Chạm lại để bỏ chọn. Thử thả ngoài bàn | Chỉ một nước khi hợp lệ. Quân bay theo con trỏ khi kéo. Đích và vai trò dễ hiểu, không rò actual qua DOM |
| U04 | Kết thúc bằng đầu hàng, chiếu hết và hòa, mở lại lịch sử | Khóa bàn, lý do chính xác, nút tái đấu và thoát hoạt động |
| U05 | Reload trước nước, sau nước, đang phong cấp. Mở tab thứ hai và mô phỏng storage lỗi | Không xáo lại, xử lý hết giờ, một nguồn điều khiển, có cảnh báo khi không lưu được |
| U06 | Bật/tắt âm, đi và chiếu cùng lúc, reconnect, bật reduced motion | Không nhân âm. Chiếu có dấu hiệu thị giác. Không phụ thuộc animation để mở khóa lượt |
| P07 | Chưa tới lượt, chạm hoặc kéo xếp nước đi trước; đối thủ đi nước không đụng tới quân đó | Hiện dấu nước đi trước, tự gửi đúng một nước khi tới lượt; nước không còn hợp lệ thì bỏ và báo, chuột trái và chuột phải đều hủy nước đã xếp |
| B01 | Cùng seed bot và view nhưng actual thay đổi | Quyết định giống nhau. Bot không nhập module lưu ván kín |
| B02 | Thế chỉ có một nước, thế chiếu hết một nước đã thấy, phong cấp và hết ngân sách | Chọn hợp lệ, không kẹt, chọn đúng chiến thắng chắc chắn |
| B03 | 50 ván tối đa 200 nửa nước, đổi ván khi bot đang nghĩ | Không lệnh sai, kết quả trễ bị bỏ. Báo p50/p95 và số ván chưa kết thúc |

## N · Mạng và tài khoản

| ID | Thử | Đạt khi |
|---|---|---|
| N01 | Migration mới và nâng cấp, lỗi giữa batch trên DB local | Không ghi nửa giao dịch. Binding chỉ đúng môi trường |
| N02 | Khách, đăng nhập lần đầu, đăng nhập lại, logout, phiên hết hạn | Profile không trùng, ghế không bị chiếm bởi phiên khác, logout chặn thao tác mới |
| N03 | Đổi avatar, nền, gửi skin chưa mở, thử gửi rating tùy ý | Chỉ trường hợp lệ được lưu. Rating do server quản lý |
| N04 | Hai người cùng xin ghế cuối, nhập mã thiếu, mã hết hạn, tạo trùng ID | Đúng hai người, có lỗi cụ thể, không tạo phòng ma |
| N05 | Đổi cấu hình sau ready, chủ thoát, guest chọn ranked | Reset ready, không trừ giờ trước khi đủ hai bên, từ chối ranked cho khách |
| N06 | Hai context đi 10 nửa nước, so snapshot, chat, history và log | Hai bên thấy cùng bàn. Không token, túi, seed hoặc actual còn úp |
| N07 | Move sai lượt, sai rev, ID trùng và payload khác nhau | Một lần xử lý, trạng thái mới được đồng bộ, không lật khi sai |
| N08 | Alarm cũ chạy sau tặng giờ, lặp alarm sau kết thúc | Không kết thúc sớm hoặc phát hai kết quả |
| N09 | Tắt socket ngay trước ack và reconnect với tab mới | Trả ghế đúng, giờ chạy, lệnh cũ không được áp dụng hai lần |
| N10 | Mất cả hai kết nối trong lúc chọn phong cấp, thử lại sau hạn | Khi còn giờ tiếp tục chọn, sau hạn chỉ hiện kết quả |
| N11 | Tin 200 và 201 ký tự, emoji, ký tự HTML, gửi nhanh, mute, đổi bàn | Hiển thị chữ an toàn, chặn quá hạn mức, chat không đổi revision hoặc lọt phòng khác |

## R và Q · Kết quả và phát hành

| ID | Thử | Đạt khi |
|---|---|---|
| R01 | Hai case Elo docs/04, đổi màu, local, guest và bot | Tổng delta 0, chế độ ngoài ranked không đổi điểm |
| R02 | Hai ván ranked tranh cùng tài khoản | Chỉ một ván được bắt đầu. Không giữ một nửa khóa |
| R03 | Cắt kết nối sau khi D1 ghi, trước khi DO nhận ack. Chạy lại 3 lần | 1 settlement, 2 rating events, mỗi bên cộng đúng một ván |
| R04 | Lỗi ghi bên thứ hai rồi phục hồi, thử duplicate khác digest | Không cộng một phía. Retry phục hồi, khác digest báo lỗi |
| R05 | Kiểm tra từng mốc ngay dưới, đúng và vượt. Giảm Elo sau mở | Thưởng một lần, giữ vĩnh viễn, không đếm các ván không đủ điều kiện |
| R06 | Trang bị skin, đổi góc, đổi thiết bị sau login | Cùng legalMoves, không ảnh hưởng đối thủ, tải lại thấy lựa chọn |
| Q01 | Clone sạch, pnpm install --frozen-lockfile, lint, typecheck, test, build | Lệnh có trong package scripts và đều pass, không cần secret production |
| Q02 | Playwright Chromium và WebKit, hai context, bàn phím, mobile | Chạy đủ local, bot, mã mời, online, tái đấu, đăng nhập thử và ranked |
| Q03 | 20 phòng giả lập local trong 10 phút, lệnh trùng và reconnect | Báo p95, lỗi và mức sử dụng. Không có sai lệch bàn hoặc kết quả trùng |
| Q04 | Rà snapshot, log, bundle client, fallback đăng nhập, âm thanh và nguồn asset | Không chứa secret, giả lập chỉ local. Có danh sách giấy phép |
| Q05 | Thử tắt ranked, lỗi D1, build cũ đọc ván đang mở | Ngừng ván ranked mới, xử lý xong ván cũ, không mất điểm khi retry |
| Q06 | Diễn tập trên môi trường được phép và lấy phản hồi 10 ván | Tách số liệu người thật và giả lập. Ghi rõ mục còn thiếu, không tự kết luận sẵn sàng |
