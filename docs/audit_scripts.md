# Khảo sát các script phân tích & chọn số (P2.3)

Khảo sát thực hiện trước khi chỉnh sửa code trong P2.3. Kiểm tra bằng `Select-String` cho thấy **không** có component UI hay API route nào import các script dưới đây; chúng chỉ được chạy qua CLI / `package.json`.

## 1. Các script đang hoạt động (`scripts/analysis/`)

| Script | Gọi từ `package.json` | Trùng với `lib/` | Dùng `Math.random` | Đánh giá / Baseline | Ghi chú |
|---|---|---|---|---|---|
| `pick535-retrain.js` | `retrain:535`, `predict:535` | Không (đã dùng `lib/`) | Không (`lib/rng.js`) | Ngoài mẫu trước `lockedTestFrom`, baseline Ngẫu nhiên & Tần suất, z-score | Đã chuẩn hóa |
| `pick645-retrain.js` | `retrain:645`, `predict:645` | Không (đã dùng `lib/`) | Không (`lib/rng.js`) | Như trên | Đã chuẩn hóa |
| `pick655-retrain.js` | `retrain:655`, `predict:655` | Không (đã dùng `lib/`) | Không (`lib/rng.js`) | Như trên | Đã chuẩn hóa |
| `pick535-poolnn.js` | `nn:535` | Có (`options`, `createNetwork`, `forward`, `trainStep`, `shuffleInPlace`, `normalizeDraw`) | Có (`createNetwork`, `shuffleInPlace`) | Có backtest `block` kỳ, có baseline Ngẫu nhiên; chưa có `--seed`, chưa có baseline Tần suất | Cần gộp dùng `lib/` |
| `pick645-poolnn.js` | `nn:645` | Có (như trên, ~95% trùng `pick535-poolnn.js` & `pick655-poolnn.js`) | Có | Như trên | Cần gộp dùng `lib/` |
| `pick655-poolnn.js` | `nn:655` | Có (như trên) | Có | Như trên | Cần gộp dùng `lib/` |
| `analyze535.js`, `analyze645.js`, `analyze655.js` | `analyze:{535,645,655}` | Có (`readNumberOption`/`readStringOption`) | Không | Thống kê mô tả (tần suất, tổng, cặp); không train/đánh giá model | Giữ nguyên |
| `analyzeSum655.js` | `analyze:sum655` | Có (`readNumberOption`/`readStringOption`) | Không | Phân tích phân phối tổng Power 6/55 | Giữ nguyên |

## 2. Các script legacy đã chuyển vào `depre/`

Trong commit `d2bc9020`, các file gốc sau đã được chuyển từ thư mục gốc repo vào `depre/` (không nằm trong `scripts/analysis/`):

| File trong `depre/` | Script trong `package.json` | Trùng với `lib/` | Dùng `Math.random` | Đánh giá / In trong mẫu | Trạng thái & Đề xuất |
|---|---|---|---|---|---|
| `depre/pick535.js` | `pick535` (trỏ `node pick535.js` bị lệch đường dẫn) | Option, format, cluster stats | Không | Không có holdout/backtest | **Legacy** — đề xuất xóa hoặc cập nhật/gỡ script hỏng trong `package.json` khi được duyệt |
| `depre/pick645.js` | `pick645` (lệch đường dẫn) | Option, format, cluster stats | Không | Không có holdout/backtest | **Legacy** — đề xuất như trên |
| `depre/pick655.js` | `pick655` (lệch đường dẫn) | Option, format, cluster stats | Không | Không có holdout/backtest | **Legacy** — đề xuất như trên |
| `depre/pick535-cluster.js` | `cluster:535` (lệch đường dẫn) | Option, format, cluster stats | Không | Có backtest `--before` | **Legacy** — giữ nguyên, không xóa |
| `depre/pick645-cluster.js` | `cluster:645` (lệch đường dẫn) | Option, format, cluster stats | Không | Không có holdout/backtest | **Legacy** — giữ nguyên, không xóa |
| `depre/pick655-cluster.js` | `cluster:655` (lệch đường dẫn) | Option, format, cluster stats | Không | Không có holdout/backtest | **Legacy** — giữ nguyên, không xóa |
| `depre/pick535-independent.js` | `independent:535` (lệch đường dẫn) | Option, NN riêng (dùng LCG nội bộ) | Không (`mulberry`/LCG) | Có backtest 1 kỳ | **Legacy** — giữ nguyên, không xóa |
| `depre/pick535-horizon.js` | `horizon:535`, `backprop:535` (lệch đường dẫn) | Option | Không | Không có backtest | **Legacy** — giữ nguyên, không xóa |
| `depre/pick535-backprop.js` | Không có trong `package.json` | Option, NN riêng (có seed nội bộ) | Không | Có backtest 1 kỳ | **Legacy** — đề xuất xóa khi được duyệt |
| `depre/pick655-nn.js` | Không có trong `package.json` | Option, NN riêng (bản copy mạng NN cũ) | Có | Có `--holdout`; có phần ép học thuộc lòng trong mẫu | **Legacy** — giữ đánh dấu legacy, đề xuất xóa khi được duyệt |

## 3. Hành động trong P2.3

1. Gộp 3 file `scripts/analysis/pick{535,645,655}-poolnn.js` thành 1 module dùng chung `scripts/analysis/lib/poolnn.js` sử dụng `lib/nn.js`, `lib/options.js`, `lib/rng.js`, `lib/gameConfig.js`, `lib/baselines.js`, `lib/evaluate.js` (không còn bản copy mạng NN thứ hai trong code hoạt động).
2. Giữ nguyên CLI (`--data`, `--epochs`, và các cờ poolnn cũ) cùng `npm run nn:{535,645,655}`, bổ sung `--seed` (mặc định `1`), đánh giá ngoài mẫu trước `lockedTestFrom`, và so sánh thêm với baseline Tần suất.
3. Không xóa bất kỳ file legacy nào trong `depre/` và không sửa các script `pick*`/`cluster`/`horizon` khi chưa được duyệt.
