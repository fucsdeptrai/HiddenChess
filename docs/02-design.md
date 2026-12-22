# 02 · Giao diện và bộ quân

## 1. Quyết định hình ảnh

Dùng design/mobile.png làm mẫu bố cục Style 1. **Thay mọi dấu hỏi bằng Joker A** ở góc trái trên của design/skins.png. Giữ thứ tự từ trái sang phải A B C / D E F. Hai ảnh là mẫu hướng mỹ thuật, không phải sprite sheet. Tự dựng SVG vector nguyên bản cho từng màu, không cắt ảnh thành texture, không ghi cứng tên Minh Khang, Elo hay nước đi trong ảnh.

| Token đề xuất | Giá trị | Công dụng |
|---|---|---|
| bg / surface | #18191D / #25262C | Nền, bảng điều khiển |
| text / muted | #FAFAFC / #C2C4CD | Chữ chính, phụ |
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
| /account | Đăng nhập, tên, avatar, Elo, số ván, đăng xuất | Giữ mã mời qua đăng nhập. Khách chơi ngay. Lỗi mạng cho thử lại |
| /collection | Sáu cặp skin, thanh tiến độ, xem thử, trang bị, nền | Xem trước cả hai màu trên hai loại ô. Không cho trang bị khi khóa |
| /settings | Âm lượng, tắt chat, giảm chuyển động, nền, tự xoay bàn local | Áp dụng ngay, duy trì sau tải lại |
| /rules | Một ví dụ b1–c3, quy tắc quân úp, phong cấp, yêu cầu hoàn, Elo | Mở bằng ngăn phụ, không dừng giờ |

## 3. Bàn đang chơi

- Mobile xếp dọc. Thanh đầu ghi Giao hữu hoặc Xếp hạng, thời gian và mã phòng. Tiếp theo là đối thủ, +15s, đồng hồ, bàn 8×8, thông tin mình, lịch sử cuộn ngang, Cầu hòa / Hoàn 1 nước / Chat / Đầu hàng. Chat đóng mặc định có số chưa đọc. Nếu màn hình thấp, thu gọn lịch sử trước khi giảm bàn. Không để bàn phím che ô nhập.
- Từ 1024px, chat mở dưới lịch sử nước đi trong cột bên phải. Trên màn hình hẹp hơn, nút Chat mở ngăn ở đáy màn hình, có nút Đóng chat và danh sách tin cuộn riêng. Bàn phím xuất hiện khi chạm ô nhập. Giới hạn bàn theo chiều cao khả dụng. Đen ở dưới thì đảo cả tọa độ và thứ tự hiển thị, dữ liệu vẫn a1–h8. Không đảo ký hiệu chữ trên quân.
- Chạm Joker ở b1 hiện “Đang đi như Mã”, chấm đích hợp lệ, viền quanh ô có thể bắt. Chạm lại để hủy, chọn quân khác để đổi. Kéo thả hiện quân bay theo con trỏ, thả đúng ô thì đi, thả sai thì bỏ. Hỗ trợ phím mũi tên, Enter và Escape. Khi chưa đến lượt, chạm hoặc kéo quân của mình để xếp một nước đi trước; nước này tự gửi khi tới lượt nếu còn hợp lệ, nếu không thì bỏ và báo. Nhấp chuột trái, nhấp chuột phải hoặc chạm vào bàn để hủy nước đã xếp. Có thể dùng nút “Bỏ nước đi trước”. Trên desktop, các quân đã ăn nằm dọc mép trái bàn, ngang đầu bàn của bên bắt. Trên điện thoại, chúng nằm cạnh tên người chơi. Mỗi loại quân dùng một biểu tượng và có số đếm khi xuất hiện từ hai lần. Khi bên xem chưa biết danh tính của quân bị bắt lúc còn úp, biểu tượng dùng mặt nạ theo skin đang trang bị và nhãn đọc màn hình gọi là quân úp.
- Đồng hồ bên đi có màu tím và biểu tượng lượt. Dưới 10 giây hiện phần mười giây. +15s phát phản hồi ngắn “Đã tặng Đen 15 giây” sau xác nhận máy chủ. Không lấy mã phòng làm mật khẩu tài khoản.
- Đề nghị dùng thanh dưới bàn với người gửi và nút Từ chối / Đồng ý. Không che ô. Nút hoàn vô hiệu kèm lý do nếu không hợp lệ. Đầu hàng có xác nhận. Khi mất mạng khóa nước đi, vẫn hiển thị đồng hồ ước tính và trạng thái đang nối lại.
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
