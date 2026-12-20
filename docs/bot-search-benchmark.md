# Benchmark đối đầu bot MaskChess

Mỗi cặp chơi 100 ván. Hai bot đổi màu trên cùng 25 seed cho mỗi chế độ ngân sách. Mỗi lượt được cấp 600 bước kiểm tra hoặc 75 ms. Giới hạn mỗi ván là 200 nửa nước. Mỗi chế độ dùng cùng seed cho cả hai màu. Cặp Adaptive dùng các nhóm seed bắt đầu tại 16, 29, 41, 54 và 60 với số seed lần lượt là 6, 6, 6, 6 và 1. Các cặp còn lại dùng seed 16–40.

Để chạy một cặp, dùng `HC_BOT_FIRST_SEED=16 HC_BOT_ARENA=25 HC_BOT_ENTRANTS='Deep Scout,Deep Scout Q' pnpm exec vitest run packages/bot/src/bot.arena.test.ts`. Thêm `HC_BOT_MOVE_MS=75` để chuyển sang đo theo thời gian.

Các tiến trình chạy đồng thời trên cùng máy local. Ngân sách thời gian được kiểm tra trước khi duyệt bước kế tiếp nên một thao tác đang chạy có thể vượt hạn. P95 là thời gian chọn lệnh và có thể tăng khi các tiến trình tranh tài nguyên.

## Nhận xét về các engine

| Engine | Cách chọn nước | Nhận xét từ benchmark |
| --- | --- | --- |
| Scout | Minimax với độ sâu tối đa 2. | Là mốc so sánh gọn cho ngân sách ngắn. Khi cấp nhiều bước hơn, Scout thường dừng ở độ sâu 2 theo thiết kế. |
| Ordered Scout | Scout với sắp xếp nước đáp theo giá trị quân bắt được và ưu tiên nhẹ nước lật quân. | Dẫn Scout ở lượt 75 ms. Ở độ sâu 2, mỗi nước gốc chỉ xét một tầng nước đáp, nên cơ hội cắt nhánh còn hạn chế. |
| Deep Scout | Sắp xếp nước và tìm sâu dần tới độ sâu 4, giữ kết quả vòng hoàn chỉnh gần nhất. | Lợi thế rõ khi được cấp 600 bước. Ở 75 ms, nhiều lượt chỉ hoàn tất độ sâu 1 hoặc 2. |
| Deep Scout TT | Deep Scout với bảng lưu điểm chính xác, dùng trạng thái lặp và danh tính quân trong mẫu làm một phần khóa. | Không trúng lần nào trong 162.089 lần tra. Chi phí lập khóa vẫn phát sinh, còn cách lưu hiện tại chưa tái sử dụng được kết quả trong bộ vị trí này. |
| Deep Scout Q | Deep Scout với tối đa hai nửa nước mở rộng để xét bắt quân hoặc thoát chiếu ở cuối nhánh. | Dẫn nhẹ ở cả hai ngân sách dù hoàn tất ít vòng sâu 3–4 hơn. Đây là biến thể cho thấy giá trị của việc xét tiếp các nước chiến thuật ở lá. |
| Deep Scout PVS | Tìm đủ cửa sổ cho nước đầu, dò cửa sổ hẹp cho các nước tiếp theo rồi tìm lại khi cần. | Hòa điểm ở 75 ms và thua ở 600 bước. Ở 600 bước, số lượt hoàn tất độ sâu từ 3 giảm từ 923 xuống 636. |
| Adaptive Scout | Xét xác suất nông khi còn nhiều quân úp, dùng Hybrid trong một số thế trung cuộc và tìm sâu tới 4 khi bàn cờ thưa. | Hạ chi phí tìm kiếm ở nhiều lượt nhưng mất điểm rõ. Benchmark gộp cả ba chính sách, nên chưa xác định riêng tác động của từng chính sách. |
| Hybrid Scout | Liệt kê kết quả lật ở nước gốc, rồi xét nước đáp trên một mẫu quân úp. | Thua rõ ở cả hai ngân sách. Phân bố ở nước gốc mới giải quyết một phần bất định, vì nước đáp vẫn phụ thuộc vào mẫu. |
| Oracle và Deep Oracle | Expectiminimax với tối đa năm ứng viên gốc. Oracle tìm tới độ sâu 2, Deep Oracle thử thêm độ sâu 3. | Deep Oracle duyệt khoảng gấp đôi số nút quyết định trong cặp đối đầu và hai bản chia đều điểm sau 100 ván. Nhiều ván kết thúc do lặp thế. |

