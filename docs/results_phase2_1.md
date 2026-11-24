# Kết quả P2.1: Đánh giá walk-forward trên vùng phát triển

- **Ngày chạy:** 2026-11-24T10:55:35.693Z
- **Cấu hình:** Walk-forward mỗi `K = 50` kỳ trên vùng phát triển (trước `lockedTestFrom`), `runs = 10` (seed `1..10`).
- **Ngưỡng cổng P2.1:** `z > 2` trên toàn bộ walk-forward, không thua baseline Tần suất, và cao hơn ngẫu nhiên ở cả nửa đầu lẫn nửa sau.

## Game 535 (00401..00877, 477 kỳ ngoài mẫu, 10 bước)

### Toan bo (477 ky)

| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |
|---|---:|---:|---:|
| Ngẫu nhiên (lý thuyết) | 0.714/5 | 13.89% | 0.00 |
| Ngẫu nhiên (mô phỏng) | 0.730 ± 0.028/5 | 15.12% ± 1.15% | 0.47 |
| Tần suất | 0.700/5 | 13.42% | -0.42 |
| NN-GD1 (`--no-stage3`) | 0.725 ± 0.030/5 | 14.55% ± 1.56% | 0.30 |
| NN-GD3 (mặc định) | 0.732 ± 0.032/5 | 14.88% ± 1.73% | 0.52 |

### Nua dau (238 ky)

| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |
|---|---:|---:|---:|
| Ngẫu nhiên (lý thuyết) | 0.714/5 | 13.89% | 0.00 |
| Ngẫu nhiên (mô phỏng) | 0.728 ± 0.030/5 | 15.55% ± 1.73% | 0.29 |
| Tần suất | 0.685/5 | 13.45% | -0.62 |
| NN-GD1 (`--no-stage3`) | 0.760 ± 0.048/5 | 16.05% ± 2.62% | 0.96 |
| NN-GD3 (mặc định) | 0.768 ± 0.044/5 | 16.18% ± 1.42% | 1.13 |

### Nua sau (239 ky)

| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |
|---|---:|---:|---:|
| Ngẫu nhiên (lý thuyết) | 0.714/5 | 13.89% | 0.00 |
| Ngẫu nhiên (mô phỏng) | 0.732 ± 0.040/5 | 14.69% ± 1.40% | 0.37 |
| Tần suất | 0.715/5 | 13.39% | 0.03 |
| NN-GD1 (`--no-stage3`) | 0.689 ± 0.034/5 | 13.05% ± 1.94% | -0.53 |
| NN-GD3 (mặc định) | 0.695 ± 0.030/5 | 13.60% ± 2.65% | -0.40 |

- **Đạt ngưỡng cổng (NN-GD1 / NN-GD3):** KHÔNG ĐẠT / KHÔNG ĐẠT

## Game 645 (00501..01392, 892 kỳ ngoài mẫu, 18 bước)

### Toan bo (892 ky)

| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |
|---|---:|---:|---:|
| Ngẫu nhiên (lý thuyết) | 0.800/6 | 17.53% | 0.00 |
| Ngẫu nhiên (mô phỏng) | 0.801 ± 0.030/6 | 17.35% ± 1.15% | 0.03 |
| Tần suất | 0.794/6 | 17.71% | -0.24 |
| NN-GD1 (`--no-stage3`) | 0.812 ± 0.025/6 | 17.84% ± 1.41% | 0.46 |
| NN-GD3 (mặc định) | 0.802 ± 0.023/6 | 17.62% ± 0.99% | 0.07 |

### Nua dau (446 ky)

| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |
|---|---:|---:|---:|
| Ngẫu nhiên (lý thuyết) | 0.800/6 | 17.53% | 0.00 |
| Ngẫu nhiên (mô phỏng) | 0.806 ± 0.034/6 | 17.67% ± 1.42% | 0.16 |
| Tần suất | 0.818/6 | 18.61% | 0.50 |
| NN-GD1 (`--no-stage3`) | 0.814 ± 0.036/6 | 17.94% ± 1.21% | 0.38 |
| NN-GD3 (mặc định) | 0.808 ± 0.034/6 | 18.12% ± 1.60% | 0.22 |

