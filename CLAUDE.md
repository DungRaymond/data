# Hướng dẫn cho agent trong repo `F:\repo\data`

## Tổng quan

Đây là ứng dụng Next.js 12 tối giản (Pages Router, React 18, JavaScript ESM `"type": "module"`) chỉ phục vụ **1 trang landing page** (`/`) hiển thị bộ số đề xuất cho Vietlott `5/35`, `6/45`, `6/55`.

- Frontend (`pages/index.js`) gọi `GET /api/predictions` (`pages/api/predictions.js`) để đọc file tĩnh `json/predictions.json` (cache theo `mtimeMs` + `size`).
- Toàn bộ việc lấy kết quả mới và chạy tính toán dự đoán được thực hiện ở backend/CLI (`getResultData/` + `scripts/analysis/`), ghi ra `json/persistent-tickets.json` và `json/predictions.json`, sau đó commit & push lên `origin/main`.

## Cấu trúc chính

- `pages/index.js`: landing page duy nhất hiển thị 3 thẻ bộ số đề xuất (`5/35`, `6/45`, `6/55`), nút sao chép 1 chạm và lưu ý thống kê.
- `pages/api/predictions.js`: endpoint `GET /api/predictions` trả về `json/predictions.json`.
- `getResultData/`:
  - `updateReverb.js`: CLI cập nhật kết quả mới từ Vietlott vào `json/reverb.{35,45,55}.json`.
  - `vietlott.js`: parser HTML + retry/timeout + atomic write.
- `scripts/analysis/`:
  - `persistentTicket.js`: engine vé nuôi Stage 1 + Block 200 (chỉ đánh giá lại số vừa trúng, riêng số đặc biệt `5/35` dự đoán mới mỗi kỳ bằng NN cũ); cập nhật `json/persistent-tickets.json` và xuất `json/predictions.json`.
  - `lib/`: `blockWeight.js`, `ticketEngine.js`, `special535.js`, `encoding.js`, `gameConfig.js`, `nn.js`, `rng.js`, `options.js`, `baselines.js`, `statsTests.js`, `csvExport.js`.
  - `prediction.test.js`: bộ unit test `node:test`.
- `json/`:
  - `reverb.35.json`, `reverb.45.json`, `reverb.55.json`: dữ liệu lịch sử từng kỳ quay.
  - `persistent-tickets.json`: trạng thái vé nuôi đang theo dõi.
  - `predictions.json`: output tổng hợp cho API `/api/predictions` và trang `/`.

## Lệnh npm

```bash
npm run dev          # Next dev server tại port 3000
npm run build        # Production build
npm run lint         # ESLint
npm test             # Unit test (node --test scripts/analysis/prediction.test.js)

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

- **Lotto 5/35**: hằng ngày lúc `13:30` và `21:30` (`npm run update:535` → commit & push).
- **Power 6/55**: Thứ Ba, Thứ Năm, Thứ Bảy lúc `20:00` (`npm run update:655` → commit & push).
- **Mega 6/45**: Thứ Tư, Thứ Sáu, Chủ Nhật lúc `20:00` (`npm run update:645` → commit & push).
