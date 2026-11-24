# Plan: Refactor train & dự đoán (535 / 645 / 655)

**Giao cho:** hydrogen  **Repo:** `F:\repo\data`  **Ngôn ngữ:** JS ESM (Node), không thêm dependency.

## Mục tiêu
1. Số liệu báo cáo **trung thực**: kết quả ngoài mẫu (holdout) là số chính.
2. Kết quả **lặp lại được** (`--seed`).
3. Có **baseline** để so sánh (tần suất, ngẫu nhiên).
4. Bỏ code lặp giữa 3 file retrain.

## Phạm vi file
- Sửa: `scripts/analysis/pick535-retrain.js`, `pick645-retrain.js`, `pick655-retrain.js`
- Giữ nguyên: `predictionLog.js`, `package.json` scripts `retrain:*` / `predict:*` (tên lệnh và tham số cũ phải chạy được).
- Tạo mới: `scripts/analysis/lib/` gồm `options.js`, `rng.js`, `nn.js`, `evaluate.js`, `baselines.js`, `gameConfig.js`.
- **Không đụng:** `poolnn`, `pick*-cluster/independent/horizon`, UI, Supabase.

## Hiện trạng cần biết
- 645 và 655 gần như giống hệt nhau (chỉ khác `MAIN_MAX`, `THEORETICAL_ODDS`, tên game). 535 có thêm số đặc biệt (`special` 1–12) và file dài hơn (~26KB): **đọc kỹ trước khi gộp**, phần số đặc biệt giữ riêng.
- Mạng: input multi-hot thưa → hidden 64 sigmoid → output tuyến tính, MSE, SGD thủ công.
- Quy trình: GD1 train toàn bộ 30 epoch → GD2 dự đoán từ kỳ 100 → GD3 chọn kỳ trùng ≥ 2, train lại 50 epoch.
- `--holdout` mặc định = 0 (tắt). Dùng `Math.random` nên không lặp lại được.
- Kết quả mốc (645, holdout 300): ngoài mẫu GD1 0.870 / GD3 0.873 trúng TB, ≥2 số: 20.0% / 20.7%; ngẫu nhiên 0.800 / 17.5%.

## Bước 0: Chụp baseline hành vi (trước khi sửa)
- Chạy mỗi game: `node scripts/analysis/pick<code>-retrain.js --data=json/reverb.<xx>.json --holdout=300 --model=models/_tmp.json` và lưu output vào `scratch/before_<code>.txt`.
- Xóa `models/_tmp.json` sau khi chạy. **Không ghi đè** `models/pick*-retrain.json` trong lúc phát triển (luôn dùng `--model=models/_tmp.json`).

## Bước 1: Tách module chung (hành vi giữ nguyên)
- `options.js`: gộp `readIntOption`, `readFloatOption`, `readStringOption`, `readBooleanFlag`.
- `nn.js`: `createNetwork`, `cloneNetwork`, `restoreNetwork`, `forward`, `trainStep`, `trainNetwork`, `shuffleInPlace`. Nhận cấu hình game (`mainMax`, `mainCount`) qua tham số thay vì hằng số module.
- `gameConfig.js`: bảng cấu hình `{ 535: {...}, 645: {...}, 655: {...} }` (tên game, MAIN_MIN/MAX/COUNT, odds, file dữ liệu mặc định, đường dẫn model).
- `evaluate.js`: `encodeWindow`, `buildExamples`, `bestCombination`, `evaluate`, `printDistribution`, `randomMatchDistribution`.
- Mỗi file `pick*-retrain.js` còn lại là entry mỏng: nạp config → gọi `runPipeline`.
- **Điều kiện xong bước 1:** format file model JSON không đổi (cùng key `game`, `mainMax`, `mainCount`, `window`, `hidden`, `net`), `--predict` vẫn đọc được model cũ trong `models/`.

## Bước 2: `--seed` (PRNG có seed)
- `rng.js`: mulberry32 hoặc tương đương, `createRng(seed)` trả hàm `() => [0,1)`.
- Thay mọi `Math.random` (khởi tạo trọng số, shuffle) bằng rng truyền vào. Mặc định seed = 1 (cố định) hoặc lấy từ thời gian nhưng **in ra** để tái lập.
- Tham số `--seed=N` và `--runs=K`: chạy K seed liên tiếp (seed, seed+1, ...), báo cáo trung bình ± độ lệch chuẩn của chỉ số ngoài mẫu. Mặc định `runs=1`.
- **Điều kiện xong:** cùng `--seed` chạy 2 lần cho output giống hệt nhau từng ký tự (trừ đường dẫn tạm).
- Thêm luôn cờ `--no-log` (không gọi `logPrediction`); mọi lần chạy thử trong plan này phải dùng `--no-log` để không làm bẩn `json/predictions.jsonl`.

