# Plan giai đoạn 3: hoàn tất sau P2.1

**Bối cảnh:** P2.1 cho kết quả không model nào hơn ngẫu nhiên (xem [results_phase2_1.md](results_phase2_1.md)). Theo cổng đã đặt: **không làm P2.2, không chạy `--final-test`**. Phase này chỉ làm nốt phần vận hành và trung thực hóa.
**Cách làm:** thực hiện **lần lượt T1 → T5**, xong và nghiệm thu một việc mới sang việc sau. Mỗi việc một commit, không push. Không đụng `json/reverb.*.json`, `models/pick*-retrain.json`; thử nghiệm dùng `--model=models/_tmp.json --no-log`.

## Hiện trạng đã kiểm tra
- `json/predictions.jsonl` (gitignored): 35 dòng, `npm run score` chấm được 29, pending 5, 0 dòng hỏng, 1 dòng trùng bị loại.
- 2 bản ghi **nhiễu** (chỉ lọc, không xóa): `models/test.json` (sourceTerm `001`, từ test cũ) và `models/_tmp.json` (từ lần chạy thử, game 645).
- Các dự đoán cũ từ tháng 10 là **hợp lệ** (log trước kỳ quay); không loại bỏ. Mẫu còn rất nhỏ (6–16 mỗi game).
- `package.json` chưa có `wf:*` và `final-test:*` (đã có `compare`, `score`, `test`, `train:all`).
- `docs/locked_test_runs.md` chưa tồn tại (đúng, vì chưa chạy test khóa).

---

## T1. Thêm `wf:*` và `final-test:*` vào `package.json`

1. Đọc `pick645-retrain.js` để xác nhận tên cờ thật (`--wf`, `--final-test`, `--runs`, `--no-log`); **không** thay đổi hành vi code.
2. Thêm:
   - `wf:535|645|655`: `node scripts/analysis/pick<code>-retrain.js --data=json/reverb.<xx>.json --wf --runs=5 --no-log --model=models/_tmp.json`
   - `final-test:535|645|655`: tương tự với `--final-test --no-log --model=models/_tmp.json`.
3. `final-test:*` phải **hỏi xác nhận `y/N`** trước khi chạy (trong script, không chỉ trong tài liệu); nếu chưa có thì thêm vào `--final-test` (đọc từ stdin, không chạy khi không có TTY trừ khi có `--yes`). Mỗi lần chạy ghi một dòng vào `docs/locked_test_runs.md` (ngày, game, commit, seed, kết quả).
4. Xóa `models/_tmp.json` còn sót (nếu có) và đảm bảo `.gitignore` bỏ qua `models/_tmp.json`.
5. Cập nhật bảng lệnh trong `docs/README_training.md` và `CLAUDE.md`.

**Nghiệm thu:** `npm run wf:645` chạy xong (có thể ~vài phút); `npm run final-test:645` trả lời `n` thì thoát không chạy, không ghi `locked_test_runs.md`; `git status` không đổi `models/pick*-retrain.json`; `npm test` vẫn xanh. **Không** chạy `final-test` thật.

---

## T2. Lọc bản ghi nhiễu trong `score`

