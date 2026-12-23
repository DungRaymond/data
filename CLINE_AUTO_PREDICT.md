# Cline Auto-Predict Prompts (Nemotron 3.5 Lightning)

Bộ prompt thiết kế riêng cho **Cline** chạy model **Nemotron 3.5 Lightning** (model nhẹ/nhanh — cần hướng dẫn **tuần tự, rõ từng bước, lệnh PowerShell 5.1 chính xác, không mơ hồ**) để tự động lấy kết quả Vietlott mới, cập nhật bộ số dự đoán, commit và push lên `origin/main`.

---

## 1. Prompt Tổng Quát (Tự nhận diện theo giờ `Asia/Bangkok` hoặc chạy cả 3 game)

Dán prompt dưới đây khi muốn Cline tự kiểm tra lịch hôm nay (hoặc khi chạy thủ công):

```text
You are running an automated Vietlott draw & prediction update in workspace `F:\repo\data`.
Environment: Windows PowerShell 5.1. NEVER use `&&` or `||` in shell commands; use `;` or separate commands and check `$LASTEXITCODE`.

STRICT SAFETY RULES:
- NEVER run `--reset` on `persistentTicket.js`.
- NEVER edit any `.js`, `.css`, `.md`, or config files.
- NEVER touch `utils/` or `.env.local`.
- NEVER run `git add -A` or `git add .`. Only stage the exact allowlisted `json/` files below.
- NEVER force-push.
- If any command fails (`$LASTEXITCODE -ne 0`), STOP immediately and report the exact error.

FOLLOW THESE STEPS IN EXACT ORDER:

Step 1 — Check git state and sync `json/` safely:
Run:
`git status --short json/`
If output is non-empty, STOP and report uncommitted `json/` changes.
Otherwise run:
`git pull --ff-only origin main`
If `$LASTEXITCODE -ne 0`, STOP and report.

Step 2 — Pick target command using current Asia/Bangkok (UTC+7) day and time (unless the user explicitly specified 535, 645, 655, or all):
- Run `npm run update:535` if time is near 13:30 or 21:30 daily.
- Run `npm run update:655` if Tuesday/Thursday/Saturday after 20:00.
- Run `npm run update:645` if Wednesday/Friday/Sunday after 20:00.
- If unsure or running a catch-up/manual update, run `npm run update`.
Check `$LASTEXITCODE`. If non-zero, STOP and report the command output.

Step 3 — Check if `json/` actually changed:
Run:
`git status --short json/reverb.35.json json/reverb.45.json json/reverb.55.json json/persistent-tickets.json json/predictions.json`
If output is empty: STOP here and tell the user in Vietnamese: "Không có kỳ quay mới, bỏ qua commit và push."

Step 4 — Stage ONLY allowlisted JSON files, commit, and push:
Run:
`git add json/reverb.35.json json/reverb.45.json json/reverb.55.json json/persistent-tickets.json json/predictions.json`
Choose commit message based on what ran:
- `chore(535): update draw and prediction`
- `chore(645): update draw and prediction`
- `chore(655): update draw and prediction`
- `chore(all): update draws and predictions`
Run:
`git commit -m "<chosen commit message>"`
If `$LASTEXITCODE -ne 0`, STOP and report.
Run:
`git push origin main`
If `$LASTEXITCODE -ne 0`, STOP and report.

Step 5 — Read `json/predictions.json` and reply concisely in Vietnamese:
For each updated game, output:
- Kỳ mới nhất (số kỳ, ngày, bộ số kết quả)
- Trạng thái vé nuôi (trùng số nào, KEEP/REPLACE, số đặc biệt mới nếu là 5/35)
- Chuỗi copy nhanh đúng format:
  - 5/35: `momo 535 k1 s xx xx xx xx xx-đb`
  - 6/45: `momo 645 k1 s xx xx xx xx xx xx`
  - 6/55: `momo 655 k1 s xx xx xx xx xx xx`
- Commit hash đã push lên `origin/main`
- Nhắc ngắn: mọi kỳ quay là ngẫu nhiên đều, bộ số chỉ mang tính thống kê tham khảo.
```

---

## 2. Bộ 3 Prompt Cố Định Theo Từng Lịch (Khuyên dùng cho Nemotron 3.5 Lightning)

Dùng prompt cố định giúp model nhỏ không cần suy luận ngày/giờ, tỉ lệ chạy đúng 100% cao nhất:

### A. Lotto 5/35 — Hằng ngày `13:30` & `21:30` (`Asia/Bangkok`)

