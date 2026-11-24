# Plan giai đoạn 2: sau refactor train/dự đoán

**Điều kiện tiên quyết:** hoàn thành [plan_refactor_training.md](plan_refactor_training.md) (có `scripts/analysis/lib/`, `--seed`, `--runs`, holdout mặc định, baseline).
**Repo:** `F:\repo\data`. JS ESM, không thêm dependency.

Thứ tự: **P2.4 (độc lập, làm ngay) → P2.1 (cổng quyết định) → P2.2 và P2.3 (có điều kiện) → P2.5 (xuyên suốt, hoàn thiện cuối)**.

## Chiến lược đánh giá (áp dụng cho mọi phase)

Chia dữ liệu theo thời gian thành 3 vùng, mỗi vùng một vai trò. **Không** dùng một đoạn holdout cố định cho mọi việc.

| Vùng | Phạm vi | Dùng để | Quy tắc |
|---|---|---|---|
| **Phát triển** | mọi kỳ **trước** `lockedTestFrom` | train, chọn tham số, so sánh biến thể | đánh giá bằng **walk-forward** (bên dưới) |
| **Test khóa** | `lockedTestFrom` → kỳ mới nhất tại 24/11/2026 | xác nhận một quyết định đã chốt | chỉ chạy bằng `--final-test`; mỗi lần chạy đều ghi vào `docs/locked_test_runs.md`; **không** chỉnh model theo kết quả rồi chạy lại |
| **Tương lai** | các kỳ quay **sau** 24/11/2026 | bằng chứng cuối cùng, không thể rò rỉ | chấm bằng `npm run score` (P2.4) trên dự đoán đã log trước ngày quay |

Mốc test khóa (đã kiểm tra trên dữ liệu hiện tại):

| Game | `lockedTestFrom` | Ngày | Số kỳ test khóa |
|---|---|---|---|
| 535 | `00878` | 10/09/2026 | 150 (00878–01027) |
| 645 | `01393` | 15/08/2025 | 200 (01393–01592) |
| 655 | `01228` | 12/08/2025 | 200 (01228–01427) |

Các kỳ mới quay về sau **không** thêm vào test khóa; chúng thuộc vùng tương lai.

**Walk-forward trong vùng phát triển** (thay cho một đoạn holdout đơn):
- Bắt đầu đánh giá từ kỳ thứ `S` = 500 (535: 400). Cứ mỗi `K` = 50 kỳ: train lại trên **mọi kỳ trước đó**, dự đoán `K` kỳ kế tiếp.
- Gộp tất cả dự đoán lại → khoảng 700–1000 kỳ ngoài mẫu mỗi game (645/655), nhiều hơn hẳn một đoạn 300 kỳ, nên sai số nhỏ hơn.
- Báo cáo thêm theo từng nửa (nửa đầu / nửa sau của walk-forward) để kiểm tra kết quả có ổn định theo thời gian không.
- Chọn tham số (P2.2): tách walk-forward thành nửa đầu để chọn, nửa sau để xác nhận. Thay đổi chỉ được giữ nếu tốt hơn ở **cả hai nửa**.

**Ngưỡng kết luận:**
- Model được coi là "hơn ngẫu nhiên" khi z > 2 trên walk-forward **và** không thua Tần suất, **và** sau đó z > 2 trên test khóa (một lần chạy).
- Có nhiều phép so sánh (3 game × nhiều biến thể), nên dùng ngưỡng z > 3 nếu thử trên 10 biến thể trở lên (hiệu chỉnh Bonferroni gần đúng).
- Vùng tương lai: chỉ kết luận khi mỗi game có ≥ 200 dự đoán đã chấm; trước đó chỉ theo dõi.

**Bản ghi dự đoán chính thức:** chỉ lệnh `npm run retrain:*` / `predict:*` (mặc định, không cờ thử nghiệm) mới ghi log. Mọi lần chạy thử nghiệm phải dùng `--no-log`. Mỗi bản ghi lưu `version`, `seed`, commit hash, để biết dự đoán sinh ra từ phiên bản code nào.

```
refactor ──> P2.1 (đo, quyết định) ──┬─> P2.2 (cải tiến model)  [chỉ nếu có tín hiệu]
                                     └─> P2.3 (đồng bộ poolnn/cluster/...)
P2.4 (chấm dự đoán đã log) chạy song song, không phụ thuộc
P2.5 (test + tài liệu) làm dần theo từng phase
```

---

## P2.4 Chấm dự đoán đã log (làm ngay, độc lập)

