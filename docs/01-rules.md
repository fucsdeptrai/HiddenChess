# 01 · Luật và phạm vi

## 1. Các chế độ

| Hành vi | Chung máy | Đấu máy | Online giao hữu | Online xếp hạng |
|---|---|---|---|---|
| Danh tính | Hai người tại chỗ | Khách hoặc tài khoản | Khách hoặc tài khoản | Hai tài khoản khác nhau |
| Chọn bên | Chủ máy | Chọn hoặc ngẫu nhiên | Ngẫu nhiên lúc bắt đầu | Ngẫu nhiên lúc bắt đầu |
| Clock | 1+0, 1+2, 2+1, 3+0, 3+2, 5+0, 10+0, 10+15, 30+0 | Như chung máy | Máy chủ | Máy chủ |
| Hoàn 1 nước | Hai người xác nhận | Tắt ở bản đầu | Đối phương duyệt | Tắt |
| Chat và emoji | Ẩn | Ẩn | Có | Có |
| Cầu hòa | Xác nhận tại chỗ | Bot đánh giá | Đối phương duyệt | Đối phương duyệt |
| Tặng 15 giây | Cho bên còn lại theo người thao tác | Cho bot | Có | Có |
| Tái đấu | Cả hai xác nhận | Ngay | Hai bên đồng ý | Hai bên xác nhận lại xếp hạng |
| Điểm Elo | Không | Không | Không | Có |

**Phạm vi đã yêu cầu.** Ba cách chơi, mã mời, tài khoản, avatar, nền, đồng hồ, chat chữ và emoji, Elo, âm thanh thường và chiếu, tái đấu, cầu hòa, hoàn một nước, cộng giờ. Style 1, Joker A mặc định, B–F mở khóa được.

**Phiên bản luật.** Ván mới dùng `up-3`, thêm nước Tốt đã lộ mặt tiến hai ô từ hàng nhà. Ván đã tạo giữ luật theo phiên bản của ván. `up-2` có nhập thành và bắt Tốt qua đường. Kinh tế dùng `economyVersion=1`.

**Ghép trận nhanh.** Ghép người cùng chế độ và thời lượng. Xếp hạng yêu cầu đăng nhập. Khi hết 5 giây chờ, hệ thống ghép một hồ sơ có nhãn Bot và bắt đầu ván. Bot ghép nhanh có Elo cố định 1200. Chỉ ván xếp hạng cập nhật Elo người chơi. Ván bot không tăng tiến độ mở khóa.

**Để sau.** Giải đấu, xem trực tiếp, chat riêng, mua vật phẩm, AI nhiều cấp độ, ứng dụng native. Không thiết kế cửa hàng vào luồng chơi.

## 2. Khởi tạo và một lượt

