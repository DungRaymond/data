# Hướng dẫn cho agent trong repo `F:\repo\data`

## Tổng quan

Đây là ứng dụng Next.js 12 tối giản (Pages Router, React 18, JavaScript ESM `"type": "module"`) chỉ phục vụ **1 trang landing page duy nhất** (`/`) hiển thị bộ số đề xuất cho 3 game Vietlott: **Lotto 5/35**, **Mega 6/45**, và **Power 6/55**.

- **Frontend (`pages/index.js`)**: trang tĩnh gọi `GET /api/predictions` ở client để hiển thị bộ số đề xuất, nút sao chép 1 chạm (format `momo 535 k1 s xx xx xx xx xx-đb` cho 5/35 và `momo 645/655 k1 s xx xx xx xx xx xx` cho 6/45 & 6/55), thông tin giữ/thay số, phương án phụ và lưu ý thống kê. Toàn bộ đồ thị (`/graph`), trang Legacy (`/legacy`), và kết nối Supabase đã được gỡ bỏ có chủ đích.
- **API (`pages/api/predictions.js`)**: `GET /api/predictions` đọc file `json/predictions.json` (cache trong bộ nhớ theo `mtimeMs:size`).
- **Pipeline nền (`getResultData/` + `scripts/analysis/`)**: lấy kết quả mới từ Vietlott, cập nhật vé nuôi trong `json/persistent-tickets.json`, xuất ra `json/predictions.json`, rồi commit & push lên `origin/main` để trigger deploy/rebuild.

## Quy tắc thuật toán & bất biến quan trọng

1. **Bộ số chính (`5/35`, `6/45`, `6/55`) — Stage 1 + Chu kỳ ngắn (50–75 kỳ) + Cặp/Bộ ba nổi trội + Bù lệch phối Trội/Chìm (`DOM/COV`)**:
   - Tính trọng số kết hợp **Stage 1** (toàn bộ lịch sử), **Stage 2** (chu kỳ ngắn: `partition [75]` cho `5/35`, `recent [50]` cho `6/45` và `6/55` trong `RECOMMENDED_BLOCK_CONFIG` của `scripts/analysis/lib/blockWeight.js`), **trọng số bộ ba nổi trội trong chu kỳ hiện hành** (`tripletWeight = 0.12`), và **chọn tỷ lệ phối `DOM/COV` theo mức lệch thiếu nhân quả** (`roleHitQuant.js`: so sánh số lần xuất hiện thực tế với kỳ vọng siêu bội `E[k]` để ưu tiên cấu hình lệch thiếu nhất trong nhóm `2/4, 3/3, 4/2` cho `6/45, 6/55` và `2/3, 3/2` cho `5/35`, với `dynBalanceShare = 1.0`, `roleLiftBeta = -0.10`).
   - Luôn đảm bảo tổ hợp được chọn **chưa từng xuất hiện** trong lịch sử (`reverb.*.json`).
2. **Chiến lược vé nuôi (`scripts/analysis/lib/ticketEngine.js`, `persistentTicket.js`)**:
   - Giữ cố định 1 bộ số qua các kỳ; chỉ khi có `>= 1` số chính trùng kết quả quay mới thì mới đánh giá lại **riêng các số vừa trúng** (`keepMargin = 0.002`) để quyết định giữ (`KEEP`) hay thay (`REPLACE`), giữ nguyên các số không trúng và luôn đảm bảo tổ hợp mới chưa từng xuất hiện.
   - **KHÔNG BAO GIỜ chạy `--reset`** trừ khi người dùng yêu cầu rõ, vì `--reset` sẽ xóa lịch sử theo dõi vé đang nuôi trong `json/persistent-tickets.json`.
3. **Số đặc biệt Lotto 5/35 (`scripts/analysis/lib/special535.js`)**:
   - **Không nuôi cố định**. Luôn dự đoán **mới mỗi kỳ** bằng mô hình softmax NN cũ (`window=1, hidden=64, epochs=30, seed=1`).
4. **Trung thực thống kê**:
   - Mọi kỳ quay xổ số là độc lập và ngẫu nhiên đều; hệ thống chỉ mang tính minh họa thống kê, **không** làm tăng xác suất trúng thưởng hay kỳ vọng lợi nhuận (EV) dài hạn. Luôn giữ lưu ý này trên UI và khi báo cáo kết quả.

