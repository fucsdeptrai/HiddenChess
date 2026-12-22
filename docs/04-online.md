# 04 · Hợp đồng online và dữ liệu

## A. Hạ tầng và ranh giới

Đề xuất triển khai web tĩnh và API cùng origin bằng Cloudflare Workers Static Assets, /api/* và /ws/* đi vào Worker. Đây là điều chỉnh so với phương án Pages riêng để đơn giản cookie và bản thử nghiệm. Một Durable Object dùng SQLite cho mỗi phòng, giữ đồng hồ, trạng thái kín, nhật ký và kết nối. D1 giữ hồ sơ, quyền tham gia, kết quả, Elo và mỹ phẩm. Không đọc D1 ở mỗi khung hình.

Dùng thư viện xác thực đã hỗ trợ runtime đang chọn, ưu tiên Better Auth với adapter D1 tương thích nếu thử nghiệm thành công. Làm thử local trước khi chốt. Đăng nhập Google OIDC là phương án đầu, lần đầu tạo tài khoản, có luồng khách riêng. Nếu chưa có cấu hình Google, dùng nhà cung cấp giả giới hạn local để chạy test. Không phát hành với chế độ giả. Không tự viết hệ thống mật khẩu. Giữ bảng phiên do thư viện quản lý, không đưa email ra bàn.

## B. API đề xuất

| Endpoint | Đầu vào | Đầu ra / bảo vệ |
|---|---|---|
| POST /api/guest | Phiên chưa đăng nhập | Cấp định danh khách bền qua reload, không có Elo |
| /api/auth/* | Luồng thư viện | Login, callback, logout, kiểm tra phiên |
| GET /api/me | Phiên hiện tại | Tên, avatar, Elo, skin, mốc |
| PATCH /api/me | displayName, avatarId, backgroundId, skinId | Kiểm tra độ dài, danh mục và quyền sở hữu. Không nhận rating |
| GET /api/leaderboard | Không cần phiên | Bảng xếp hạng công khai theo Elo giảm dần, tối đa 500 hồ sơ, gồm thứ hạng, tên, avatar, Elo và thống kê |
| POST /api/rooms | minutes, increment, mode, requestId | Mã mời, roomId, quyền chủ bàn, expiresAt |
| POST /api/rooms/join | code, requestId | Cấp ghế theo phiên hoặc khôi phục ghế cũ |
| GET /api/rooms/:id/active | Phiên có ghế trong bàn | Xác nhận ván online còn đang diễn ra |
| POST /api/quick-match | minutes, increment, mode | Ghép cùng chế độ, cùng thời lượng hoặc trả bàn chờ qua WebSocket |
| POST /api/quick-match/cancel | roomId | Chủ bàn hủy tìm trận trước khi ván bắt đầu |
| GET /api/games/:id | Phiên của người tham gia | Trạng thái công khai, kết quả và ratingStatus |
| GET /api/me/games | cursor, before | 20 ván của phiên hiện tại, phân trang theo thời điểm kết thúc và ID ván cuối. Kèm màu quân, đối thủ, điểm trước ván và thay đổi Elo nếu có |
| GET /api/me/ratings | — | Elo trước và sau từng ván xếp hạng của tài khoản, theo thời gian tăng dần |
| GET /ws/rooms/:id | Upgrade WS với cookie, Origin hợp lệ | Xác thực tư cách thành viên trước khi vào DO |

- Mã 6 ký tự từ bảng chữ số và chữ hoa bỏ 0,O,I,1. Dùng nguồn crypto, chỉ mục duy nhất và thử lại khi trùng. Link /join?code=... tự gửi yêu cầu vào bàn. Đề xuất phòng chờ hết hạn sau 15 phút. Mã đã dùng không cấp ghế thứ ba. Chủ rời trước khi bắt đầu thì đóng phòng sau thời gian chờ nối lại 60 giây.
- Trình tự tạo phòng ghi mapping pending có thời hạn, khởi tạo DO theo roomId ngẫu nhiên, sau đó đánh dấu ready. Retry cùng requestId trả cùng phòng. DO quyết định nguyên tử hai người vào ghế cuối. Không tin playerId, màu, quyền hay thời gian từ client.
- Chủ bàn chọn chế độ và thời gian lúc tạo bàn rồi đợi ở sảnh. Khi người thứ hai vào thành công, máy chủ bắt đầu ván và gửi cùng trạng thái cho cả hai. Bàn xếp hạng yêu cầu hai tài khoản đủ điều kiện. Nếu không đủ điều kiện, yêu cầu vào bàn bị từ chối và chế độ vẫn giữ nguyên.
- Ghép nhanh có một hàng đợi Durable Object theo chế độ (mặc định friendly), phút ban đầu và giây cộng sau mỗi nước theo docs/01. Nếu thiếu increment, máy chủ dùng 0. Hàng ghép xếp hạng ưu tiên đối thủ gần Elo nhất trong phạm vi 100 điểm theo nhóm thời gian. Sau 5 giây, ghép xếp hạng chọn trong nhóm hồ sơ ảo cùng phạm vi hoặc báo chưa có đối thủ. Ghép giao hữu vẫn chọn từ 100 hồ sơ bot khi chưa có người. Bot nhận trạng thái công khai và dùng ngân sách tìm kiếm giới hạn. Ván ghép giao hữu gặp bot có chat. Đồng hồ được vẽ từ mốc máy chủ và tiến độ ghép cập nhật qua WebSocket.
- Trình duyệt lưu mã phòng online đang chơi để hiện nút Quay lại ván dưới thẻ hồ sơ ở sảnh. Máy chủ kiểm tra ghế và trạng thái ván trước khi hiện nút. Về sảnh đóng kết nối và giữ ván chạy theo đồng hồ máy chủ.
- Phiên khách và tài khoản tách biệt. Chưa hỗ trợ chuyển ghế từ guest sang tài khoản trong ván. Xác thực cookie HttpOnly, Secure ở HTTPS, SameSite thích hợp, kiểm tra Origin, CSRF cho lệnh ghi, giới hạn tần suất tạo và dò mã. Logout thu hồi phiên và quyền WS. Khi hết phiên cần xác thực lại cùng chủ ghế, giờ vẫn chạy.

## C. WebSocket v1

~~~json
{"v":1,"gameId":"g01","id":"cmd-71","expectedRev":12,"type":"move","body":{"from":"b1","to":"c3"}}
~~~

Dùng a1–h8 trên dây và convert tại biên. Room trước ván có roomRevision và lệnh ready riêng. Cấu trúc trả về gồm v, type, gameId, rev, serverNow, ackId nếu có và view hoặc error. Không gửi trường có giá trị undefined để biểu thị quân bí mật.

| Lệnh | Dữ liệu | Quy tắc |
|---|---|---|
| ready | ready, mode, roomRevision | Đúng ghế, đúng cấu hình |
| move, promote | from/to hoặc choice | Đúng lượt và phase, expectedRev trùng |
| offer | kind DRAW hoặc UNDO | Kiểm theo docs/01, server sinh ID |
| respond, cancelOffer | offerId, accept nếu respond | Kiểm người duyệt, ván, ply, đề nghị còn sống |
| giveTime | Không có số giây | Server tự xác định bên nhận và cộng 15.000 |
| resign | Không có kết quả tự khai | Đúng chủ ghế, ván còn sống |
| rematch | accept, mode | Chỉ sau FINISHED, chờ đủ hai phía |
| chat | messageId, text hoặc emojiId | Luồng riêng không tăng rev ván |
| sync | lastRev | Snapshot mới nhất cho chính phiên |

Sự kiện trả về gồm room, snapshot, rejected, chat, presence, result, ratingUpdated. Dùng snapshot nhỏ sau mỗi lệnh hợp lệ cho bản đầu. Mã lỗi tối thiểu INVALID_INPUT, UNAUTHORIZED, ROOM_FULL, ROOM_EXPIRED, NOT_YOUR_TURN, ILLEGAL_MOVE, STALE_REV, OFFER_GONE, FINISHED, RATE_LIMITED, RATING_PENDING. UI dịch thông báo, không hiện stack trace.

## D. Trật tự xử lý và lỗi mạng

1. Xác thực, giới hạn kích thước, parse schema, lấy người gửi từ phiên. Kiểm tra commandId trong phạm vi gameId và actor. Nếu đã xử lý trả ack cũ và trạng thái mới nhất, không cộng giờ hoặc đi lần hai. Nếu dùng lại ID với payload khác thì từ chối.
2. Trong đoạn tuần tự của DO, đọc thời điểm, giải quyết hết giờ, so revision, quyền và luật. Không gọi dịch vụ ngoài giữa đọc và ghi. Ghi trạng thái, event, ack và công việc chờ xử lý trong cùng giao dịch local trước khi phát. Khi hai lệnh đụng nhau, lệnh sau nhận snapshot mới để người chơi quyết định lại.
3. Đặt alarm theo deadline gần nhất của ván hoặc công việc chờ. Khi alarm chạy đọc lại trạng thái và hạn, không mặc định người từng đi đã hết giờ. Lặp an toàn. Kiểm tra hạn thêm lúc nhận lệnh hoặc reconnect. Dùng WebSocket Hibernation, lưu định danh kết nối phù hợp và dựng lại từ storage khi wake.
4. Mất mạng tự thử lại sau 1, 2, 4, 8 giây rồi tối đa 15 giây kèm jitter. Đồng hồ tiếp tục. Đổi tab cùng tài khoản thì chỉ kết nối mới điều khiển, tab cũ về chỉ xem. Chặn lệnh muộn theo connection epoch. Nếu mất ack, đồng bộ trước, retry đúng ID khi cần. Không tự đi nước cũ sau khi state đổi.
5. Chat chỉ trong ván giao hữu đang diễn ra, gồm bàn bạn bè và ghép thường, kể cả khi ghép với bot. Điều kiện này áp dụng cho gửi và nhận qua WebSocket. Tối đa 200 ký tự và 5 tin/10 giây/người. Render plain text, emoji từ danh mục. Người nhận có thể ẩn/hiện chat. Giữ tối đa 50 tin trong 30 phút để nối lại và xóa khi sang ván mới. Không ghi nội dung vào phân tích sản phẩm.

## E. Dữ liệu D1 dự kiến

| Bảng | Trường cốt lõi và ràng buộc |
|---|---|
| profiles | user_id PK, display_name, avatar_id, background_id, skin_id, rating default 1200, peak_rating, games_count, wins, version |
| rooms | room_id PK, invite_code UNIQUE, owner_ref, status, expires_at, create_request_id, UNIQUE(owner_ref,create_request_id) |
| games | id PK, room_id, rules_version, mode, white_ref, black_ref, started_at, ended_at, outcome, reason, ply, rating_status, public_replay |
| seats | game_id, side, actor_ref, PK(game_id,side), UNIQUE(game_id,actor_ref) |
| active_games | scope, actor_ref, room_id, game_id, deadline_ms, PK(scope,actor_ref,room_id) |
| ranked_locks | user_id PK, game_id, acquired_at, UNIQUE(game_id,user_id) |
| settlements | game_id PK, result_digest, applied_at |
| rating_events | game_id, user_id, before_rating, delta, after_rating, category, PK(game_id,user_id) |
| unlocks | user_id, skin_id, unlocked_at, source_game, PK(user_id,skin_id) |

Tạo index rooms(expires_at), seats(actor_ref,game_id), games(ended_at), rating_events(user_id,game_id). Phân biệt actor_ref khách và tài khoản. Không đặt FK buộc khách có profile. Bản replay công khai chỉ gồm sự kiện lộ ở đúng thời điểm. Không trả seed hoặc danh tính còn úp khi hết ván. Ghi thời gian UTC ms, ID ngẫu nhiên, migration đánh số và thử trên DB trống lẫn dữ liệu cũ.

Danh sách ván đang chơi dùng `active_games` để tìm phòng theo người chơi. Một câu lệnh D1 kiểm tra và giữ đồng thời suất của cả hai bên khi bắt đầu hoặc tái đấu. Tối đa 20 ván online mỗi người, với khóa một ván xếp hạng riêng. Durable Object vẫn giữ trạng thái bàn, đồng hồ và cung cấp thế cờ đã lọc cho từng thẻ. Ván offline được đếm trong IndexedDB của thiết bị và được cộng với ván online ở giao diện khi có kết nối.

## F. Elo và giao dịch kết quả

- Đề xuất R ban đầu 1200, K=32. E trắng = 1/(1+10^((R đen−R trắng)/400)). S trắng thắng 1, hòa 0,5, thua 0. Delta trắng = round(32×(S−E)). Delta đen = −delta trắng để tổng bằng 0. Hai bên 1200, Trắng thắng → 1216 và 1184. Trắng 1400 hòa Đen 1200 → 1392 và 1208.
- Máy chủ tính Elo cho hai tài khoản khác nhau chơi ranked hoặc một tài khoản ghép nhanh ranked với hồ sơ ảo. Máy chủ dùng Elo của từng bên trong nhóm thời gian của ván và chỉ ghi rating_events cho người thật. Local, giao hữu, khách và ván hủy không ghi Elo. Đề xuất mọi trận ranked đã bắt đầu đều tính, kể cả đầu hàng sớm. Đánh dấu các cặp lặp bất thường để xem lại trước khi mở rộng thi đấu.
- Elo và đỉnh Elo tách theo ba nhóm mốc thời gian ở sảnh. Siêu chớp gồm 1+0, 1+2 và 2+1, Chớp gồm 3+0, 3+2 và 5+0, Nhanh gồm 10+0, 10+15 và 30+0. Migration 0008 giữ điểm và lịch sử Elo chung ở Chớp. Siêu chớp và Nhanh khởi tạo ở 1200 cho tài khoản thật, còn hồ sơ ảo có sẵn dùng điểm mẫu hiện tại cho cả ba nhóm.
- Trước ván ranked chiếm ranked_locks cho từng tài khoản người chơi trong một D1 batch có ràng buộc duy nhất. Nếu thất bại không khởi động clock. Không cho tham gia ranked thứ hai đến khi chốt điểm. Nếu tạo ván dở dang, tác vụ đối soát xác minh DO và gameId trước khi giải phóng khóa.
- DO ghi FINISHED và outbox trước. Giao việc ghi D1 theo gameId. Dùng D1 batch nguyên tử, câu đầu INSERT settlements có PK game_id **không dùng OR IGNORE**. Cùng batch cập nhật game, cộng dồn profile, ghi rating_events, trao unlock có ràng buộc duy nhất và bỏ khóa đúng gameId. Tính mốc từ giá trị mới trong DB. Nếu duplicate, tra settlement và so digest, trả lại kết quả cũ khi khớp. Nếu khác, báo lỗi vận hành và dừng ghi.
- DO và D1 là hai nơi lưu riêng. Không giả định có giao dịch xuyên dịch vụ. Nếu mất kết nối sau commit, chạy lại bằng cùng gameId. Nếu lỗi tạm thời, hiển thị “Đang cập nhật Elo”, giữ outbox bền và retry có giới hạn tốc độ. Không xóa phòng còn outbox. Giao hữu có tài khoản cũng dùng settlement để cộng số ván một lần. Không dùng rating client để quyết định unlock.

### Ảnh hồ sơ trên R2

PATCH /api/me nhận JPEG Base64 mới hoặc mã có sẵn. Bỏ qua trường ảnh không đổi. Worker ghi ảnh qua binding PHOTOS vào profile-images/<uuid>.jpg, lưu URL ở D1 và dọn ảnh đã thay sau khi cập nhật thành công. Ảnh có liên kết công khai. Local và test dùng R2 giả lập qua /api/profile-images/. Staging dùng bucket hiddenchess và PHOTO_ORIGIN. Không cần khóa S3. Ảnh Base64 cũ tiếp tục hiển thị đến khi người dùng thay ảnh. Môi trường chưa gắn PHOTOS giữ cách lưu cũ.