## Nhận xét từng cặp đấu

Điểm dưới đây thuộc về bot ở cột **Bot được tính điểm**. Một ván thắng được 1 điểm và một ván hòa được 0,5 điểm. Mỗi ô tính trên 50 ván.

| Cặp đấu | Bot được tính điểm | 600 bước | 75 ms | Nhận xét |
| --- | --- | ---: | ---: | --- |
| Scout – Deep Scout | Deep Scout | 34 | 24 | Deep Scout dẫn 27–9 về số ván thắng ở 600 bước. Ở 75 ms, Scout thắng 15 ván và Deep Scout thắng 13. Cặp này thay đổi cả thứ tự nước lẫn độ sâu. |
| Scout – Ordered Scout | Ordered Scout | 25 | 30 | Sắp xếp nước cân bằng ở 600 bước và dẫn 19–9 về số thắng ở 75 ms. Cả hai có cùng trần độ sâu, nên cặp này kiểm tra riêng tác động của thứ tự nước. |
| Ordered Scout – Deep Scout | Deep Scout | 34 | 25 | Khi đã dùng cùng cách sắp xếp nước, phần tìm sâu dần vẫn tạo cách biệt 18 ván thắng ở 600 bước. Hai bot cùng thắng 15 ván ở 75 ms. |
| Oracle – Deep Oracle | Deep Oracle | 25,5 | 24,5 | Deep Oracle hoàn tất độ sâu 3 ở 237/2.102 lượt tại 600 bước và 117/2.007 lượt tại 75 ms. Cặp này hòa 74 ván. Độ sâu bổ sung đổi hướng lợi thế giữa hai ngân sách và kết thúc với tỷ số gộp 50–50. |
| Deep Scout – Deep Scout TT | Deep Scout TT | 25 | 26 | Ở 600 bước, hai bot có cùng số nút, cùng phân bố độ sâu và cùng kết quả. Với tỷ lệ trúng bằng 0, chênh lệch một điểm ở 75 ms chưa có bằng chứng để quy cho bảng TT. |
| Deep Scout – Deep Scout Q | Deep Scout Q | 26,5 | 28 | Q thắng nhiều hơn 3 ván ở 600 bước và 6 ván ở 75 ms. Ở chế độ 75 ms, p95 là 101 ms cho Q và 99 ms cho Deep Scout trong cặp này. |
| Deep Scout – Deep Scout PVS | Deep Scout PVS | 17,5 | 25 | PVS thua 12–27 về số thắng ở 600 bước rồi hòa điểm ở 75 ms. Bộ đo hiện có cho biết số vòng hoàn thành giảm, nhưng chưa đếm số lần tìm lại sau khi dò cửa sổ hẹp. |
| Deep Scout – Adaptive Scout | Adaptive Scout | 11,5 | 13 | Ở 600 bước, Adaptive hoàn tất độ sâu 1 ở 444 lượt và độ sâu 4 ở 8 lượt. Deep Scout đạt độ sâu 4 ở 99 lượt. Kết quả cho thấy bộ ngưỡng thích ứng hiện tại chưa cân bằng được chiều sâu với độ bất định. |
| Deep Scout – Hybrid Scout | Hybrid Scout | 11,5 | 10 | Hybrid chỉ thắng 5 ván ở mỗi ngân sách, trong khi Deep Scout thắng 32 và 35 ván. Kết quả áp dụng cho mô hình xét xác suất ở gốc và một mẫu cho nước đáp. |

