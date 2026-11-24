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

## 2. Các script legacy (đã xóa)

Thư mục `depre/` (`pick{535,645,655}.js`, `pick{535,645,655}-cluster.js`, `pick535-independent.js`, `pick535-horizon.js`, `pick535-backprop.js`, `pick655-nn.js`) và các script `pick*`, `cluster:*`, `independent:535`, `horizon:535`, `backprop:535` trong `package.json` đã bị **xóa** theo duyệt của người dùng (18:21, 24/11/2026). Các script này đã hỏng đường dẫn từ commit `d2bc9020` (chuyển vào `depre/`) và không còn được import ở đâu. Có thể khôi phục từ git history trước commit xóa.

## 3. Hành động trong P2.3

1. Gộp 3 file `scripts/analysis/pick{535,645,655}-poolnn.js` thành 1 module dùng chung `scripts/analysis/lib/poolnn.js` sử dụng `lib/nn.js`, `lib/options.js`, `lib/rng.js`, `lib/gameConfig.js`, `lib/baselines.js`, `lib/evaluate.js` (không còn bản copy mạng NN thứ hai trong code hoạt động).
2. Giữ nguyên CLI (`--data`, `--epochs`, và các cờ poolnn cũ) cùng `npm run nn:{535,645,655}`, bổ sung `--seed` (mặc định `1`), đánh giá ngoài mẫu trước `lockedTestFrom`, và so sánh thêm với baseline Tần suất.
3. Các file legacy trong `depre/` được giữ lại lúc đó; sau này đã được duyệt và xóa (mục 2).