1. Thêm vào `scorePredictions.js` mặc định **bỏ qua** (và đếm riêng, in ra "bo qua N ban ghi thu nghiem"): bản ghi có `model` kết thúc bằng `_tmp.json` hoặc `test.json`, hoặc `sourceTerm` không tồn tại trong dữ liệu (`source_not_found`) khi `model` không phải model chính thức.
2. Chỉ tính các bản ghi **chính thức**: `model` nằm trong tập `models/pick{45,55,35}-retrain.json` (đối chiếu theo `path.basename`, chuẩn hóa dấu `\` và `/`).
3. Thêm cờ `--include-experimental` để xem lại tất cả.
4. Không sửa hoặc xóa `json/predictions.jsonl`.
5. Thêm test trong `scorePredictions.test.js` cho cả hai nhánh.

**Nghiệm thu:** `npm run score` còn 3 nhóm game, pending chỉ gồm 3 dự đoán retrain thật (kỳ 01027/01592/01427); dòng `_tmp`/`test.json` hiện trong mục "bo qua". Test xanh.

---

## T3. Cảnh báo trung thực trong báo cáo (không đổi thuật toán)

1. Cuối output của `retrain:*` và `predict:*` in một dòng cố định:
   `Luu y: walk-forward (xem docs/results_phase2_1.md) cho thay mo hinh khong khac ngau nhien; day chi la cong cu minh hoa.`
   Nội dung lấy từ một hằng số trong `lib/` để dễ sửa; ẩn được bằng `--quiet-notice`.
2. `README_training.md`: thêm đoạn đầu ghi kết luận P2.1 (3 game, z-score, ngày) và nói rõ **các kỳ xổ số độc lập, mô hình không tăng cơ hội trúng**.
3. `npm run score`: khi chưa đủ 200 dự đoán chính thức mỗi game, in "chua du mau (<200), khong ket luan".

**Nghiệm thu:** chạy `predict:645` thấy dòng cảnh báo; `--quiet-notice` ẩn nó; test hồi quy cập nhật snapshot nếu cần và vẫn xanh.

---

## T4. Quy trình theo dõi tương lai (`score` định kỳ)

1. Thêm `npm run weekly`: `npm run reverb` → `npm run train:all` → `npm run score`. Ghi chú: chạy sau mỗi kỳ quay; dự đoán được log **trước** kỳ quay nên là bằng chứng sạch.
2. `score --write` ghi `json/predictions.scored.json`; thêm mục "theo doi" vào báo cáo: số dự đoán đã chấm / 200 mục tiêu theo game, kèm ước tính ngày đạt 200 (dựa vào lịch quay trung bình của game từ dữ liệu).
3. Đặt mốc xem lại: khi một game có ≥ 200 dự đoán chính thức đã chấm, `score` in "DU MAU: co the danh gia" và z-score kèm ngưỡng z > 2.
4. Ghi vào `README_training.md`: không đọc kết luận trước mốc 200.

**Nghiệm thu:** `npm run weekly` chạy trọn một vòng không lỗi (tạo log dự đoán mới cho kỳ tới, không tạo bản ghi nhiễu); `score` hiển thị tiến độ.

> [!NOTE]
> `weekly` ghi thêm dự đoán vào log thật. Chỉ chạy 1 lần mỗi kỳ để tránh bản ghi trùng (đã có khử trùng, nhưng vẫn nên tránh).

---

## T5. Dọn dẹp cuối và chốt

1. Dựa vào `docs/audit_scripts.md`: liệt kê các script không còn được gọi (`package.json`, import). **Chỉ đề xuất, không xóa**; chờ duyệt.
2. Rà soát `git status`: không còn file thử nghiệm (`models/_tmp.json`, `scratch/before_*.txt`) ngoài ý muốn; `.gitignore` đầy đủ.
3. Cập nhật `CLAUDE.md` mục "Train và dự đoán" cho đúng bảng lệnh cuối cùng.
4. Chạy lần cuối: `npm test`, `npm run score`, `node --check` các file `lib/` và script mới.
5. Báo cáo ngắn: các commit đã làm, kết luận P2.1, danh sách việc chờ duyệt (xóa script thừa, thay vai trò model), và việc đã **cố ý không làm** (P2.2, final-test).

**Nghiệm thu:** `git status` sạch (ngoài thay đổi đã commit), mọi lệnh trong bảng README chạy được.

---

## Ngoài phạm vi
- P2.2 (cải tiến model), `--final-test` thật, đưa kết quả lên UI/`public/`, xóa script, xóa log dự đoán cũ.
- Chỉ xem lại các việc trên khi `score` đạt ≥ 200 dự đoán/game **và** z > 2.