**Hiện trạng**
- `scripts/analysis/predictionLog.js` ghi `json/predictions.jsonl` (append). Record: `game`, `sourceTerm`, `numbers`, `special`, `model`, `mode` (`retrain`|`predict`), `predictedAt`.
- `game` hiện là `"35"`, `"45"`, `"55"` (theo `MAIN_MAX`), không phải `535/645/655`.
- Mỗi lần chạy `retrain`/`predict` đều append một dòng, nên sẽ có **bản ghi trùng** (cùng game + sourceTerm + mode) khi chạy lại nhiều lần.
- Dự đoán là cho kỳ **ngay sau** `sourceTerm`.

**Việc cần làm**
1. Thêm `scripts/analysis/scorePredictions.js` (script `npm run score`):
   - Đọc `json/predictions.jsonl`, bỏ qua dòng hỏng (đếm và in số dòng bị bỏ).
   - Ánh xạ `game` → file dữ liệu: 35→`reverb.35.json`, 45→`reverb.45.json`, 55→`reverb.55.json`.
   - Kỳ mục tiêu = kỳ đứng ngay sau `sourceTerm` trong dữ liệu (so theo thứ tự, không cộng số học trên chuỗi term). Chưa có kỳ đó thì trạng thái `pending`.
   - Tính số trúng (so `numbers` với `jackpot` của kỳ mục tiêu); với 535 tính thêm trúng số đặc biệt nếu `special` có.
   - Khử trùng: cùng `(game, sourceTerm, mode, model)` chỉ lấy **bản ghi mới nhất**; in số bản bị loại.
   - Báo cáo theo game × mode: số dự đoán đã chấm, phân phối trúng 0..N, trung bình, tỷ lệ ≥ 2 so với ngẫu nhiên (siêu bội), z-score; danh sách `pending`.
2. Mở rộng record log (không phá bản cũ): thêm `seed`, `commit` (`git rev-parse --short HEAD`, bỏ qua nếu lỗi), `holdoutMetric` (nếu có), `version` (số 2). Script chấm xử lý được cả bản ghi cũ thiếu trường.
3. Thêm cờ `--write` để ghi kết quả vào `json/predictions.scored.json` (không sửa `predictions.jsonl`).
4. Thêm `--no-log` cho `retrain`/`predict` để chạy thử không làm bẩn log.

**Nghiệm thu**
- Chạy trên `predictions.jsonl` thật không lỗi; dữ liệu mẫu có test (xem P2.5).
- Bản ghi trùng được khử đúng; `pending` hiển thị đúng khi chưa có kỳ mới.
- Ghi chú trong báo cáo: mẫu nhỏ nên chưa kết luận được gì, chỉ theo dõi dài hạn.

---

## P2.1 Đánh giá và quyết định (cổng)

**Việc cần làm**
0. Tạo `scripts/analysis/lib/walkForward.js` và tích hợp vào các script retrain:
   - Hàm `walkForward({ draws, cfg, game, start, step, end, buildModel, predict })`: với mỗi khối `[t, t+step)` trong `[start, end)`, train **mô hình mới** trên `draws[0, t)` (gồm cả GD1 và GD3 nếu bật), dự đoán từng kỳ trong khối, ghi lại số trúng. Trả về danh sách `{ term, index, matches }`.
   - `end` mặc định = chỉ số của `lockedTestFrom` (không bao giờ vượt qua mốc khóa, trừ khi có `--final-test`).
   - Mặc định `start` = 500 (535: 400), `step` = 50. Tham số CLI: `--wf`, `--wf-start=N`, `--wf-step=K`, `--half=select|confirm|all` (mặc định `all`). `select` = nửa đầu, `confirm` = nửa sau, chia theo số kỳ dự đoán.
   - Baseline (Tần suất, Ngẫu nhiên) chạy trên **đúng cùng các kỳ** của walk-forward.
   - In bảng: Ngẫu nhiên / Tần suất / NN-GD1 / NN-GD3 cho nửa đầu, nửa sau và toàn bộ, kèm z-score.
   - Có `--runs=K` thì gộp K seed: trung bình ± độ lệch chuẩn.
   - Kiểm tra trong test (P2.5): không mô hình nào được train trên kỳ ≥ kỳ đang dự đoán.
1. Tạo `scripts/analysis/compareModels.js` (`npm run compare`): với mỗi game gọi `walkForward` trên vùng phát triển, `--runs=10` (seed 1..10), thu: Ngẫu nhiên / Tần suất / NN-GD1 / NN-GD3 (có và không `--no-stage3`).
2. Với mỗi dòng báo cáo: trung bình, độ lệch chuẩn giữa các seed, tỷ lệ ≥ 2 số, z-score so với kỳ vọng ngẫu nhiên (σ siêu bội), tách theo nửa đầu / nửa sau của walk-forward. Áp dụng ngưỡng trong mục "Chiến lược đánh giá".
3. Chỉ khi walk-forward đạt ngưỡng: chạy `--final-test` **một lần** cho cấu hình đã chốt, ghi vào `docs/locked_test_runs.md`.
4. Xuất `docs/results_phase2_1.md` (bảng 3 game) và một **kết luận có điều kiện**:
   - NN không thắng Tần suất/Ngẫu nhiên có ý nghĩa → đề xuất ngừng đầu tư P2.2; cân nhắc giữ NN chỉ như công cụ minh họa; P2.3 chỉ đồng bộ chuẩn đo, không tối ưu model.
   - NN thắng ổn định ở walk-forward và test khóa → cho phép làm P2.2.
