# Hướng dẫn quy trình Train & Dự đoán (535 / 645 / 655)

> [!IMPORTANT]
> **Kết luận đánh giá P2.1 (ngày 2026-11-24, walk-forward 10 seed):**
> - **535** (`00401..00877`, 477 kỳ): `NN-GD1` `z = 0.30`, `NN-GD3` `z = 0.52`
> - **645** (`00501..01392`, 892 kỳ): `NN-GD1` `z = 0.46`, `NN-GD3` `z = 0.07`
> - **655** (`00501..01227`, 727 kỳ): `NN-GD1` `z = -0.02`, `NN-GD3` `z = -0.40`
>
> **Các kỳ xổ số độc lập, mô hình không tăng cơ hội trúng** (tất cả đều có `|z| < 2`, ngang ngẫu nhiên và không thắng Tần suất). Hệ thống chỉ đóng vai trò công cụ minh họa và theo dõi dài hạn.

## 1. Quy trình hằng ngày / định kỳ (`weekly`)

Cách nhanh nhất sau mỗi kỳ quay (chỉ chạy 1 lần mỗi kỳ để tránh trùng lặp không cần thiết; dự đoán được log **trước** kỳ quay nên là bằng chứng sạch):

```bash
npm run weekly              # = npm run reverb && npm run train:all && npm run score
```

Hoặc chạy từng bước riêng:

1. **Cập nhật kết quả mới nhất** (chỉ chạy khi cần kéo dữ liệu mới từ Vietlott):
   ```bash
   npm run reverb
   ```
2. **Train lại và ghi dự đoán chính thức** (hoặc chỉ `--predict` bằng `npm run predict:*`):
   ```bash
   npm run train:all
   # hoặc từng game:
   npm run retrain:535
   npm run retrain:645
   npm run retrain:655
   ```
   Khi chạy thử nghiệm, luôn thêm `--model=models/_tmp.json --no-log` để không ghi đè model chính thức và không làm bẩn `json/predictions.jsonl`.
3. **Chấm điểm các dự đoán đã log**:
   ```bash
   npm run score
   # thêm --write để xuất ra json/predictions.scored.json (kèm mục theo dõi mốc 200)
   ```
   > [!NOTE]
   > **Không đọc kết luận trước mốc 200** dự đoán chính thức đã chấm cho mỗi game. Khi một game đạt `>= 200`, `npm run score` mới hiển thị trạng thái `DU MAU: co the danh gia` cùng `z`-score so với ngưỡng `z > 2`.
4. **Chạy kiểm thử tự động & walk-forward**:
   ```bash
   npm test
   npm run wf:645              # walk-forward 5 seed cho 645 (tương tự wf:535, wf:655)
   npm run final-test:645      # test khóa (hỏi xác nhận y/N; chỉ dùng khi chốt quyết định)
   ```

## 2. Ý nghĩa các chỉ số trong báo cáo

- **NGOAI MAU (KET LUAN CHINH):** Đo trên các kỳ mô hình **chưa từng thấy** khi huấn luyện (ngay trước tập test khóa `lockedTestFrom`). Đây là số liệu duy nhất dùng để đánh giá mô hình.
- **So sánh baseline:**
  - *Ngẫu nhiên (lý thuyết siêu bội):* kỳ vọng `mainCount² / mainMax` (`0.714/5` cho `535`, `0.800/6` cho `645`, `0.655/6` cho `655`).
  - *Tần suất:* chọn top-N số xuất hiện nhiều nhất từ các kỳ quá khứ trước kỳ đang đoán.
  - *NN-GD1 / NN-GD3:* mạng nơ-ron trước và sau bước train lại chọn lọc (`--no-stage3` để bỏ GD3).
- **`z`-score:** đo độ lệch của trung bình trúng ngoài mẫu so với kỳ vọng ngẫu nhiên (theo độ lệch chuẩn siêu bội). Khi `|z| < 2`, sự khác biệt **không có ý nghĩa thống kê** ("không khác ngẫu nhiên").
- **Bảng trong mẫu (GD2 / Sau GD3 ở phần `CHAY CHINH`):** chỉ để kiểm tra mạng có học khớp dữ liệu huấn luyện hay không, luôn bị thổi phồng và **không** phản ánh khả năng dự đoán tương lai.

## 3. Giới hạn thực tế

- Các kỳ quay xổ số là các sự kiện **độc lập**.
- Kết quả walk-forward P2.1 (477–892 kỳ ngoài mẫu trên 10 seed trong [results_phase2_1.md](results_phase2_1.md)) xác nhận cả `NN-GD1` và `NN-GD3` đều cho hiệu quả **ngang ngẫu nhiên** (`|z| <= 0.52`, không vượt trội baseline Ngẫu nhiên/Tần suất).
- Vì vậy không thực hiện tối ưu kiến trúc/hyperparameter (P2.2); mạng nơ-ron được giữ lại như công cụ minh họa và đối chiếu cùng `npm run score` cho theo dõi dài hạn.