## Bước 3: Holdout mặc định và báo cáo ngoài mẫu
> [!IMPORTANT]
> Tuân theo mục **"Chiến lược đánh giá"** trong [plan_phase2.md](plan_phase2.md): các kỳ thuộc **tập test khóa** không được dùng để đánh giá trong lần chạy thường.

- Thêm `lockedTestFrom` (term) vào `gameConfig.js`: 535 → `00878`, 645 → `01393`, 655 → `01228`.
- Đổi `DEFAULT_HOLDOUT` từ 0 sang **300** cho 645 và 655; **200** cho 535. Đoạn holdout là N kỳ **ngay trước** `lockedTestFrom` (train trên các kỳ trước đoạn đó), **không** phải N kỳ cuối. `--holdout=0` vẫn tắt được.
- Thêm cờ `--final-test`: đánh giá trên tập test khóa (train trên mọi kỳ trước `lockedTestFrom`). In cảnh báo "chi dung khi chot quyet dinh" và ghi một dòng vào `docs/locked_test_runs.md` (ngày, game, commit, seed, kết quả) mỗi lần chạy.
- Đảo thứ tự in: khối **NGOAI MAU** lên trước và là kết luận chính. Các bảng GD2/GD3 trong mẫu đổi tiêu đề thành "chi tham khao (trong mau, bi thoi phong)".
- Model lưu và dự đoán kỳ tiếp theo vẫn train trên **toàn bộ** dữ liệu (như hiện nay).
- Thêm dòng cảnh báo cuối báo cáo nếu ngoài mẫu không hơn ngẫu nhiên đáng kể: tính z-score của (TB trúng − kỳ vọng ngẫu nhiên) với kỳ vọng `mainCount²/mainMax` và độ lệch chuẩn siêu bội; in "khong khac ngau nhien" khi |z| < 2.
- Kiểm tra `--holdout` quá lớn: giữ thông báo bỏ qua hiện có.

## Bước 4: Baseline
`baselines.js`, đánh giá trên **cùng các kỳ holdout** với cùng quy tắc không nhìn trước tương lai:
- **Tần suất:** top-N số xuất hiện nhiều nhất trong các kỳ trước kỳ đang đoán (cập nhật dần theo kỳ).
- **Ngẫu nhiên:** lý thuyết (siêu bội, đã có) và 1 lần mô phỏng có seed.
- In bảng so sánh 4 dòng: Ngẫu nhiên / Tần suất / NN-GD1 / NN-GD3 với TB trúng và tỷ lệ ≥ 2 số.

## Bước 5: Xem lại GD3
- Chỉ **thêm cờ** `--no-stage3` (bỏ giai đoạn train lại). Không xóa GD3 mặc định; để người dùng quyết dựa trên bảng ở Bước 4.
- Ghi nhận trong báo cáo cuối của hydrogen: GD3 có hơn GD1 ngoài mẫu không (qua `--runs=5`).

## Ngoài phạm vi (không làm, chỉ ghi chú nếu thấy)
- Đổi loss sang softmax/cross-entropy, early stopping, walk-forward validation.
- Sửa hệ số `exp(-0.288 z²)` hoặc bỏ lọc tổ hợp đã ra trong `bestCombination`. Bước này giữ nguyên để so sánh được.

## Kiểm thử và nghiệm thu
1. `node --check` cho mọi file mới và sửa.
2. Cả 6 lệnh chạy không lỗi: `npm run retrain:{535,645,655}` và `npm run predict:{535,645,655}`. Chạy retrain với `--model=models/_tmp.json` khi thử, sau đó khôi phục: đảm bảo `git status` không thay đổi `models/*.json` hoặc `json/*` do thử nghiệm.
3. Cùng `--seed`, chạy 2 lần cho kết quả giống nhau.
4. Predict đọc được model cũ (tạo trước refactor) và cho dự đoán giống trước refactor với cùng dữ liệu.
5. So sánh output "trước" và "sau" ở Bước 0: logic và format model không đổi khi `--seed` cố định và `--holdout=0`; chỉ phần báo cáo thay đổi.
6. `predictionLog` vẫn được ghi đúng (`game`, `sourceTerm`, `numbers`, `special`, `model`, `mode`).

## Giao nộp
- Các commit theo bước (1 → 5), mỗi bước chạy được độc lập. Chưa push.
- Báo cáo ngắn: bảng so sánh Ngẫu nhiên / Tần suất / GD1 / GD3 ngoài mẫu cho cả 3 game (`--runs=5`), kèm nhận xét GD3 có đáng giữ không.
- Không sửa dữ liệu `json/` và không chạy `npm run reverb`.
- Không có file nào ngoài phạm vi bị thay đổi.

> [!NOTE]
> Xổ số là các sự kiện độc lập; mục tiêu của plan là đo trung thực, không phải tăng độ chính xác dự đoán.