5. Lưu ý đa so sánh: nếu chỉ một vài ô vượt ngưỡng thì coi là nhiễu.

**Nghiệm thu:** file kết quả có đủ 3 game, seed cố định nên chạy lại ra số giống nhau; kết luận được viết rõ ràng.

---

## P2.2 Cải tiến model (chỉ khi P2.1 cho tín hiệu)

Làm từng thử nghiệm riêng, mỗi thử nghiệm đều đo bằng `compareModels` (walk-forward, cùng seed); **thay đổi chỉ được giữ nếu tốt hơn ở cả nửa chọn và nửa xác nhận của walk-forward**. Test khóa chỉ dùng một lần cho cấu hình cuối cùng. Nếu không cải thiện, revert và ghi vào `docs/results_phase2_2.md`.

| # | Thử nghiệm | Ghi chú |
|---|---|---|
| a | Loss: sigmoid/softmax + cross-entropy thay vì MSE | thêm `--loss=mse|ce`, mặc định giữ `mse` |
| b | `window` 1/3/6/12, `hidden` 32/64/128, `lr` | quét lưới nhỏ trên tập validation, không chạm holdout |
| c | Early stopping + validation theo thời gian | validation = đoạn cuối của phần train; tách rõ với holdout |
| d | Walk-forward: train lại định kỳ mỗi K kỳ, đo từng bước | thay cho một lần train rồi đo |
| e | `bestCombination`: bỏ lọc tổ hợp đã ra; bỏ hoặc hiệu chỉnh `exp(-0.288 z²)` | thêm cờ để so sánh, mặc định giữ nguyên |
| f | Ensemble nhiều seed (trung bình điểm đầu ra) | chi phí thời gian tăng; ghi lại thời gian chạy |

**Quy tắc:** quét tham số chỉ dùng nửa chọn của walk-forward, **không bao giờ** nhìn test khóa (tránh rò rỉ). Thêm cờ cho mọi thay đổi, không đổi mặc định cho đến khi có bằng chứng.

**Nghiệm thu:** báo cáo từng thử nghiệm (giữ/bỏ + số liệu); mặc định chỉ đổi khi có bằng chứng ở cả 3 game hoặc ghi rõ game nào.

---

## P2.3 Đồng bộ các script cùng loại

**Phạm vi:** `scripts/analysis/pick{535,645,655}-poolnn.js` (~24KB mỗi file), `pick535.js`, `pick645.js`, `pick655.js`, `pick535-cluster/independent/horizon.js`, `pick645-cluster.js`, `pick655-cluster.js` (ở thư mục gốc repo).

**Việc cần làm**
1. **Khảo sát trước (không sửa code):** lập bảng trong `docs/audit_scripts.md`: mỗi script có gì trùng với `lib/` (mạng, option, đánh giá), có dùng `Math.random` không, có tự in số "trong mẫu" gây hiểu nhầm không, còn được gọi từ `package.json` không.
2. **Poolnn:** 3 file giống nhau gần hết → gộp thành một entry theo `gameConfig`, dùng `lib/nn.js`, `lib/options.js`, `lib/rng.js`. Giữ nguyên tham số CLI (`--data`, `--epochs`) và script `nn:535/645/655` trong `package.json`.
3. Áp dụng cùng chuẩn: `--seed`, đánh giá ngoài mẫu, baseline, không in số trong mẫu như số chính.
4. Script không còn dùng (không nằm trong `package.json`, không được import): **chỉ đề xuất** trong audit, **không xóa** khi chưa được duyệt.
5. Giữ nguyên đầu ra của các script `pick*.js`, `cluster`, `horizon` nếu UI hoặc script khác đang phụ thuộc (kiểm tra `grep` trước khi đổi).

**Nghiệm thu:** `npm run nn:*` chạy cho 3 game; cùng seed → cùng kết quả; không còn bản copy mạng NN thứ hai trong repo (ngoại trừ file bị đánh dấu "legacy" trong audit).

---

## P2.5 Kiểm thử tự động và tài liệu (xuyên suốt)