### Nua sau (446 ky)

| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |
|---|---:|---:|---:|
| Ngẫu nhiên (lý thuyết) | 0.800/6 | 17.53% | 0.00 |
| Ngẫu nhiên (mô phỏng) | 0.796 ± 0.040/6 | 17.04% ± 1.66% | -0.12 |
| Tần suất | 0.769/6 | 16.82% | -0.83 |
| NN-GD1 (`--no-stage3`) | 0.810 ± 0.034/6 | 17.74% ± 2.33% | 0.27 |
| NN-GD3 (mặc định) | 0.795 ± 0.018/6 | 17.13% ± 1.23% | -0.13 |

- **Đạt ngưỡng cổng (NN-GD1 / NN-GD3):** KHÔNG ĐẠT / KHÔNG ĐẠT

## Game 655 (00501..01227, 727 kỳ ngoài mẫu, 15 bước)

### Toan bo (727 ky)

| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |
|---|---:|---:|---:|
| Ngẫu nhiên (lý thuyết) | 0.655/6 | 12.30% | 0.00 |
| Ngẫu nhiên (mô phỏng) | 0.646 ± 0.023/6 | 12.01% ± 0.96% | -0.33 |
| Tần suất | 0.619/6 | 10.87% | -1.32 |
| NN-GD1 (`--no-stage3`) | 0.654 ± 0.015/6 | 12.20% ± 1.42% | -0.02 |
| NN-GD3 (mặc định) | 0.644 ± 0.024/6 | 12.23% ± 1.13% | -0.40 |

### Nua dau (363 ky)

| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |
|---|---:|---:|---:|
| Ngẫu nhiên (lý thuyết) | 0.655/6 | 12.30% | 0.00 |
| Ngẫu nhiên (mô phỏng) | 0.643 ± 0.031/6 | 11.98% ± 1.25% | -0.30 |
| Tần suất | 0.576/6 | 8.54% | -2.06 |
| NN-GD1 (`--no-stage3`) | 0.648 ± 0.024/6 | 11.71% ± 1.41% | -0.17 |
| NN-GD3 (mặc định) | 0.633 ± 0.041/6 | 11.68% ± 1.33% | -0.57 |

### Nua sau (364 ky)

| Phương pháp | TB trúng | Tỷ lệ ≥ 2 số | z-score |
|---|---:|---:|---:|
| Ngẫu nhiên (lý thuyết) | 0.655/6 | 12.30% | 0.00 |
| Ngẫu nhiên (mô phỏng) | 0.648 ± 0.036/6 | 12.03% ± 1.66% | -0.17 |
| Tần suất | 0.662/6 | 13.19% | 0.20 |
| NN-GD1 (`--no-stage3`) | 0.660 ± 0.023/6 | 12.69% ± 1.84% | 0.15 |
| NN-GD3 (mặc định) | 0.655 ± 0.032/6 | 12.77% ± 1.66% | 0.00 |

- **Đạt ngưỡng cổng (NN-GD1 / NN-GD3):** KHÔNG ĐẠT / KHÔNG ĐẠT

## Kết luận và quyết định cổng

- **Không có mô hình nào đạt ngưỡng cổng P2.1** trên cả 3 game (`535`, `645`, `655`): tất cả đều có `|z| < 2` (hoặc `z <= 0`) và không vượt trội ổn định so với Ngẫu nhiên / Tần suất ở cả hai nửa walk-forward.
- **Quyết định có điều kiện (theo P2.1):**
  1. **Không** chạy `--final-test` (giữ nguyên tập test khóa, tránh lãng phí/nhiễu đa so sánh).
  2. **Ngừng đầu tư P2.2** (không tuning/cải tiến kiến trúc hay hyperparameter thêm vì dữ liệu xổ số là độc lập).
  3. **P2.3** chỉ đồng bộ chuẩn đo (`--seed`, ngoài mẫu, baseline) và loại bỏ lặp code ở `poolnn`, không tối ưu model.
  4. Giữ NN như công cụ minh họa/so sánh; tiếp tục theo dõi vùng tương lai dài hạn qua `npm run score`.
