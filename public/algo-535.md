# Thuật toán phân tích bộ số Lotto 5/35

Tài liệu này mô tả đúng phương pháp đã dùng để tạo bộ số gợi ý Lotto 5/35 trong repo này. Đây là thuật toán **xếp hạng theo thống kê lịch sử**, không phải mô hình dự đoán kết quả quay số.

Mã nguồn có thể chạy nằm tại `analyze535.js`. Chạy với thiết lập mặc định:

```bash
npm run analyze:535
```

Có thể đổi số kỳ gần đây, số lượng tần suất hiển thị hoặc file đầu vào:

```bash
node analyze535.js --recent=60 --top=15 --data=json/reverb.35.json
```

## Dữ liệu đầu vào

Đọc mảng kết quả trong `json/reverb.35.json`. Mỗi kỳ có dạng rút gọn:

```json
{
  "term": "00755",
  "date": "11/07/2026",
  "jackpot": ["09", "11", "16", "20", "33"],
  "special": "09"
}
```

- `jackpot`: 5 số chính từ 01 đến 35.
- `special`: số đặc biệt từ 01 đến 12.
- Khi gặp dữ liệu cũ có trường `magicnum`, trường đó được dùng thay cho `special`.

Mỗi kết quả đầy đủ là một bộ gồm 5 số chính và 1 số đặc biệt. Không xét thứ tự các số chính.

## Các bảng thống kê

Với toàn bộ lịch sử các kỳ quay, thuật toán đếm ba loại tần suất:

1. **Tần suất số chính** `F(n)`: số lần số `n` xuất hiện trong 5 số chính. Bảng này dùng để diễn giải, không trực tiếp cộng vào điểm bộ số.
2. **Tần suất cặp số chính** `P(a,b)`: số kỳ mà hai số chính `a` và `b` cùng xuất hiện, với `a < b`.
3. **Tần suất số chính–đặc biệt** `M(n,s)`: số kỳ mà số chính `n` đi cùng số đặc biệt `s`.

Ví dụ: nếu một kỳ có `jackpot = [07, 10, 22, 28, 34]` và `special = 03`, kỳ đó tăng:

- 1 cho mỗi trong 10 cặp chính–chính: 07–10, 07–22, …, 28–34;
- 1 cho mỗi trong 5 cặp chính–đặc biệt: 07–S03, 10–S03, …, 34–S03.

## Điểm của một bộ số

Với ứng viên gồm 5 số chính đã sắp tăng dần `C = {c1, c2, c3, c4, c5}` và số đặc biệt `s`:

```text
Điểm_cặp_chính(C) = tổng P(ci, cj), với mọi i < j

Điểm_đặc_biệt(C, s) = tổng M(ci, s), với i từ 1 đến 5

Điểm_tổng(C, s) = Điểm_cặp_chính(C) + Điểm_đặc_biệt(C, s)
```

Một bộ có 10 cặp chính–chính và 5 cặp chính–đặc biệt. Điểm cao có nghĩa là các cặp trong bộ từng đồng xuất hiện thường xuyên hơn trong lịch sử; nó **không** làm xác suất của bộ đó cao hơn ở kỳ quay độc lập tiếp theo.

## Duyệt và chọn ứng viên

Thuật toán duyệt toàn bộ không gian kết quả hợp lệ:

```text
C(35, 5) × 12 = 3.895.584 bộ đầy đủ
```

Quy trình:

1. Tạo tập `H` chứa mọi kết quả đầy đủ từng xuất hiện: `"c1-c2-c3-c4-c5|s"`.
2. Sinh mọi tổ hợp 5 số khác nhau từ 01–35 theo thứ tự tăng dần.
3. Ghép mỗi tổ hợp với từng số đặc biệt từ 01–12.
4. Bỏ qua nếu bộ đó đã có trong `H`.
5. Tính `Điểm_tổng` từ hai bảng `P` và `M`.
6. Sắp xếp giảm dần theo `Điểm_tổng`.
7. Nếu nhiều bộ bằng điểm cao nhất, giữ tất cả là đồng hạng; không tự ý chọn một bộ duy nhất.

## Giả mã

```text
history = đọc reverb.35.json
P[1..35][1..35] = 0
M[1..35][1..12] = 0
seen = tập rỗng

cho mỗi draw trong history:
    main = sắp_tăng(draw.jackpot)
    special = draw.special hoặc draw.magicnum

    cho mỗi cặp (a, b) trong các tổ hợp 2 phần tử của main:
        P[a][b] += 1

    cho mỗi n trong main:
        M[n][special] += 1

    seen.thêm(main + "|" + special)

candidates = []
cho mỗi tổ hợp 5 số main từ 01..35:
    mainScore = tổng P[a][b] cho mọi cặp (a, b) trong main

    cho special từ 01..12:
        nếu main + "|" + special thuộc seen:
            tiếp tục

        specialScore = tổng M[n][special] cho mọi n trong main
        candidates.thêm({main, special, mainScore, specialScore,
                         total: mainScore + specialScore})

sắp candidates giảm dần theo total
trả về tất cả ứng viên có total bằng total lớn nhất
```

## Tiêu chí phụ để trình bày

Khi giải thích kết quả, có thể hiển thị thêm:

- các số chính có tần suất lịch sử cao;
- các số nổi bật trong 30 kỳ gần nhất;
- các cặp đóng góp nhiều điểm nhất;
- tổng 5 số của bộ.

Các chỉ số này chỉ nhằm làm rõ lý do bộ được xếp hạng, không được dùng để tuyên bố rằng bộ đó dễ trúng hơn.

## Ví dụ kết quả hiện tại

Theo dữ liệu đến kỳ 00757 ngày 12/07/2026, hai bộ đồng hạng cao nhất theo công thức trên đều có tổng điểm 254:

| 5 số chính | Số đặc biệt | Điểm cặp chính | Điểm chính–đặc biệt | Tổng điểm |
| --- | ---: | ---: | ---: | ---: |
| 14 – 15 – 19 – 22 – 27 | 10 | 190 | 64 | 254 |
| 07 – 10 – 22 – 28 – 34 | 03 | 190 | 64 | 254 |

## Giới hạn quan trọng

Kết quả xổ số được giả định là các kỳ quay độc lập và đồng xác suất. Vì vậy mọi bộ đầy đủ 5/35 đều có xác suất lý thuyết như nhau là **1/3.895.584** trong một kỳ quay. Thuật toán này hữu ích để khám phá cấu trúc dữ liệu quá khứ và tạo tiêu chí chọn bộ nhất quán, nhưng không chứng minh khả năng dự đoán tương lai.
