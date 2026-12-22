# 02 · Giao diện và bộ quân

## 1. Quyết định hình ảnh

Dùng design/mobile.png làm mẫu bố cục Style 1. **Thay mọi dấu hỏi bằng Joker A** ở góc trái trên của design/skins.png. Giữ thứ tự từ trái sang phải A B C / D E F. Hai ảnh là mẫu hướng mỹ thuật, không phải sprite sheet. Tự dựng SVG vector nguyên bản cho từng màu, không cắt ảnh thành texture, không ghi cứng tên Minh Khang, Elo hay nước đi trong ảnh.

| Token đề xuất | Giá trị | Công dụng |
|---|---|---|
| bg / surface | #18191D / #25262C | Nền, bảng điều khiển |
| text / muted | #FAFAFC / #D5D6E0 | Chữ chính, phụ |
| light / dark | #F2EDDE / #7892B2 | Hai màu bàn |
| accent / onAccent | #C997FF / #19121F | Đồng hồ đang chạy, nút xác nhận |
| danger / last | #FF8585 / #F5D55D | Báo hết giờ, nước vừa đi |
| Font | system-ui, số tabular | Tiếng Việt rõ, đồng hồ không nhảy ngang |

Bội số khoảng cách 4px, lề 12–16px, điều khiển chạm tối thiểu 44px trừ ô cờ phụ thuộc chiều rộng. Ưu tiên bàn vuông không cuộn ngang. Trên 360px cho bàn rộng tới sát mép, tọa độ bên trong. Kiểm tra ô nhỏ nhất 320px. Đảm bảo tương phản chữ thường 4,5:1 theo mục tiêu thiết kế, không chỉ dùng màu để báo lượt hay chiếu.

## 2. Màn hình và trạng thái

| Màn hình | Thành phần và thao tác | Trạng thái cần xử lý |
|---|---|---|
| / | Tiếp tục ván, đấu máy, chơi chung, tạo bàn, nhập mã, hồ sơ, luật | Không có ván thì ẩn tiếp tục. Xác nhận trước khi bỏ ván local đang chơi |
| /setup | Chế độ (biểu tượng, đấu máy dùng đầu robot), bên cầm (quân Trắng/Đen/ngẫu nhiên), mốc phút + giây (Siêu chớp 🚀 1+0, 1+2, 2+1 · Chớp ⚡ 3+0, 3+2, 5+0 · Nhanh ⏱ 10+0, 10+15, 30+0), nút bắt đầu | Mặc định 5+0; giây cộng vào đồng hồ sau mỗi nước hoàn tất. Đấu máy ghi rõ độ khó. Tắt xếp hạng khi chưa đăng nhập |
| /join | Dán mã, chuyển chữ hoa, bỏ khoảng trắng | Báo sai, hết hạn, đầy bàn. Không lộ danh tính người trong phòng khi nhập sai |
| /room/:code | Sao chép mã, chia sẻ link, hai ghế, lựa chọn tính điểm, sẵn sàng | Đổi cấu hình hủy sẵn sàng. Hiện rõ ai chưa đồng ý. Không tự bắt đầu khi vừa mở link |
| /game/:id | Bàn, hai đồng hồ, lịch sử, thanh hành động, chat | Chờ, đến lượt, chiếu, phong cấp, kết nối lại, đề nghị, đã kết thúc |
| Ván đang chơi | Thẻ thế cờ dưới hồ sơ cho giao hữu, xếp hạng, đấu máy và chơi chung máy. Cuộn ngang, vuốt hoặc kéo khi có nhiều thẻ | Chọn thẻ để vào đúng ván. Đồng hồ tiếp tục chạy khi chuyển ván |
| Kết quả | Lý do thắng/hòa, Elo trước và sau, skin mới, tái đấu, về sảnh | Nếu đang ghi Elo hiển thị đang cập nhật. Tải lại không tặng lần hai |
| /account | Đăng nhập, thẻ tên có avatar, tổng số ván, tỉ lệ thắng, Elo, biểu đồ biến động theo thứ tự ván, lịch sử ván đấu, đăng xuất | Giữ mã mời qua đăng nhập. Khách chơi ngay. Lỗi mạng cho thử lại. Mỗi ván ghi rõ Thắng/Thua/Hòa kèm màu, thời gian dạng `phút+giây`; ván không đổi Elo bỏ dòng Elo. Biểu đồ có chấm tròn kèm tooltip, mốc dọc tròn và hai nút khoảng thời gian trong chung khung |
| /collection | Sáu cặp skin, thanh tiến độ, xem thử, trang bị, nền | Xem trước cả hai màu trên hai loại ô. Không cho trang bị khi khóa |
| /settings | Âm lượng, tắt chat, giảm chuyển động, nền, tự xoay bàn local | Áp dụng ngay, duy trì sau tải lại |
| /rules | Một ví dụ b1–c3, quy tắc quân úp, phong cấp, yêu cầu hoàn, Elo | Mở bằng ngăn phụ, không dừng giờ |
| /leaderboard | Chọn Siêu chớp/Chớp/Nhanh kèm icon giống trang chủ, mô tả một dòng kèm số kỳ thủ, chú thích dữ liệu mô phỏng nằm trong icon ⓘ, tìm theo tên không phân biệt dấu cùng hàng với nút lọc Elo đổi màu khi đang lọc; bảng tối đa khoảng 980 px có cột Số ván và Tỉ lệ thắng, tiêu đề cột đầu là #, hiệu ứng hover từng hàng, cả trang cuộn với tiêu đề cột dính và thanh cuộn dày dễ kéo; hàng của mình luôn ghim ở đáy bảng, bấm hàng ghim để nhảy tới dòng của mình và làm nổi dòng đó; người ngoài top 500 được ghim ở chân bảng; danh sách có padding đáy để hàng ghim không che dòng cuối. Trên điện thoại bỏ khung thẻ ngoài, lề ngang 12 px, ẩn hai cột phụ và đủ ít nhất 8 kỳ thủ trên màn 390×844 | Không có dữ liệu khu vực, mùa giải hay thay đổi hạng nên chưa có các cột/bộ lọc đó. Đang tải, lỗi mạng, không có kết quả khớp và khách không thấy hàng ghim. Bấm hàng ghim khi đang lọc sẽ bỏ lọc rồi nhảy tới hạng của mình |

