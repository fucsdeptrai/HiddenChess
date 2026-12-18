# 07 · Công sức, ngân sách, vận hành

## Ước tính từ từng ticket

| Mốc | Ticket | Giờ thêm | Giờ lũy kế | Điều kiện chuyển mốc |
|---|---|---:|---:|---|
| Nền tảng | T00 | 4–6 | 4–6 | Cài mới và CI chạy |
| Luật | T01–05 | 34–56 | 38–62 | Engine không phụ thuộc giao diện |
| Chơi chung | T06–08 | 24–38 | 62–100 | Hoàn tất ván và tải lại được |
| Bot | T09 | 10–17 | 72–117 | Bot chỉ thấy dữ liệu công khai |
| Online | T10–15 | 47–79 | 119–196 | Hai thiết bị đồng bộ và nối lại |
| Elo, skin | T16–17 | 18–31 | 137–227 | Kết quả chỉ ghi một lần |
| Kiểm thử, bàn giao | T18–19 | 15–26 | 152–253 | Có bằng chứng và đường quay lui |

Ước tính cho một người quen TypeScript có Codex hỗ trợ. Bản 0.3 ước lượng từ trên xuống 160–270 giờ. Bản này cộng từng việc, chưa đo năng suất thực. Dự phòng 20% và làm tròn lên thành **183–304 giờ**. Với 20 giờ/tuần cần khoảng 10–16 tuần, 40 giờ/tuần khoảng 5–8 tuần nếu làm tuần tự. Đo lại sau T05 và T08 theo giờ thực. Chưa tính chờ người thử hoặc phê duyệt dịch vụ.

| Khoản | Ngân sách dự kiến | Giả định |
|---|---|---|
| Tự làm local | 0đ phí máy chủ | Có máy và công cụ sẵn |
| Thuê theo ví dụ 200.000đ/giờ | 36,6–60,8 triệu đồng | Đã gồm dự phòng công, không phải báo giá |
| Hạ tầng thử online | Dự trù 0–300.000đ/tháng | Lưu lượng nhỏ, theo dõi chi phí thực trước khi tăng tải |
| Tên miền | Tùy chọn 300.000–500.000đ/năm | Xem cả giá gia hạn trước khi mua |
| Codex, đăng nhập ngoài, asset | Tính riêng theo tài khoản | Không giả định số lượt Codex vô hạn hoặc có sẵn khóa API |

Bot dùng tính toán cục bộ. Không phát sinh chi phí gọi mô hình cho từng nước. Với Cloudflare, dự kiến bắt đầu bằng Free và DO SQLite. Kiểm tra lại hạn mức và bảng giá tại ngày phát hành. Nếu chuyển Workers Paid, mức tối thiểu tham khảo 5 USD/tháng, còn phụ thuộc sử dụng và thuế. Khoản 300.000đ là mức dự trù, không phải trần tự động.

**Ước lượng tải mẫu.** 100 người/ngày × 3 lượt tham gia/người ÷ 2 = 150 ván online/ngày. Với 60 nửa nước và 20 lệnh phụ mỗi ván, khoảng 12.000 lệnh ứng dụng/ngày trước reconnect, chat và broadcast. Không quy đổi trực tiếp thành request tính phí. Đo số kết nối, sự kiện socket, thời gian DO hoạt động, CPU, số hàng D1 và dung lượng. Không ghi DB mỗi giây.

## Quy trình kỹ thuật

1. T00 tạo scripts pnpm dev, lint, typecheck, test, build. T07 thêm test:e2e. T10 thêm db:migrate:local, dev:api, dev:all. T18 thêm test:load:local. Đây là giao diện lệnh cần tạo, chưa có sẵn trong gói kế hoạch.
2. Tách local / staging / production. Dùng binding DB, ROOMS. Cấu hình APP_ORIGIN, AUTH_SECRET, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET và các cờ ENABLE_ONLINE, ENABLE_RANKED, ENABLE_CHAT. Chỉ đưa giá trị công khai vào biến VITE_. File mẫu không có giá trị thật. Không dùng database thật trong CI.
3. CI trên thay đổi gồm cài theo lockfile, typecheck, lint, unit, build, integration local, E2E. Lưu trace khi lỗi với dữ liệu giả. Trước release ghi mã commit, rulesVersion, phiên bản schema, cấu hình và người chịu trách nhiệm.
4. Khi có quyền triển khai, tạo staging riêng, áp migration bổ sung trước, cấu hình callback và domain, test hai thiết bị thật trên mạng khác nhau. Đo phản hồi nước đi p95 mục tiêu dưới 500ms trên mạng thử ổn định. Đo riêng thời gian mạng, server và render. Ghi điều kiện đo.
5. Sao lưu, kiểm tra phục hồi ở môi trường tách biệt, phát hành cho nhóm nhỏ. Mở giao hữu trước. Chỉ mở ranked khi R01–R06 đạt. Giữ phiên bản luật cũ cho ván đang chạy. Không đồng thời xóa cột DB và đưa code mới vào sử dụng.
6. Nếu lộ quân, sai giờ diện rộng hoặc ghi điểm sai, ngừng tạo ván liên quan, bảo toàn state và outbox, quay lại phiên bản tương thích, đối soát theo gameId trước khi mở lại. Không khôi phục DB mù làm mất ván mới. Theo dõi số settlement chờ quá 5 phút, tỷ lệ mất nối và lỗi command.
7. Dữ liệu vận hành tối thiểu gồm ID ván giả danh, phiên bản, chế độ, số nửa nước, thời lượng, lý do kết thúc và tái đấu. Không ghi chat, email, cookie, seed hoặc danh tính quân chưa lật. Trước khi mở công khai cần chốt thời hạn lưu, xử lý báo cáo chat, xóa tài khoản và chính sách riêng tư.

## Phiếu chơi thử

Ghi một dòng cho mỗi ván thật. Không biến mục tiêu khảo sát thành số liệu đã có.

| Mã | Thiết bị | Chế độ | Thời lượng | Nước lật Hậu đầu | Lỗi/nhầm lẫn | Chơi lại? | Ghi chú |
|---|---|---|---|---|---|---|---|
| P01 | | | | | | | |

Hỏi người chơi xem họ có đoán được cách đi của Joker b1 trước khi chạm, phân biệt được nước thật và nước vừa hoàn, hiểu ai nhận +15s và muốn chơi thêm vì lý do gì. Mười ván đủ để tìm hiểu vướng mắc ban đầu, chưa đủ để kết luận về cân bằng. Theo dõi riêng tỷ lệ thắng của Trắng, tỷ lệ thắng khi lật Hậu trước và tỷ lệ tái đấu theo mode. Không lấy tương quan làm quan hệ nhân quả.

## Tài liệu kỹ thuật để đối chiếu khi bắt đầu

- [Codex và AGENTS.md](https://developers.openai.com/codex/guides/agents-md/)
- [Cloudflare Durable Objects • thực hành triển khai](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/)
- [D1 • câu lệnh SQL và giao dịch](https://developers.cloudflare.com/d1/sql-api/sql-statements/)
- [D1 • batch](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [Cloudflare Workers • bảng giá](https://developers.cloudflare.com/workers/platform/pricing/)
- [Static Assets • tính phí](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)
