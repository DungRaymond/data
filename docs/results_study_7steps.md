# Bao cao nghien cuu 7 buoc (Statistical Testing & Walk-Forward)

- Ngay tao: `2026-12-06T05:45:49.352Z`
- Walk-forward step: `50`, Seed: `1`
- Tong so kiem dinh chien luoc (global): `40` (nguong Bonferroni toan cuc `alpha_global = 0.00125`)
- So chien luoc qua Bonferroni noi bo moi muc tieu (`alpha_adj = 0.005`): **0/40**
- So chien luoc qua Bonferroni toan cuc: **0/40**

## Tom tat Buoc 1: Du lieu CSV da xuat

| Game | So ky | Ky dau | Ky cuoi | File CSV |
| --- | ---: | --- | --- | --- |
| 535 | 1050 | 29/06/2025 | 05/12/2026 | `data/csv/vietlott_535.csv` |
| 645 | 1597 | 20/07/2016 | 04/12/2026 | `data/csv/vietlott_645.csv` |
| 655 | 1433 | 01/08/2017 | 05/12/2026 | `data/csv/vietlott_655.csv` |

## Muc tieu `535-main` (1 so chinh (1..35, trung 5/35))

- **Baseline ly thuyet**: `14.29%`
- **Vung phat trien**: `877` ky (den `00877`) | **Walk-forward**: `477` ky | **Holdout khoa**: `173` ky (`00878..01050`)

### Buoc 5: Kiem dinh truoc ML (vung phat trien)

- Chi-square dong deu: `stat = 45.01`, `df = 34`, `p = 0.0982`
- Doc lap lag-1: `z = -0.35`, `p = 0.7229`
- So gan top-10% (`4` so): ty le co it nhat 1 so trung `49.06%` vs ky vong `47.66%` (`p = 0.5515`)
- **Ket luan Buoc 5**: Khong co quy luat thong ke (p > 0.05)

### Buoc 6–7: Walk-forward (Dev) & Holdout khoa

| Chien luoc | Train% (In-sample) | WF OOS% | Baseline% | p (greater) | p (Bonf) | Holdout% | Holdout p |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lo gan nhat (max gap) | 12.40% | 12.58% | 14.29% | 0.8720 | 1.0000 | 13.87% | 0.5946 |
| Nong 30 ky (max freq30) | 14.64% | 13.00% | 14.29% | 0.8066 | 1.0000 | 18.50% | 0.0737 |
| Nong 100 ky (max freq100) | 14.99% | 14.68% | 14.29% | 0.4236 | 1.0000 | 14.45% | 0.5082 |
| Nong 365 ky (max freq365) | 14.99% | 15.30% | 14.29% | 0.2808 | 1.0000 | 13.87% | 0.5946 |
| Lanh 30 ky (min freq30) | 14.40% | 14.68% | 14.29% | 0.4236 | 1.0000 | 15.03% | 0.4224 |
| Lap ky truoc (lag1) | 13.34% | 13.42% | 14.29% | 0.7249 | 1.0000 | 12.72% | 0.7533 |
| Theo thu trong tuan | 14.76% | 14.47% | 14.29% | 0.4752 | 1.0000 | 17.92% | 0.1066 |
| ML: Logistic (IRLS L2) | 13.95% | 13.42% | 14.29% | 0.7249 | 1.0000 | 19.08% | 0.0494 |
| ML: GBDT (XGBoost-style) | 19.83% | 14.26% | 14.29% | 0.5273 | 1.0000 | 8.09% | 0.9954 |
| ML: Feature MLP (7->12->1) | 15.51% | 14.26% | 14.29% | 0.5273 | 1.0000 | 17.34% | 0.1494 |

## Muc tieu `535-special` (So dac biet (1..12, trung 1/12))

- **Baseline ly thuyet**: `8.33%`
- **Vung phat trien**: `877` ky (den `00877`) | **Walk-forward**: `477` ky | **Holdout khoa**: `173` ky (`00878..01050`)