Ở sảnh, Ghép trận nhanh là nút chính màu tím đặc, Tạo bàn là nút phụ viền mảnh. Bỏ khối minh họa bên phải và họa tiết bàn cờ ở góc thẻ chính; dòng tóm tắt cấu hình đang chọn (chế độ, thể loại thời gian và thời gian chờ ước tính) nằm ngay dưới nút Ghép trận nhanh dưới dạng chữ nhỏ màu xám, không khung viền hay nền để không giống một nút. Nút đổi ngôn ngữ nằm trong thẻ hồ sơ thay vì cạnh Cách chơi; chữ phụ dùng tông sáng hơn. Tab chế độ đang chọn chỉ tô nền tím, không viền; mốc thời gian đang chọn dùng viền tím kèm nền tím nhạt để phân cấp. Mốc thời gian ghi thống nhất dạng `phút+giây` kèm chú thích `1+2 = 1 phút, cộng 2 giây mỗi nước` có khoảng thở trên dưới. Mục đấu máy ghi “Luyện tập với bot”. Dòng hồ sơ tách hai dòng: thể loại · Elo theo nhóm thời gian đang chọn (Siêu chớp/Chớp/Nhanh) và số ván đã chơi.

## 3. Bàn đang chơi

- Màn ván đấu dùng theme tối và vừa một viewport. Mobile có header 48 px, hàng đối thủ, bàn vuông, hàng người chơi, dải nước đi ngang và thanh thao tác 56 px. Bàn dùng hết chiều ngang nếu đủ chỗ và tự thu theo chiều cao khả dụng. Từ 1024 px, bàn ở trái và cột phải 360 px cao bằng bàn, lần lượt chứa đối thủ, lịch sử có thể cuộn riêng, thao tác và người chơi.
- Header có nút về sảnh, thông tin ván và nút Chat khi có hỗ trợ trên mobile. Desktop đặt Chat cạnh tab Nước đi. Chấm tím báo tin mới. Chat mobile thay dải nước đi bằng vùng chat cuộn riêng và thu bàn khi mở bàn phím. Bàn mời có nút sao chép liên kết ở header.
- Hàng người chơi có avatar, tên, Elo nếu có, đồng hồ ở phải và nút +15s khi khả dụng. Đồng hồ bên tới lượt dùng nền tím, dưới 10 giây hiển thị phần mười. Quân đã ăn nằm dưới tên từng người chơi ở cả mobile lẫn desktop, không còn dải dọc mép trái bàn. Quân chưa biết danh tính dùng mặt nạ của bộ đang chọn và nhãn đọc màn hình là quân úp. Quân đã ăn cùng loại dùng một biểu tượng kèm số đếm.
- Tọa độ nhỏ ở góc ô dùng màu ô đối diện và đảo cùng hướng bàn, dữ liệu vẫn a1–h8. Chọn Joker hiện “Đang đi như…” ở hàng người chơi, còn đích đi hợp lệ và hộp phong cấp ở trên bàn. Kéo thả, bàn phím và nước đi trước giữ cách dùng hiện có. Hủy nước đi trước bằng cách chạm bàn hoặc bấm Bỏ nước đi trước.
- Thanh thao tác có icon và nhãn Xin đi lại, Cầu hòa, Đầu hàng. Hai thao tác sau xác nhận ngay trong thanh. Đề nghị đến hiện nút Từ chối và Đồng ý dưới lịch sử. Khi mất mạng, khóa gửi nước đi và hiện trạng thái đang nối lại. Dải lịch sử tự cuộn tới nước đang chọn và mờ ở mép còn cuộn được.
- Khi ván kết thúc, cửa sổ kết quả tự mở với lớp phủ nhạt để vẫn thấy thế cờ, cúp thắng hoặc vua bạc, hiệu ứng xuất hiện, tỉ số, lý do và thay đổi Elo với ván xếp hạng. Nút × không viền, chỉ hiện viền tím khi được chọn bằng bàn phím. Sau khi đóng, kết quả và các nút nằm ở cột phải. Đối thủ mới là nút chính của ván online, Bàn mới dùng cho ván local. Tái đấu và Xem lại dùng nền tối viền mảnh. Xem lại dùng chung bố cục với lúc chơi: cùng danh sách nước đi nhiều dòng, thanh điều hướng ở dưới và nước đang xem tô nền tím. Trong Xem lại, hàng kết quả "Bạn thua · 0–1 · Đầu hàng" thay hàng thao tác, kèm nút chính Đối thủ mới và nút phụ Tái đấu; thoát bằng nút quay lại trên header. Phím ← → tua nước đi trong ván, lịch sử và Xem lại. Dải lịch sử dùng thanh cuộn mảnh màu tối trên desktop.
- Quân trượt 100 ms hoặc hạ xuống trong 60 ms khi thả. Cú lật thường gồm hai nửa 40 ms và đổi mặt ở giữa. Quân bị bắt thu nhỏ trong 100 ms. Vua bị chiếu sáng lên trong 300 ms. Online cho di chuyển tạm sau khi gửi lệnh và lật ngay khi máy chủ xác nhận. Queen Strike bỏ qua nhịp di chuyển nếu quân đã tới ô đích qua bản xem tạm. Nếu lệnh bị từ chối, hiển thị lại thế cờ đã xác nhận. Không trì hoãn lượt vì hiệu ứng. Khi bật giảm chuyển động chỉ cập nhật trạng thái và phát âm theo cài đặt. Mỗi nước phát tối đa một âm. Dùng Web Audio sau thao tác đầu, không phát lại lúc tải lịch sử.