### Kết luận kỹ thuật

Deep Scout là đối chứng cho ngân sách bước, Scout là cấu hình nhẹ và Oracle là nhánh thử nghiệm xác suất. Quiescence cho kết quả tích cực nhất trong các biến thể của Deep Scout, với lợi thế gộp 54,5–45,5. Với Adaptive, dữ liệu hiện tại gợi ý kiểm tra riêng từng lựa chọn khai cuộc, trung cuộc và tàn cuộc để xác định nơi bị mất điểm.

Mỗi chế độ dùng 25 seed theo cặp đổi màu. Hai ngân sách của cùng cặp dùng lại seed, nên điểm gộp mô tả kết quả qua hai điều kiện chạy. Cặp Adaptive dùng bộ seed khác các cặp còn lại. Chênh lệch nhỏ cần được kiểm tra trên seed mới, đặc biệt với chế độ 75 ms vì các tiến trình chạy cùng lúc. So sánh nút/giây cũng cần đọc kèm loại nút, vì một nút xác suất và một nút quyết định có lượng công việc khác nhau.

## Kết quả đối đầu

Cột T/H/B dùng góc nhìn bot ở cột trái. Ván chạm trần được báo riêng.

| Bot trái | Bot phải | Ngân sách | T/H/B | Chạm trần | Lý do kết thúc |
| --- | --- | --- | ---: | ---: | --- |
| Deep Scout | Adaptive Scout | 600 bước | 35/7/8 | 0 | 43 chiếu hết, 7 lặp thế |
| Deep Scout | Adaptive Scout | 75 ms | 34/6/10 | 0 | 44 chiếu hết, 6 lặp thế |
| Deep Scout | Deep Scout PVS | 600 bước | 27/11/12 | 0 | 39 chiếu hết, 11 lặp thế |
| Deep Scout | Deep Scout PVS | 75 ms | 16/18/16 | 0 | 32 chiếu hết, 18 lặp thế |
| Deep Scout | Deep Scout Q | 600 bước | 17/13/20 | 0 | 37 chiếu hết, 13 lặp thế |
| Deep Scout | Deep Scout Q | 75 ms | 13/18/19 | 0 | 1 còn hai vua, 32 chiếu hết, 17 lặp thế |
| Deep Scout | Deep Scout TT | 600 bước | 18/14/18 | 0 | 36 chiếu hết, 14 lặp thế |
| Deep Scout | Deep Scout TT | 75 ms | 17/14/19 | 0 | 36 chiếu hết, 13 lặp thế, 1 hết nước hợp lệ |
| Deep Scout | Hybrid Scout | 600 bước | 32/13/5 | 0 | 37 chiếu hết, 13 lặp thế |
| Deep Scout | Hybrid Scout | 75 ms | 35/10/5 | 0 | 40 chiếu hết, 9 lặp thế, 1 hết nước hợp lệ |
| Oracle | Deep Oracle | 600 bước | 4/41/5 | 0 | 9 chiếu hết, 38 lặp thế, 3 hết nước hợp lệ |
| Oracle | Deep Oracle | 75 ms | 9/33/8 | 0 | 17 chiếu hết, 33 lặp thế |
| Ordered Scout | Deep Scout | 600 bước | 9/14/27 | 0 | 36 chiếu hết, 14 lặp thế |
| Ordered Scout | Deep Scout | 75 ms | 15/20/15 | 0 | 30 chiếu hết, 20 lặp thế |
| Scout | Deep Scout | 600 bước | 9/14/27 | 0 | 36 chiếu hết, 14 lặp thế |
| Scout | Deep Scout | 75 ms | 15/22/13 | 0 | 28 chiếu hết, 22 lặp thế |
| Scout | Ordered Scout | 600 bước | 9/32/9 | 0 | 18 chiếu hết, 32 lặp thế |
| Scout | Ordered Scout | 75 ms | 9/22/19 | 0 | 28 chiếu hết, 22 lặp thế |

