# 03 · Thiết kế kỹ thuật

## 1. Tổ chức repo đề xuất

| Đường dẫn | Trách nhiệm | Không được phụ thuộc |
|---|---|---|
| packages/engine | Kiểu bàn, nước giả hợp lệ, bản đồ tấn công, mô phỏng, lật, phong cấp, xét kết quả | React, API mạng, storage, Date.now, Math.random |
| packages/match | Lượt, đồng hồ, đề nghị, replay, chuyển trạng thái | UI, SQL cụ thể |
| packages/contracts | Kiểu công khai, schema kiểm tra lúc chạy, mã lỗi, version | GameState bí mật |
| packages/bot | Chọn nước từ dữ liệu hiển thị. Chạy Web Worker | Adapter giữ thông tin úp thật |
| apps/web | React + Vite, Router, Zustand cho UI, SVG + CSS, IndexedDB | D1, khóa server |
| apps/api | Cloudflare Worker, phiên đăng nhập, routing, Room Durable Object, truy vấn D1 | Logic luật viết lại |
| tests/e2e | Playwright, hai browser context, fixture đồng hồ | Dịch vụ production |
| migrations/ | SQL đánh số, dữ liệu mẫu local tách riêng | Dữ liệu cá nhân thật |

Dùng pnpm workspace, strict TS, Vitest, Playwright, Wrangler local và một thư viện schema như Zod. Cài theo nhu cầu từng ticket. Giai đoạn local chỉ cần web, engine, match và contracts. Có thể dùng React Context cho adapter ổn định. Tránh sao chép bàn sang nhiều store.

## 2. Hợp đồng tối thiểu

~~~ts
type Color = 'w' | 'b'
type Kind = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P'
type Promotion = Exclude<Kind,'K'|'P'>
type Square = number // 0=a1, 7=h1, 56=a8, 63=h8, kiểm tra ở biên
type Piece = {
  id: string, color: Color, home: Square, role: Kind,
  actual: Kind, revealed: boolean, promotedTo?: Promotion
}
type SeenPiece = {id:string, color:Color, home:Square} & (
  | {hidden:true, role:Exclude<Kind,'K'>}
  | {hidden:false, kind:Kind}
)
type Move = {from:Square,to:Square}
type Clock = {wMs:number,bMs:number,active:Color|null,anchorMs:number}
type Phase = 'WAITING'|'ACTIVE'|'PROMOTION'|'FINISHED'|'CANCELLED'
type Offer = {id:string,by:Color,ply:number,kind:'DRAW'|'UNDO'}
~~~

Dữ liệu kín MatchState gồm schemaVersion, rulesVersion, roomId, gameId, revision, phase, players, sideToMove, board[64], clocks, pendingPromotion, offer, lastUndoFrame, history, repetitionCounts, quietPly, result. Ô trống dùng null. Tách loại hiệu lực bằng revealed ? promotedTo ?? actual : role. Quân úp đã mất khỏi bàn mới đưa loại thật vào danh sách bắt công khai.

PublicView tạo bằng danh sách trường cho phép từ đầu. Chỉ gửi SeenPiece, trạng thái lượt/giờ, nước đã công khai, ô đích nếu cần, kết quả và quyền thao tác. Loại bỏ seed, túi còn lại có thứ tự, ảnh trước nước, token, tài khoản nội bộ. Không dùng spread state rồi xóa vài trường. So sánh JSON của hai ván chỉ khác danh tính úp.

## 3. API nội bộ cần viết

| Hàm | Kết quả | Điều kiện |
|---|---|---|
| createGame(config, rng) | State bất biến ban đầu | Test dùng RNG cố định, chơi thật dùng crypto |
| attacks(board, color) | Tập ô bị khống chế | Có quân bị ghim, không lọc theo lượt |
| legalMoves(position, color) | Danh sách from/to | Không lộ kết quả lật hoặc yêu cầu phong cấp ẩn |
| applyMove(state, move) | Ván mới hoặc lỗi có mã | Không sửa object đầu vào, chưa xử lý mạng |
| promote(state, choice) | Hoàn thành nước dở | Chỉ chọn 4 loại |
| evaluate(position) | Chiếu, hết nước, hòa | Chỉ xét khi nước đã đủ |
| reduceMatch(state, actor, command, now) | next, events, effects | Xử lý giờ trước, quyền sau, không gọi DB |
| toView(state, viewer) | PublicView | Bảo vệ cả phiên xem lại |
| chooseMove(view, limits, rng) | Move hoặc yêu cầu phong cấp | Không có đường nhận state kín |
| GameSession | subscribe, send, reconnect, dispose | LocalSession và RemoteSession cùng API |

