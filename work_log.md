# Work Log — `F:\repo\data`

Tài liệu tóm tắt nhanh bối cảnh, trạng thái hiện tại và lịch sử thay đổi để bất kỳ phiên làm việc mới nào cũng có thể bắt nhịp ngay lập tức.

---

## 1. Snapshot hiện tại (`2026-12-24`)

- **Branch & Remote**: `main` → `https://github.com/DungRaymond/data.git` (`origin/main`), commit mới nhất trên remote: `bb363f28` (`chore(535): update draw and prediction`).
  - Thay đổi local chưa commit: `pages/index.js` (cập nhật định dạng copy `momo 535/645/655 k1 s ...`).
- **Kiến trúc ứng dụng**: Next.js 12 tối giản **1 trang + 1 API**:
  - `pages/index.js` (`/`) fetch `GET /api/predictions` (`pages/api/predictions.js`) đọc từ `json/predictions.json`.
  - Dependencies chỉ còn `next`, `react`, `react-dom` (cùng devDependencies lint/TS).
- **Trạng thái dữ liệu & vé nuôi hiện hành** (từ `json/predictions.json`, sau nâng cấp chu kỳ ngắn `50–75` + cặp/bộ ba nổi trội):
  - **Lotto 5/35** (`1.086` kỳ, mới nhất `#01086` ngày `23/12/2026`: `01-13-14-26-31 | ĐB 05`, `partition [75] + trip(75)`):
    - Bộ số chính nuôi: **`03 - 10 - 15 - 34 - 35`** (`COV=[03,35]`, `DOM=[10,15,34]`, điểm `0.5828`, giữ `5` kỳ từ `#01081`; lần trúng gần nhất `#01085` trùng `03, 15` → giữ cả 2).
    - Số đặc biệt (dự đoán mới bằng NN cũ): **`06`** (`13.35%`).
  - **Mega 6/45** (`1.605` kỳ, mới nhất `#01605` ngày `23/12/2026`: `01-22-23-36-39-41`, `recent [50] + trip(50)`):
    - Bộ số chính nuôi: **`08 - 19 - 20 - 24 - 27 - 36`** (`COV=[08,19,24]`, `DOM=[20,27,36]`, điểm `0.6504`, giữ `1` kỳ từ `#01604`; `#01605` trùng `36` → giữ `36`).
  - **Power 6/55** (`1.440` kỳ, mới nhất `#01440` ngày `22/12/2026`: `05-18-19-21-44-45`, `recent [50] + trip(50)`):
    - Bộ số chính nuôi: **`11 - 18 - 22 - 32 - 34 - 48`** (`DOM=[11,18,34]`, `COV=[22,32,48]`, điểm `0.6289`, giữ `1` kỳ từ `#01439`; `#01440` trùng `18` → giữ `18`).
- **Trạng thái kiểm tra gần nhất**:
  - `npm test` (`scripts/analysis/prediction.test.js`): **6/6 pass**.
  - `npm run lint`: **0 errors, 0 warnings**.
  - `npm run build`: build sạch (`/` static, `/api/predictions` lambda).
- **Lịch tự động (Automations)** (múi giờ `Asia/Bangkok`):
  - Chuyển quy trình chạy tự động từ Antigravity sidecars sang **Cline (Nemotron 3.5 Lightning)** qua bộ prompt trong `CLINE_AUTO_PREDICT.md` (nhớ tắt 3 automation cũ bên Antigravity: `vietlott-535-prediction`, `vietlott-655-prediction`, `vietlott-645-prediction`).
  - Lịch giữ nguyên: `535` hằng ngày `13:30` & `21:30`; `655` T3/T5/T7 `20:00`; `645` T4/T6/CN `20:00`.

---

## 2. Lịch sử quyết định & thay đổi chính