### Buoc 5: Kiem dinh truoc ML (vung phat trien)

- Chi-square dong deu: `stat = 5.02`, `df = 11`, `p = 0.9302`
- Doc lap lag-1: `z = 1.22`, `p = 0.2213`
- So gan top-10% (`1` so): ty le co it nhat 1 so trung `6.08%` vs ky vong `8.33%` (`p = 0.0814`)
- **Ket luan Buoc 5**: Khong co quy luat thong ke (p > 0.05)

### Buoc 6–7: Walk-forward (Dev) & Holdout khoa

| Chien luoc | Train% (In-sample) | WF OOS% | Baseline% | p (greater) | p (Bonf) | Holdout% | Holdout p |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lo gan nhat (max gap) | 7.91% | 6.08% | 8.33% | 0.9732 | 1.0000 | 12.72% | 0.0312 |
| Nong 30 ky (max freq30) | 6.85% | 7.34% | 8.33% | 0.8063 | 1.0000 | 6.94% | 0.7849 |
| Nong 100 ky (max freq100) | 8.38% | 7.97% | 8.33% | 0.6378 | 1.0000 | 6.36% | 0.8614 |
| Nong 365 ky (max freq365) | 7.44% | 6.92% | 8.33% | 0.8875 | 1.0000 | 5.78% | 0.9182 |
| Lanh 30 ky (min freq30) | 8.26% | 6.71% | 8.33% | 0.9177 | 1.0000 | 10.98% | 0.1321 |
| Lap ky truoc (lag1) | 9.45% | 10.90% | 8.33% | 0.0293 | 0.2933 | 6.94% | 0.7849 |
| Theo thu trong tuan | 7.56% | 9.22% | 8.33% | 0.2626 | 1.0000 | 8.09% | 0.5853 |
| ML: Logistic (IRLS L2) | 10.35% | 8.39% | 8.33% | 0.5073 | 1.0000 | 9.83% | 0.2747 |
| ML: GBDT (XGBoost-style) | 13.19% | 7.13% | 8.33% | 0.8504 | 1.0000 | 8.67% | 0.4755 |
| ML: Feature MLP (7->12->1) | 10.37% | 8.60% | 8.33% | 0.4416 | 1.0000 | 7.51% | 0.6910 |

## Muc tieu `645-main` (1 so chinh (1..45, trung 6/45))

- **Baseline ly thuyet**: `13.33%`
- **Vung phat trien**: `1392` ky (den `01392`) | **Walk-forward**: `892` ky | **Holdout khoa**: `205` ky (`01393..01597`)

### Buoc 5: Kiem dinh truoc ML (vung phat trien)

- Chi-square dong deu: `stat = 36.31`, `df = 44`, `p = 0.7885`
- Doc lap lag-1: `z = -0.34`, `p = 0.7375`
- So gan top-10% (`5` so): ty le co it nhat 1 so trung `53.70%` vs ky vong `52.87%` (`p = 0.6387`)
- **Ket luan Buoc 5**: Khong co quy luat thong ke (p > 0.05)

### Buoc 6–7: Walk-forward (Dev) & Holdout khoa