1. Bàn a1–h8. Trắng ở hàng 1–2, đi về hàng 8. Đen ở 8–7, đi về 1. Vua ngửa ở e1/e8. Vai trò hàng đáy theo cột a–h là Xe, Mã, Tượng, Hậu, Vua, Tượng, Mã, Xe. Hàng kế là Tốt.
2. Mỗi bên xáo độc lập túi Q,R,R,B,B,N,N,P×8 theo Fisher–Yates, lấy số nguyên đều bằng nguồn ngẫu nhiên mật mã khi chơi thật. Phân vào 15 ô theo thứ tự cố định. ID theo ô gốc hoặc ngẫu nhiên độc lập. Không xáo lại khi kết nối lại, tải trang, lật hay hoàn nước.
3. Người chơi chỉ thấy màu, ô, mặt úp, vai trò ban đầu và các quân công khai. Trước khi lật, Xe đi thẳng, Tượng chéo, Hậu cả hai, Mã nhảy chữ L, Tốt tiến và ăn chéo, Vua đi một ô. Quân trượt dừng ở vật cản đầu tiên. Không đi vào ô quân mình. Vua không bao giờ bị bắt.
4. Tính ô bị tấn công riêng với nước hợp lệ. Tốt khống chế hai ô chéo phía trước kể cả ô trống. Vua khống chế ô kề. Quân bị ghim vẫn khống chế ô theo hình học. Cấm hai Vua kề nhau. Không gọi đệ quy legalMoves để kiểm tra chiếu.
5. Kiểm tra người chơi, lượt, giờ và đường đi. Mô phỏng bắt quân, di chuyển rồi xét an toàn Vua mình. Kiểm tra này chỉ cần vị trí, vật cản và vai trò công khai của địch. Nếu sai, không phát sự kiện lật hoặc thay đổi bàn. Thời gian thực vẫn trôi.
6. Nước hợp lệ mới ghi nhận quân bị bắt và lật quân vừa đi nếu còn úp. Ví dụ b1→c3 đi như Mã, lật ra Xe. Từ lúc đó khống chế theo Xe ngay. Danh tính của quân bị bắt khi còn úp chỉ hiện cho bên bắt. Bên kia thấy lá Joker. Ở ván chơi chung màn hình, cả hai bên thấy lá Joker cho quân bị bắt khi còn úp. Kiểm tra phong cấp trước khi xét chiếu.
7. Hoàn tất nước, chuyển đồng hồ, sinh nước hợp lệ cho đối phương, xét kết quả rồi ghi lịch sử. Dùng ký pháp dễ hiểu như “b1–c3 · lật Xe +”, “e4×d5 · bắt Mã”, “a7–a8=Hậu”. Lưu dữ liệu cấu trúc, UI tự dịch. Dấu + là chiếu, # là chiếu hết.

## 3. Tốt và trường hợp đặc biệt

- Nhập thành bằng cách đi Vua hai ô về phía quân gốc ở góc còn úp và có vai trò Xe. Vua chưa từng đi, đường phải trống và Vua không được đang bị chiếu, đi qua hay đáp vào ô bị khống chế. Quân góc chuyển đến ô Vua vừa đi qua rồi lật ngay. Nếu lật ra Tốt, quân đó vẫn là Tốt ở hàng nhà.
- Bắt Tốt qua đường chỉ ở lượt kế tiếp sau nước tiến hai ô theo vai trò Tốt mà quân vừa đi hiện công khai là Tốt. Đi chéo đến ô Tốt đối phương vừa đi qua và lấy quân đó khỏi ô nó đang đứng. Nước bắt không được để Vua mình bị chiếu.

- Tốt được tiến hai ô từ hàng 2 của Trắng hoặc 7 của Đen nếu cả hai ô trống. Từ `up-3`, Tốt đã lộ mặt ở hàng 1 của Trắng hoặc hàng 8 của Đen cũng được tiến hai ô theo cùng điều kiện, kể cả Tốt vừa lật sau nhập thành. Sau nước này, đối phương được bắt qua đường nếu đủ điều kiện. Không ăn thẳng, không tiến lùi. Hai Tượng cùng màu ô được phép.
- Quân úp từ hàng cuối nhà có thể đi như Xe tới hàng phong cấp và lật ra Tốt. Phải cho chọn Q/R/B/N ngay. Không hỏi người chơi trước nước để tránh tiết lộ danh tính.
- Tốt đã ngửa hoặc quân úp lật ra Tốt khi tới hàng phong cấp vẫn hiện là Tốt ngửa trong lúc chọn. Bảng chọn bốn quân mở tại ô đích và kéo dài vào trong bàn. Quân vừa lật đã công khai, không hủy hoặc xin hoàn trong lúc chọn. Giữ giờ bên đi chạy, lưu trạng thái dở dang qua reconnect. Chỉ nhận promote đúng chủ thể, đầu hàng hoặc hết giờ. Chọn xong mới tính chiếu và kết thúc lượt. Lưu loại gốc và loại sau phong cấp riêng.
- Tình huống kiểm tra quan trọng: quân úp đi theo vai trò Hậu đến một ô trông như đang chiếu, nhưng lật ra Mã không chiếu. Không phát âm báo giả. Trường hợp ngược lại phải báo chiếu.