1. **Nghiên cứu kiểm định & chuyển sang chiến lược vé nuôi Stage 1 + Block 200 (`1a2f9964`)**:
   - Đánh giá walk-forward + Bonferroni xác nhận xổ số là ngẫu nhiên đều, các mô hình ML/NN không thắng baseline ngẫu nhiên một cách có ý nghĩa thống kê.
   - Chốt hướng **nuôi bền vững 1 bộ số chưa từng xuất hiện** dựa trên trọng số **Stage 1** (toàn bộ lịch sử) + **Stage 2** (khối 200 kỳ cân bằng `DOM`/`COV`), chỉ đánh giá lại **các số vừa trúng** (`keepMargin = 0.002`).
   - Riêng **số đặc biệt Lotto 5/35** giữ cơ chế dự đoán **mới mỗi kỳ** bằng legacy softmax NN (`special535.js`), không nuôi cố định.
2. **Audit toàn diện & tách route đồ thị sang `/graph` (`73325b2f`)**:
   - Sửa lỗi `partition` `isHotRole` trong `blockWeight.js`, thêm tích lũy Stage 1 tăng dần, sửa bù nhiều kỳ số đặc biệt `535`, tách module thuần zero-I/O (`encoding.js`, `ticketEngine.js`, `special535.js`).
   - Từng chuyển toàn bộ route thống kê/Legacy sang `/graph/*` để `/` chỉ hiển thị đề xuất.
3. **Tinh giản triệt để thành 1 landing page + API + pipeline tối giản (`99bcfc80`, `c41677d2`)**:
   - Theo yêu cầu người dùng không dùng đồ thị nữa: xóa toàn bộ `/graph/*`, `/legacy/*`, `modules/`, `lib/`, `supabase/`, `ratio/`, `scripts/pipeline/`, `scripts/checks/`, `scripts/lookup/`, `models/`, `docs/`, `public/`, `snapshots/`, `data/`, các file tổng hợp dư trong `json/`, và 90 package npm không còn dùng (`@mui/*`, `chart.js`, `chartist`, `axios`, `swr`).
   - Giữ nguyên toàn bộ thư mục `utils/` (chứa ghi chú cá nhân của người dùng).
4. **Rút ngắn chu kỳ xuống `50–75` kỳ & chấm điểm cặp/bộ ba nổi trội theo chu kỳ (`blockWeight.js`, `pages/index.js`)**:
   - Qua khảo sát backtest Dev + Holdout trên cửa sổ ngắn hơn, chuyển `535` sang `partition [75] + trip(75)` (Holdout `0.784`, `z=+1.36`), `645` sang `recent [50] + trip(50)` (Holdout `0.797`, `>=2=20.3%`), và `655` sang `recent [50] + trip(50)` (Holdout `0.712`, `>=2=13.7%`, `z=+1.16`).
   - Hiển thị chip các cặp & bộ ba nổi trội nhất trong chu kỳ hiện hành ngay trên từng thẻ của `pages/index.js`.
5. **Đổi định dạng nút copy & chuyển tự động hóa sang Cline (`pages/index.js`, `CLINE_AUTO_PREDICT.md`)**:
   - Cập nhật `formatCopyText` trong `pages/index.js` sang `momo 535 k1 s xx xx xx xx xx-đb` và `momo 645/655 k1 s xx xx xx xx xx xx`.
   - Tạo `CLINE_AUTO_PREDICT.md` với bộ prompt tối ưu cho **Cline + Nemotron 3.5 Lightning** để thay thế 3 automation bên Antigravity.

---

## 3. Checklist cho phiên làm việc mới

1. **Khi người dùng hỏi dự đoán hôm nay / chạy cập nhật thủ công**:
   - Chạy `npm run update` (hoặc `npm run update:535` / `645` / `655`). **Không dùng `--reset`**.
   - Nếu cần cập nhật web production: commit `json/reverb.*.json`, `json/persistent-tickets.json`, `json/predictions.json` rồi `git push origin main`.
2. **Trước khi đọc/sửa code**:
   - Đọc `CLAUDE.md` và kiểm tra `git status --short`.
   - Không chạm `utils/` và không commit `.env.local`.
3. **Kiểm tra trước khi commit thay đổi code**:
   - Chạy `npm test`, `npm run lint`, và `npm run build`.