```text
Run automated Lotto 5/35 update in `F:\repo\data` (Windows PowerShell 5.1; NEVER use `&&` or `||`).
Rules: NEVER run `--reset`; NEVER edit source files, `utils/`, or `.env.local`; NEVER run `git add -A` or `git add .`.

Execute in order and stop if `$LASTEXITCODE -ne 0`:
1. `git status --short json/` (must be empty, else STOP)
2. `git pull --ff-only origin main`
3. `npm run update:535`
4. `git status --short json/reverb.35.json json/persistent-tickets.json json/predictions.json`
   - If empty, STOP and reply in Vietnamese: "5/35 chưa có kỳ quay mới, bỏ qua commit/push."
5. `git add json/reverb.35.json json/persistent-tickets.json json/predictions.json`
6. `git commit -m "chore(535): update draw and prediction"`
7. `git push origin main`
8. Read `json/predictions.json` (`games` where `code == "535"`) and reply concisely in Vietnamese with: latest draw, ticket status (hit/keep/replace + special ball), `momo 535 k1 s xx xx xx xx xx-đb`, commit hash, and brief statistical disclaimer.
```

### B. Power 6/55 — Thứ Ba, Thứ Năm, Thứ Bảy `20:00` (`Asia/Bangkok`)

```text
Run automated Power 6/55 update in `F:\repo\data` (Windows PowerShell 5.1; NEVER use `&&` or `||`).
Rules: NEVER run `--reset`; NEVER edit source files, `utils/`, or `.env.local`; NEVER run `git add -A` or `git add .`.

Execute in order and stop if `$LASTEXITCODE -ne 0`:
1. `git status --short json/` (must be empty, else STOP)
2. `git pull --ff-only origin main`
3. `npm run update:655`
4. `git status --short json/reverb.55.json json/persistent-tickets.json json/predictions.json`
   - If empty, STOP and reply in Vietnamese: "6/55 chưa có kỳ quay mới, bỏ qua commit/push."
5. `git add json/reverb.55.json json/persistent-tickets.json json/predictions.json`
6. `git commit -m "chore(655): update draw and prediction"`
7. `git push origin main`
8. Read `json/predictions.json` (`games` where `code == "655"`) and reply concisely in Vietnamese with: latest draw, ticket status (hit/keep/replace), `momo 655 k1 s xx xx xx xx xx xx`, commit hash, and brief statistical disclaimer.
```

### C. Mega 6/45 — Thứ Tư, Thứ Sáu, Chủ Nhật `20:00` (`Asia/Bangkok`)

```text
Run automated Mega 6/45 update in `F:\repo\data` (Windows PowerShell 5.1; NEVER use `&&` or `||`).
Rules: NEVER run `--reset`; NEVER edit source files, `utils/`, or `.env.local`; NEVER run `git add -A` or `git add .`.

Execute in order and stop if `$LASTEXITCODE -ne 0`:
1. `git status --short json/` (must be empty, else STOP)
2. `git pull --ff-only origin main`
3. `npm run update:645`
4. `git status --short json/reverb.45.json json/persistent-tickets.json json/predictions.json`
   - If empty, STOP and reply in Vietnamese: "6/45 chưa có kỳ quay mới, bỏ qua commit/push."
5. `git add json/reverb.45.json json/persistent-tickets.json json/predictions.json`
6. `git commit -m "chore(645): update draw and prediction"`
7. `git push origin main`
8. Read `json/predictions.json` (`games` where `code == "645"`) and reply concisely in Vietnamese with: latest draw, ticket status (hit/keep/replace), `momo 645 k1 s xx xx xx xx xx xx`, commit hash, and brief statistical disclaimer.
```

---

## 3. Lưu ý triển khai bên Cline

| Game | Lịch quay (`Asia/Bangkok`) | Lệnh npm |
| --- | --- | --- |
| Lotto 5/35 | Hằng ngày `13:30` & `21:30` | `npm run update:535` |
| Power 6/55 | Thứ 3, Thứ 5, Thứ 7 `20:00` | `npm run update:655` |
| Mega 6/45 | Thứ 4, Thứ 6, Chủ Nhật `20:00` | `npm run update:645` |

- **Cline Workflow**: Có thể lưu Prompt Tổng Quát vào `.clinerules/workflows/update-vietlott.md` để gọi nhanh bằng `/update-vietlott.md` trong chat Cline.
- **Auto-approve**: Nếu chạy tự động không giám sát, bật auto-approve cho `Read files` và `Execute safe commands` trong Cline (prompt đã khóa chặt danh sách file `git add` và cấm `--reset`).
- **Tránh xung đột**: Nhớ tắt 3 automation cũ bên Antigravity (`vietlott-535-prediction`, `vietlott-655-prediction`, `vietlott-645-prediction`) trong bảng Automations để không bị 2 agent cùng push lên `origin/main`.
