# Thống kê magic Lotto 5/35

Ngày phân tích: 11/07/2026.

Dữ liệu gồm 754 kỳ, từ kỳ 00001 ngày 29/06/2025 đến kỳ 00754 ngày 10/07/2026. Nguồn dữ liệu: `json/reverb.35.json`.

## Magic xuất hiện nhiều nhất

Magic **03** và **12** đồng hạng cao nhất, mỗi số xuất hiện **66 lần**.

| Magic | Số lần xuất hiện |
| ---: | ---: |
| 03 | **66** |
| 12 | **66** |
| 07 | 65 |
| 01 | 64 |
| 09 | 64 |
| 10 | 64 |
| 08 | 63 |
| 02 | 62 |
| 11 | 62 |
| 06 | 61 |
| 04 | 59 |
| 05 | 58 |

## Magic thường xuất hiện ở kỳ kế tiếp

Bảng dưới đây đếm trực tiếp chuỗi chuyển tiếp `magic hiện tại → magic kỳ kế tiếp`. Khi nhiều magic bằng số lần cao nhất, bảng giữ lại tất cả các kết quả đồng hạng.

| Magic hiện tại | Magic xuất hiện sau đó nhiều nhất | Số lần | Tỷ lệ trên số chuyển tiếp |
| ---: | --- | ---: | ---: |
| 01 | **02** | 9/64 | 14,06% |
| 02 | **09** | 10/62 | 16,13% |
| 03 | **05** | 12/66 | 18,18% |
| 04 | **04** | 8/59 | 13,56% |
| 05 | **07, 10** | 8/58 mỗi số | 13,79% |
| 06 | **11** | 9/61 | 14,75% |
| 07 | **04, 10, 12** | 8/65 mỗi số | 12,31% |
| 08 | **02, 03, 06, 08** | 7/63 mỗi số | 11,11% |
| 09 | **02, 04, 07, 11, 12** | 7/64 mỗi số | 10,94% |
| 10 | **11** | 9/64 | 14,06% |
| 11 | **08** | 9/62 | 14,52% |
| 12 | **12** | 11/65 | 16,92% |

## Kết luận cho kỳ kế tiếp

Kỳ gần nhất, kỳ 00754, có magic **12**. Trong dữ liệu quá khứ, sau magic 12 thì magic **12** tiếp tục xuất hiện nhiều nhất: **11 trên 65 lần**, tương đương **16,92%**.

Nếu chỉ sử dụng quy tắc chuyển tiếp một bước, lựa chọn thống kê cho kỳ tiếp theo là:

## **Magic 12**

Thống kê quá khứ không làm thay đổi xác suất lý thuyết của một kỳ quay độc lập. Kết quả này nên được xem là một tiêu chí chọn số, không phải dự báo chắc chắn.