## Thống kê tìm kiếm

Độ sâu ghi số lượt hoàn tất từng mức từ 0 đến 4. Mức 0 trả nước từ thứ tự chấm nhanh. Mức 1 là vòng nông đã hoàn tất. Phong cấp xử lý riêng nên không nằm trong phân bố độ sâu. Tỷ lệ cắt alpha-beta tính trên nút có mở rộng alpha-beta. Tỷ lệ TT tính trên số lần tra bảng. Dấu gạch ngang biểu thị chỉ số không áp dụng. Với cặp Adaptive chạy nhiều lượt, p95 và nút/giây là khoảng giữa các lượt.

| Cặp | Ngân sách | Bot | Độ sâu 0/1/2/3/4 | Nút quyết định | Nút xác suất | Nút/giây | P95 ms | Fallback mức 0 | Cắt alpha-beta | Trúng TT |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Deep Scout / Adaptive Scout | 600 bước | Deep Scout | 0/0/322/837/99 | 735589 | 0 | 1728–2708 | 437.1–635.08 | 0.0% | 78.3% | — |
| Deep Scout / Adaptive Scout | 600 bước | Adaptive Scout | 0/444/244/546/8 | 353522 | 3101 | 2028–3132 | 281.73–475.12 | 0.0% | 84.0% | — |
| Deep Scout / Adaptive Scout | 75 ms | Deep Scout | 49/575/584/143/39 | 249146 | 0 | 1962–2591 | 88.5–95.98 | 3.5% | 58.2% | — |
| Deep Scout / Adaptive Scout | 75 ms | Adaptive Scout | 37/800/397/144/2 | 186761 | 2905 | 2090–2968 | 86.92–91.89 | 2.7% | 69.1% | — |
| Deep Scout / Deep Scout PVS | 600 bước | Deep Scout | 0/0/457/844/79 | 808507 | 0 | 2503 | 445.74 | 0.0% | 78.5% | — |
| Deep Scout / Deep Scout PVS | 600 bước | Deep Scout PVS | 0/0/735/598/38 | 794428 | 0 | 2543 | 433.95 | 0.0% | 76.1% | — |
| Deep Scout / Deep Scout PVS | 75 ms | Deep Scout | 64/830/540/114/20 | 228909 | 0 | 1808 | 98.37 | 4.1% | 56.6% | — |
| Deep Scout / Deep Scout PVS | 75 ms | Deep Scout PVS | 66/809/581/94/18 | 226227 | 0 | 1791 | 99.92 | 4.2% | 48.4% | — |
| Deep Scout / Deep Scout Q | 600 bước | Deep Scout | 0/0/435/879/74 | 811208 | 0 | 2237 | 594.93 | 0.0% | 79.5% | — |
| Deep Scout / Deep Scout Q | 600 bước | Deep Scout Q | 0/22/1189/146/31 | 822801 | 0 | 2140 | 618.5 | 0.0% | 74.1% | — |
| Deep Scout / Deep Scout Q | 75 ms | Deep Scout | 87/858/479/138/29 | 229316 | 0 | 1788 | 99.05 | 5.5% | 56.8% | — |
| Deep Scout / Deep Scout Q | 75 ms | Deep Scout Q | 84/1103/326/71/12 | 216415 | 0 | 1676 | 101.02 | 5.3% | 70.6% | — |
| Deep Scout / Deep Scout TT | 600 bước | Deep Scout | 0/0/450/936/75 | 859422 | 0 | 2571 | 565.45 | 0.0% | 78.1% | — |
| Deep Scout / Deep Scout TT | 600 bước | Deep Scout TT | 0/0/450/936/75 | 859422 | 0 | 2532 | 594.14 | 0.0% | 78.1% | 0.0% |
| Deep Scout / Deep Scout TT | 75 ms | Deep Scout | 66/741/428/67/12 | 168441 | 0 | 1582 | 100.13 | 5.0% | 51.5% | — |
| Deep Scout / Deep Scout TT | 75 ms | Deep Scout TT | 68/739/426/71/11 | 171702 | 0 | 1611 | 99.32 | 5.2% | 54.5% | 0.0% |
| Deep Scout / Hybrid Scout | 600 bước | Deep Scout | 0/0/384/734/120 | 716708 | 0 | 2212 | 613.62 | 0.0% | 77.6% | — |
| Deep Scout / Hybrid Scout | 600 bước | Hybrid Scout | 0/309/915/0/0 | 403267 | 6477 | 1957 | 566.1 | 0.0% | — | — |
| Deep Scout / Hybrid Scout | 75 ms | Deep Scout | 54/631/559/179/50 | 230219 | 0 | 1945 | 101.44 | 3.7% | 53.5% | — |
| Deep Scout / Hybrid Scout | 75 ms | Hybrid Scout | 18/830/609/0/0 | 154082 | 4668 | 1780 | 95.34 | 1.2% | — | — |
| Oracle / Deep Oracle | 600 bước | Oracle | 0/707/1397/0/0 | 524050 | 92733 | 3054 | 335.9 | 0.0% | — | — |
| Oracle / Deep Oracle | 600 bước | Deep Oracle | 0/707/1158/237/0 | 1106091 | 109189 | 3752 | 359.37 | 0.0% | — | — |
| Oracle / Deep Oracle | 75 ms | Oracle | 10/954/1043/0/0 | 220486 | 32989 | 2423 | 92.76 | 0.5% | — | — |
| Oracle / Deep Oracle | 75 ms | Deep Oracle | 10/949/931/117/0 | 452722 | 36815 | 3088 | 97.71 | 0.5% | — | — |
| Ordered Scout / Deep Scout | 600 bước | Ordered Scout | 0/0/1466/0/0 | 424807 | 0 | 2281 | 315.96 | 0.0% | 0.0% | — |
| Ordered Scout / Deep Scout | 600 bước | Deep Scout | 0/0/567/804/104 | 862593 | 0 | 2456 | 483.29 | 0.0% | 78.8% | — |
| Ordered Scout / Deep Scout | 75 ms | Ordered Scout | 46/607/772/0/0 | 184482 | 0 | 1994 | 88.94 | 3.2% | 0.0% | — |
| Ordered Scout / Deep Scout | 75 ms | Deep Scout | 41/661/511/160/50 | 267349 | 0 | 2399 | 93.99 | 2.9% | 62.0% | — |
| Scout / Deep Scout | 600 bước | Scout | 0/0/1466/0/0 | 425097 | 0 | 1879 | 387.84 | 0.0% | 0.0% | — |
| Scout / Deep Scout | 600 bước | Deep Scout | 0/0/567/804/104 | 862593 | 0 | 1987 | 671.27 | 0.0% | 78.8% | — |
| Scout / Deep Scout | 75 ms | Scout | 69/835/620/0/0 | 157781 | 0 | 1490 | 95.49 | 4.5% | 0.0% | — |
| Scout / Deep Scout | 75 ms | Deep Scout | 70/825/524/93/9 | 212760 | 0 | 1716 | 101.52 | 4.6% | 52.4% | — |
| Scout / Ordered Scout | 600 bước | Scout | 0/0/1552/0/0 | 420763 | 0 | 1808 | 384.92 | 0.0% | 0.0% | — |
| Scout / Ordered Scout | 600 bước | Ordered Scout | 0/0/1552/0/0 | 420102 | 0 | 1828 | 378.89 | 0.0% | 0.0% | — |
| Scout / Ordered Scout | 75 ms | Scout | 68/917/651/0/0 | 171241 | 0 | 1508 | 98.24 | 4.2% | 0.0% | — |
| Scout / Ordered Scout | 75 ms | Ordered Scout | 79/854/706/0/0 | 173986 | 0 | 1524 | 97.14 | 4.8% | 0.0% | — |