Dùng revision tăng đơn điệu cho thay đổi ván. Dùng ply cho số nửa nước hiệu lực. Chat và presence đi luồng riêng. Khi undo, ply giảm nhưng revision luôn tăng. Trước nước lưu khung phục hồi gồm board, side, số liệu hòa, độ dài lịch sử. Không chép đệ quy cả stack. Sau undo xóa quyền undo tiếp đến nước mới. Không phục hồi đồng hồ cũ.

## 4. Thời gian và lưu ván

- Bên đang chạy còn max(0, remainingAtAnchor − max(0, now − anchor)). Khi nhận lệnh tính cả hai đồng hồ tại cùng một thời điểm. Nếu hết giờ kết thúc trước mọi thay đổi khác. Không để lệnh sai liên tục đóng băng đồng hồ. Chuyển lượt thì đặt anchor = now. Ví dụ Trắng 300.000ms đi ở 2.400ms còn 297.600ms, Đen bắt đầu 300.000ms. Sau 3.000ms Đen đồng ý hoàn, Đen còn 297.000ms và Trắng lại chạy từ 297.600ms.
- Server ghi mốc UTC ms và đặt alarm tại hạn. Không gửi tick mỗi giây. Web nội suy bằng performance.now với mốc server, đồng bộ lại khi tab hiện, reconnect hoặc nhận snapshot. Không kết luận thắng chỉ vì đồng hồ UI về 0.
- Local lưu IndexedDB theo gameId ở mỗi thay đổi, gồm ván đang phong cấp và khung undo. Giữ mốc giờ thực qua reload, xử lý tab ngủ. Một tab chủ động mỗi ván, tab khác chỉ xem hoặc nhận quyền khi tab đầu đóng. Nếu lưu hỏng, cảnh báo và cho chơi mới, không tự xóa bản cũ. Giữ riêng preferences, activeGame, completedGames. Mỗi schema có hàm nâng phiên bản và fixture cũ.
- Online chỉ lưu gameId và tùy chỉnh cần thiết trong client. Mất kết nối tải snapshot theo phiên. Giao diện không dự đoán quân sẽ lật. Dùng lệnh có ID duy nhất và trạng thái đang chờ, không phát lại hiệu ứng của revision đã thấy.

## 5. Bot một mức

1. Từ PublicView dựng lại số lượng có thể còn ẩn bằng cách trừ quân đã lộ, bị bắt và nguồn gốc quân phong cấp khỏi túi ban đầu. Không trừ thêm một Hậu gốc khi Tốt phong Hậu.
2. Sinh danh sách nước hợp lệ công khai. Bản đầu ưu tiên chiếu hết chắc chắn, tránh để mất Hậu miễn phí. Điểm vật chất P=1, N=3, B=3,25, R=5, Q=9. Vua không quy điểm. Với quân úp dùng kỳ vọng túi còn lại.
3. Lấy tối đa 12 cách gán danh tính nhất quán với thông tin đã biết, dùng cùng bộ mẫu cho mọi nước. Đánh giá vật chất sau nước và phản đòn tốt nhất một lượt của đối phương trong giới hạn. So điểm trung bình trên các vòng hoàn thành trọn vẹn. Nếu không đủ thời gian dùng lựa chọn hợp lệ tốt nhất từ vòng nông. Ưu tiên Hậu khi bot phong cấp, trừ khi có lựa chọn chiếu hết ngay.
4. Chạy trong Web Worker, mục tiêu 400ms, cắt sau 800ms hoặc sớm hơn theo giờ còn lại. Đính kèm gameId, revision. Bỏ kết quả cũ khi tái đấu, hết giờ hoặc thay đổi trạng thái. Nếu worker lỗi, chọn nước hợp lệ dự phòng. Không cần API AI trả tiền.
5. Test với số vòng và RNG cố định thay cho đồng hồ thật. Hai state kín khác nhau có cùng view phải sinh cùng quyết định khi cùng RNG và ngân sách. Không dùng Stockfish làm nguồn luật của biến thể.
