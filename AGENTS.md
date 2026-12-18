# Quy ước triển khai Cờ vua úp

- Đọc yêu cầu trực tiếp của chủ dự án, hướng dẫn repo, README, PROGRESS và mục tương ứng trong docs/05. Các đường dẫn tài liệu tính từ thư mục chứa bộ kế hoạch. Bám phạm vi ticket được giao. Ghi lại lựa chọn mới khi chưa có chỉ dẫn.
- Luật nằm ở docs/01, thiết kế ở docs/02. Hai PNG chỉ để tham khảo phong cách. Không sao chép trạng thái bàn cờ, chữ hoặc tọa độ từ ảnh. Quân úp mặc định là Joker A. Giữ tiếng Việt có dấu. Không chép tài sản thương hiệu bên ngoài.
- Kiểm tra git status, cấu trúc và lockfile trước khi sửa. Giữ thay đổi của người dùng. Nếu repo có nền tảng tương đương, dùng lại và ghi mapping. Không thay thế toàn bộ dự án đang hoạt động.
- Với repo trắng, dùng pnpm workspaces, TypeScript strict. Chốt phiên bản tương thích tại T00, ghi lockfile. Tách engine thuần khỏi UI, Worker, đồng hồ và mạng. Chỉ dùng thời gian và ngẫu nhiên được truyền vào. Dùng số nguyên ms.
- Mọi thay đổi hành vi cần test. Bug phải có ca hồi quy. Không bỏ qua test lỗi, không báo đạt nếu chưa chạy. Không ghi bí mật, danh tính quân úp, dữ liệu chat hay token vào log. Dùng môi trường local và tài khoản giả để kiểm thử.
- Sau mỗi ticket chạy các lệnh liên quan, cập nhật PROGRESS với kết quả và cách tái hiện. Với UI, kiểm tra bằng trình duyệt cả cảm ứng và desktop, lưu bằng chứng không chứa dữ liệu riêng. Không tự đánh dấu playtest người thật là đạt.
- Không tự tạo tài nguyên trả phí, phát hành production, xóa dữ liệu hoặc đẩy thay đổi lên remote nếu chưa được giao. Việc thiếu khóa production không cản trở việc viết adapter, chạy local và kiểm thử phần độc lập.
- Bàn giao ngắn bằng tiếng Việt gồm file đã sửa, kết quả lệnh, cách kiểm tra tay, rủi ro còn lại và ticket tiếp theo.