**Test** (dùng `node:test` + `node:assert`, không thêm dependency; thêm script `npm test` chạy `node --test scripts/analysis`):
1. `rng.js`: cùng seed → cùng dãy; khác seed → khác dãy; giá trị trong [0,1).
2. `nn.js`: đạo hàm đúng (so với gradient số trên mạng nhỏ); mạng nhỏ học được bài toán đơn giản (loss giảm); `restoreNetwork` từ chối model hỏng/kích thước sai; `cloneNetwork` độc lập với bản gốc.
3. `evaluate.js`: `bestCombination` không trả tổ hợp đã có trong `historySet`; `randomMatchDistribution` có tổng = 1; `encodeWindow` đúng chỉ số.
4. `baselines.js`: không dùng dữ liệu tương lai (kiểm tra bằng dữ liệu nhỏ dựng sẵn).
5. `predictionLog` (đã có) + `scorePredictions` (P2.4): khử trùng, `pending`, tính trúng đúng, đọc được bản ghi cũ.
6. **Test hồi quy:** chạy toàn bộ pipeline trên dữ liệu nhỏ cố định (fixture ~150 kỳ trong `scripts/analysis/__fixtures__/`) với seed cố định, so với snapshot số liệu; chạy dưới ~30 giây.

**Tài liệu**
- Thêm mục "Train và dự đoán" vào `CLAUDE.md`: lệnh, tham số (`--seed`, `--runs`, `--holdout`, `--no-stage3`, `--no-log`), cách đọc báo cáo (số chính là ngoài mẫu), cấu trúc `lib/`.
- `docs/README_training.md`: quy trình hằng ngày (`npm run reverb` → `retrain:*` → `score`), ý nghĩa các chỉ số, **giới hạn** (các kỳ độc lập, kết quả chỉ ngang ngẫu nhiên nếu P2.1 xác nhận).
- Cập nhật mục `package.json`: `compare`, `score`, `test`, và một lệnh gộp `train:all` (retrain 3 game theo thứ tự).

**Ngoài phạm vi:** đưa kết quả lên UI/`public/` (chỉ cân nhắc sau khi P2.1 cho thấy số liệu đáng tin; nếu làm phải có dòng cảnh báo ngay trên giao diện).

---

## Quy tắc chung cho mọi phase
- Mỗi việc một nhánh hoặc commit riêng, chạy được độc lập; không push.
- Không ghi đè `models/pick*-retrain.json`, `json/reverb.*.json` khi thử nghiệm; dùng `--model=models/_tmp.json` và `--no-log`.
- Không chạy `npm run reverb` hay migrate Supabase trong các phase này.
- Mọi kết luận về hiệu quả phải dựa vào số liệu **ngoài mẫu**, ghi rõ seed, số kỳ holdout và số lần chạy.
- Hành vi mặc định chỉ đổi khi có bằng chứng; mọi thay đổi khác đưa vào cờ.

> [!NOTE]
> Xổ số là các sự kiện độc lập. Nếu P2.1 cho thấy model không hơn baseline, kết luận đúng là dừng tối ưu model, không phải cố tìm tham số "thắng".

---

## Các lệnh sau khi hoàn thành (nghiệm thu chung)

Mọi logic ở mục "Chiến lược đánh giá" phải có sẵn trong code; người dùng **chỉ cần chạy lệnh**, không phải tự chia dữ liệu hay tính mốc. Thêm vào `package.json`:

| Lệnh | Việc | Đo trên |
|---|---|---|
| `npm run reverb` | cập nhật dữ liệu (đã có) | – |
| `npm run retrain:535/645/655` | train trên toàn bộ dữ liệu, lưu model, log dự đoán kỳ tới; in báo cáo nhanh | 300 kỳ (535: 200) ngay trước mốc khóa |
| `npm run train:all` | `reverb` rồi retrain 3 game | như trên |
| `npm run predict:535/645/655` | dự đoán từ model đã lưu (đã có) | – |
| `npm run wf:535/645/655` | walk-forward đầy đủ cho 1 game (`--wf --runs=5 --no-log`) | vùng phát triển, nửa đầu/nửa sau/toàn bộ |
| `npm run compare` | P2.1: so sánh mọi biến thể, 3 game, 10 seed, xuất `docs/results_phase2_1.md` | vùng phát triển |
| `npm run final-test:535/645/655` | chạy test khóa (`--final-test --no-log`), hỏi xác nhận `y/N` trước khi chạy, ghi `docs/locked_test_runs.md` | test khóa |
| `npm run score` | chấm các dự đoán đã log | các kỳ mới quay |
| `npm test` | toàn bộ test (P2.5) | fixture |

Mốc khóa nằm trong `scripts/analysis/lib/gameConfig.js` (`lockedTestFrom`) và **không** tự dịch khi có kỳ mới. Chỉ `wf:*`/`compare`/`final-test:*` chạy lâu; ghi thời gian chạy ước tính vào `docs/README_training.md`.