## 4. Kết quả, yêu cầu và tái đấu

- Trắng đi trước. Trong ván online và tái đấu, Trắng có 10 giây tính từ lúc ván được tạo. Ván local mới có màn chọn chế độ, bên cầm và thời gian trước khi vào bàn. Sau khi xác nhận thiết lập, Trắng đi trực tiếp để tạo ván. Khi chọn cầm Đen đấu máy, bot đi nước Trắng đầu tiên. Đen có 10 giây tính từ khi Trắng hoàn tất lượt đầu. Nước đi hợp lệ đầu tiên kích hoạt đồng hồ chính của bên vừa đi. Nếu cần phong cấp, đồng hồ chính chạy trong lúc chọn. Giờ chờ nước đầu không trừ vào giờ chính và không được gia hạn bằng +15 giây. Chạm hạn mà chưa đi thì hủy ván, không tính thắng thua hay Elo.

- Máy chủ xét hết giờ trước mọi lệnh mới, kể cả đúng thời điểm chạm 0. Hết giờ hoặc đầu hàng là thua theo MVP. Nếu vừa hoàn thành một nước, ưu tiên chiếu hết, sau đó hết nước không chiếu, sau đó các điều kiện hòa tự động. Khóa kết quả đúng một lần.
- Đề xuất thêm hòa khi chỉ còn hai Vua, cùng thế xuất hiện ba lần hoặc 100 nửa nước không có bắt quân, đi Tốt hay lật mới. Khóa thế gồm bên đi, vị trí, màu và loại hiệu lực, cờ úp kèm vai trò, bỏ ID, thời gian và skin. Đếm thế đầu tiên. Hoàn nước phải hoàn tác bộ đếm. Không suy rộng luật thiếu lực khi còn quân úp.
- Cầu hòa khi ván đang ACTIVE. Chỉ một đề nghị đang chờ cho toàn bàn. Đối phương đồng ý thì hòa, từ chối hoặc có nước mới thì hủy. Có thể rút lời đề nghị. Giờ không dừng. Sau từ chối đợi thêm một nước của mỗi bên mới được gửi lại. Bot chỉ nhận nếu đánh giá công khai gần cân bằng sau 40 nửa nước, ví dụ chênh lệch ≤0,5 Tốt.
- Hoàn đúng một nửa nước do người vừa đi yêu cầu, trước khi bên kia đi. Duyệt theo offerId và ply. Khôi phục bàn, lượt, quân đã bắt, phong cấp và trạng thái úp từ ảnh trước nước, giữ đúng danh tính đã phân. Không hoàn giây đã dùng, không thu hồi thời gian tặng, không giảm số phiên bản. Ghi sự kiện rút nước trong nhật ký, loại nước khỏi lịch sử đang hiệu lực. Thông tin người chơi đã thấy trước khi hoàn nước vẫn có thể ảnh hưởng đến ván.
- +15s cộng đúng 15.000 ms cho đối thủ, không chuyển lượt, không trừ giờ người tặng, không hủy đề nghị. Một thao tác có một ID. Chống chạm đúp trong 500 ms. Chung máy đặt nút bên cả hai đồng hồ, ghi rõ bên nhận. Không tặng khi đã kết thúc.
- Tái đấu cấp gameId mới trong cùng phòng, đổi màu, xáo lại, đặt đồng hồ ban đầu, xóa chat/đề nghị của ván trước. Giữ tùy chỉnh, không xóa kết quả cũ. Nếu một người rời phòng, thông báo và cho người còn lại về sảnh.
- Sau khi ván có kết quả, **Xem lại** mở nhật ký các nước đã hoàn tất. Chọn một nước hoặc dùng nút tua để đổi thế. Có thể thử nước hợp lệ cho cả hai bên trên bàn phân tích. Nước thử chỉ tồn tại trong phiên phân tích, còn kết quả và nhật ký giữ nguyên. Bàn phân tích lấy mẫu ngẫu nhiên cho quân có danh tính chưa được phép xem, dựa trên số quân còn lại của mỗi bên.