## Cấu trúc thư mục

- `pages/index.js`: landing page duy nhất.
- `pages/api/predictions.js`: endpoint `GET /api/predictions`.
- `pages/_app.js`, `pages/_document.js`, `styles/global.css`, `next.config.cjs`: vỏ Next.js tối giản (`lang="vi"`).
- `getResultData/`:
  - `updateReverb.js`: CLI cập nhật `json/reverb.{35,45,55}.json` từ `vietlott.vn`.
  - `vietlott.js`: parser HTML, validate miền số, retry/timeout `20s`, ghi atomic `.tmp` + `rename`.
- `scripts/analysis/`:
  - `persistentTicket.js`: cập nhật `json/persistent-tickets.json`, xuất `json/predictions.json`, và chạy `--backtest`.
  - `lib/`: `blockWeight.js`, `roleHitQuant.js`, `ticketEngine.js`, `special535.js`, `encoding.js`, `gameConfig.js`, `nn.js`, `rng.js`, `options.js`, `baselines.js`, `statsTests.js`, `csvExport.js`.
  - `prediction.test.js`: bộ unit test `node:test`.
- `json/`:
  - `reverb.35.json`, `reverb.45.json`, `reverb.55.json`: dữ liệu lịch sử từng kỳ quay.
  - `persistent-tickets.json`: trạng thái vé nuôi đang theo dõi.
  - `predictions.json`: payload JSON phục vụ `/api/predictions` và `/`.
- `utils/`: thư mục cá nhân của người dùng — **giữ nguyên, không sửa/xóa**.
- `CLINE_AUTO_PREDICT.md`: bộ prompt tự động cập nhật bộ số tối ưu cho **Cline + Nemotron 3.5 Lightning**.
- `work_log.md`: nhật ký trạng thái hiện tại, lịch sử các quyết định kiến trúc và checklist cho phiên mới.

## Lệnh npm

```bash
npm run dev          # Next dev server tại port 3000
npm run build        # Production build
npm run lint         # ESLint
npm test             # Unit test (node --test "scripts/analysis/prediction.test.js")

npm run reverb       # Lấy kết quả mới cho cả 3 game
npm run reverb:dry   # Dry-run kiểm tra kết quả mới
npm run ticket       # Cập nhật vé nuôi + xuất json/predictions.json (KHÔNG dùng --reset)
npm run ticket:backtest
npm run update       # Chạy reverb + ticket cho cả 3 game
npm run update:535   # Cập nhật riêng Lotto 5/35
npm run update:645   # Cập nhật riêng Mega 6/45
npm run update:655   # Cập nhật riêng Power 6/55
```

## Lịch tự động hóa (Asia/Bangkok)

Việc tự động hóa cập nhật bộ số đang được chuyển từ Antigravity sidecars (`~/.gemini/config/sidecars/`) sang **Cline (dùng Nemotron 3.5 Lightning)** theo bộ prompt trong `CLINE_AUTO_PREDICT.md`, giữ nguyên 3 khung giờ chuẩn (`Asia/Bangkok`):

- **Lotto 5/35**: hằng ngày lúc `13:30` và `21:30` → chạy `npm run update:535`, commit & push `origin/main`.
- **Power 6/55**: Thứ Ba, Thứ Năm, Thứ Bảy lúc `20:00` → chạy `npm run update:655`, commit & push `origin/main`.
- **Mega 6/45**: Thứ Tư, Thứ Sáu, Chủ Nhật lúc `20:00` → chạy `npm run update:645`, commit & push `origin/main`.

> Lưu ý: Tắt 3 automation cũ bên Antigravity (`vietlott-535-prediction`, `vietlott-655-prediction`, `vietlott-645-prediction`) khi đã chạy bên Cline để tránh chạy trùng và xung đột push git.

## Ràng buộc môi trường & code

- **OS / Shell**: Windows PowerShell 5.1 — **không dùng** `&&` hoặc `||` trực tiếp trong command line; dùng `;` hoặc kiểm tra `$LASTEXITCODE` (trong `package.json` scripts `&&` chạy dưới `cmd.exe` bình thường).
- **Next.js 12**: trong `pages/api/*.js`, dùng `import fs from "fs"` và `import path from "path"` (không dùng prefix `node:`).
- **Bảo mật**: không bao giờ commit `.env.local` hay động chạm `utils/`.