| Chien luoc | Train% (In-sample) | WF OOS% | Baseline% | p (greater) | p (Bonf) | Holdout% | Holdout p |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lo gan nhat (max gap) | 13.29% | 13.00% | 13.33% | 0.6283 | 1.0000 | 11.22% | 0.8398 |
| Nong 30 ky (max freq30) | 13.44% | 13.34% | 13.33% | 0.5122 | 1.0000 | 9.76% | 0.9513 |
| Nong 100 ky (max freq100) | 13.00% | 12.33% | 13.33% | 0.8232 | 1.0000 | 12.68% | 0.6386 |
| Nong 365 ky (max freq365) | 13.00% | 12.89% | 13.33% | 0.6653 | 1.0000 | 12.20% | 0.7140 |
| Lanh 30 ky (min freq30) | 14.02% | 13.90% | 13.33% | 0.3230 | 1.0000 | 15.12% | 0.2530 |
| Lap ky truoc (lag1) | 12.26% | 11.55% | 13.33% | 0.9495 | 1.0000 | 9.76% | 0.9513 |
| Theo thu trong tuan | 14.61% | 15.47% | 13.33% | 0.0357 | 0.3572 | 12.68% | 0.6386 |
| ML: Logistic (IRLS L2) | 14.85% | 13.23% | 13.33% | 0.5515 | 1.0000 | 7.32% | 0.9977 |
| ML: GBDT (XGBoost-style) | 17.56% | 12.89% | 13.33% | 0.6653 | 1.0000 | 16.59% | 0.1049 |
| ML: Feature MLP (7->12->1) | 14.05% | 14.46% | 13.33% | 0.1726 | 1.0000 | 13.17% | 0.5583 |

## Muc tieu `655-main` (1 so chinh (1..55, trung 6/55))

- **Baseline ly thuyet**: `10.91%`
- **Vung phat trien**: `1227` ky (den `01227`) | **Walk-forward**: `727` ky | **Holdout khoa**: `206` ky (`01228..01433`)

### Buoc 5: Kiem dinh truoc ML (vung phat trien)

- Chi-square dong deu: `stat = 55.60`, `df = 54`, `p = 0.4144`
- Doc lap lag-1: `z = 0.14`, `p = 0.8899`
- So gan top-10% (`6` so): ty le co it nhat 1 so trung `49.93%` vs ky vong `51.76%` (`p = 0.3346`)
- **Ket luan Buoc 5**: Khong co quy luat thong ke (p > 0.05)

### Buoc 6–7: Walk-forward (Dev) & Holdout khoa

| Chien luoc | Train% (In-sample) | WF OOS% | Baseline% | p (greater) | p (Bonf) | Holdout% | Holdout p |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lo gan nhat (max gap) | 10.61% | 10.73% | 10.91% | 0.5794 | 1.0000 | 15.05% | 0.0410 |
| Nong 30 ky (max freq30) | 8.86% | 8.25% | 10.91% | 0.9926 | 1.0000 | 9.22% | 0.8112 |
| Nong 100 ky (max freq100) | 10.61% | 11.14% | 10.91% | 0.4377 | 1.0000 | 12.14% | 0.3170 |
| Nong 365 ky (max freq365) | 8.52% | 7.57% | 10.91% | 0.9990 | 1.0000 | 10.19% | 0.6616 |
| Lanh 30 ky (min freq30) | 10.36% | 10.18% | 10.91% | 0.7527 | 1.0000 | 11.65% | 0.3986 |
| Lap ky truoc (lag1) | 10.86% | 10.73% | 10.91% | 0.5794 | 1.0000 | 10.68% | 0.5750 |
| Theo thu trong tuan | 9.19% | 10.45% | 10.91% | 0.6703 | 1.0000 | 12.14% | 0.3170 |
| ML: Logistic (IRLS L2) | 11.25% | 10.18% | 10.91% | 0.7527 | 1.0000 | 11.17% | 0.4859 |
| ML: GBDT (XGBoost-style) | 13.30% | 10.32% | 10.91% | 0.7128 | 1.0000 | 9.22% | 0.8112 |
| ML: Feature MLP (7->12->1) | 11.22% | 11.55% | 10.91% | 0.3050 | 1.0000 | 12.14% | 0.3170 |

## Ky vong tai chinh (Expected Value)

- Gia ve Vietlott chuan: `10,000 VND`. Quy tra thuong theo quy dinh ~`55%` doanh thu -> gia tri ky vong tra ve ~`5,500 VND` -> **EV rong ~ `-4,500 VND / ve`** bat ke chon so nao.