## 4. Tài sản và tiến độ mở khóa

| ID | Tên | Hình | Mốc đề xuất |
|---|---|---|---|
| A joker | Joker | Mũ hề ba chóp tròn, thân hình thoi, đế hai tầng | Có sẵn cho mọi người |
| B shadow | Shadow | Áo choàng, hai mắt tím | Hoàn tất 5 ván |
| C phantom | Phantom | Bóng mờ, đường sương, đế sắc | Hoàn tất 10 ván |
| D hybrid | Hybrid | Đầu Mã, thành Xe, vạch Tượng | Hoàn tất 15 ván |
| E masquerade | Masquerade | Mặt nạ trên thân Tốt | Hoàn tất 20 ván |
| F mystery | Mystery | Khối đứng, sao bốn cánh | Hoàn tất 25 ván |

- Kiểm kê 12 SVG quân thật và 12 SVG quân úp. viewBox 0 0 48 48, đế cùng cao độ, giữ khoảng thở 3px. Kiểm tra 32/44/64px và bàn đầy 30 Joker. Riêng D tránh nhầm với Mã bằng huy hiệu úp. C giữ tương phản đủ khi giảm độ mờ. Mỗi skin thay cả hai phe trên thiết bị người chọn.
- Mốc mở skin đếm ván xếp hạng đã chốt Elo, gồm cả ván xếp hạng ghép với bot. Skin đã mở được giữ khi đổi điều kiện hoặc tụt Elo. Mỗi skin được trao một lần.
- Cấu hình khởi đầu 6 avatar động vật và 3 nền (than, xanh đêm, xám). Tài khoản có thể tải ảnh cá nhân để dùng ở sảnh và bảng xếp hạng. Nền chỉ ở ngoài bàn. Tất cả mỹ phẩm không sửa luật, đồng hồ hay dữ liệu đối phương. Ghi nguồn và giấy phép cho tài sản ngoài dự án.
