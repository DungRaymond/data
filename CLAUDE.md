# Hướng dẫn cho agent trong repo `F:\repo\data`

## Tổng quan hiện tại

Đây là ứng dụng Next.js 12 dùng Pages Router, React 18, JavaScript ESM (`package.json` đặt `"type": "module"`) để xem và phân tích dữ liệu xổ số Vietlott. UI dùng Material UI 5, Chart.js và `react-chartjs-2`.

Repo hiện có ba nhóm route/luồng dữ liệu:

- Trang chính `/` chỉ hiển thị các bộ số đề xuất (`5/35`, `6/45`, `6/55` — mô hình Stage 1 + Block 200 chưa từng xuất hiện, riêng số đặc biệt `5/35` dự đoán mới bằng NN) qua `lib/recommendationsData.js`, kèm link sang `/graph`.
- Luồng biểu đồ & thống kê chính ở `/graph` và `/graph/{lotto,mega,power,super}/*` đọc dữ liệu từ Supabase qua REST ở server-side, dùng `lib/supabaseRest.js` và `lib/lotteryData.js`.
- Luồng Legacy ở `/graph/legacy` và các route động cũ `/graph/{lotto,mega,power,super}/[pairs]` đọc các file JSON trong `json/` qua các helper trong `modules/` và các API route `pages/api/`. Đây là fallback/đối chiếu, không phải luồng chính. Các URL cũ (`/lotto/*`, `/mega*`, `/power*`, `/super/*`, `/legacy*`) được redirect tạm thời sang `/graph/...` trong `next.config.cjs`.

Không có ORM hay client Supabase riêng; kết nối database được thực hiện bằng `fetch` tới Supabase REST. Secret key chỉ được dùng server-side.

## Cấu trúc quan trọng

- `pages/`: route frontend và SSR của Next.js.
- `pages/api/`: API cũ đọc JSON local.
- `modules/`: component và helper dùng chung cho UI chính và Legacy.
- `lib/recommendationsData.js`: đọc `json/reverb.{35,45,55}.json` và `json/persistent-tickets.json` (read-only, cache theo `mtimeMs`) để tính bộ số đề xuất cho trang chính `/`.
- `lib/primaryLotteryRoutes.js`: cấu hình game, route chính dưới `/graph`, cache và fallback Legacy dưới `/graph/legacy`.
- `lib/lotteryData.js`: chuyển các row Supabase thành payload/draw dùng cho UI.
- `lib/supabaseRest.js`: REST client, retry, timeout, phân trang và upsert Supabase.
- `json/`: raw log, dữ liệu đã tổng hợp và các collection trung gian; vẫn cần cho Legacy, pipeline và kiểm tra.
- `getResultData/`: lấy/cập nhật kết quả từ Vietlott vào `json/reverb.*.json`.
- `ratio/`: tạo dữ liệu tổng, trung bình, sum-only và sum breakdown.
- `scripts/`: migrate JSON raw sang Supabase và kiểm tra transform.
- `supabase/migrations/`: schema/database migration cho Supabase.
- `public/`: các báo cáo Markdown công khai.
- `styles/`: CSS global và CSS module.
- `utils/`: script thử nghiệm/tiện ích; không phải toàn bộ đều là một phần của build.
- `scripts/pipeline/`: tạo stat, collection và mode list từ dữ liệu xổ số.
- `scripts/analysis/`: công cụ phân tích/chấm điểm và huấn luyện model.
- `scripts/lookup/`: tra cứu dữ liệu ringed theo game.
- `scripts/checks/`: script kiểm tra/thử nghiệm.

## Game và quy ước dữ liệu

| Game | Code | Số chính | Số tối đa | Số phụ | File raw local |
| --- | --- | ---: | ---: | --- | --- |
| `lotto` | `535` | 5 | 35 | `special` 1–12 | `reverb.35.json` |
| `mega` | `645` | 6 | 45 | Không có | `reverb.45.json` |
| `power` | `655` | 6 | 55 | `magicnum` 1–55 | `reverb.55.json` |
| `super` | `655` | 6 + số phụ | 55 | Dùng `magicnum` của Power | `reverb.55.json` |

`super` không có game/database/raw file riêng. Nó dùng cùng dữ liệu Power (`game_code = 655`, `reverb.55.json`) nhưng nhiều màn hình hiển thị đủ 7 số trong field `ketqua`.

Raw record thường có dạng:

```json
{
  "date": "01/08/2017",
  "term": "00001",
  "ketqua": ["05", "10", "14", "23", "24", "38", "35"],
  "jackpot": ["05", "10", "14", "23", "24", "38"],
  "magicnum": "35"
}
```

Lưu ý khi sửa logic: `jackpot` là các số chính; `ketqua` có thể bao gồm số phụ. Trong `lib/lotteryData.js`, các phép tính tổng/count dùng `drawNumbers`: chỉ `super` tự nối `extra_number`; còn raw log cho code `535` cũng tạo `ketqua` gồm jackpot + `special`. Vì vậy phải kiểm tra `config.resultField`/`numbersField` của route trước khi đổi field, không suy luận chỉ từ tên game.

Database Supabase được định nghĩa trong `supabase/migrations/001_lottery_schema.sql` với các bảng `lottery_games`, `lottery_draws`, `lottery_sync_runs`. RLS được bật và quyền thao tác dành cho `service_role`. `lottery_draws` lưu `game_code`, `term`, `draw_date`, `main_numbers`, `extra_number` cùng các cột sum/index liên quan.

## Route frontend

Trang chính `/` chỉ hiển thị các bộ số đề xuất (`5/35`, `6/45`, `6/55`) và liên kết sang `/graph`.

Trung tâm biểu đồ `/graph` liên kết đến:

- `/graph/lotto/{stats,combo,frequency,kmean,filter}`
- `/graph/mega/{stats,combo,frequency,kmean,filter}`
- `/graph/power/{stats,combo,frequency,kmean,filter}`
- `/graph/super/{stats,combo,frequency,kmean}`; hiện không có route `super/filter`.

Các page chính dùng các component mới:

- `TestStatsPage`
- `TestComboPage`
- `TestFrequencyPage`
- `TestKmeanPage`
- `TestFilterPage`

`getPrimaryServerSideProps()` tải dữ liệu từ Supabase, cache row trong 4 phút, giới hạn mỗi trang 1.000 row và tối đa 20 trang. Khi Supabase lỗi, page trả về `PrimaryDataError` để người dùng mở route Legacy dưới `/graph/legacy/...`.

Các route cũ đều đã được chuyển dưới `/graph` (và `next.config.cjs` redirect các URL cũ về `/graph/...`):

- `/graph/legacy`: menu Legacy Backup.
- `/graph/legacy/{game}/{pairs}`: thống kê theo khoảng kỳ.
- `/graph/legacy/{game}/combo`, `/frequency`, `/kmean` và `filter` cho lotto/mega/power.
- `/graph/mega/{pairs}`, `/graph/power/{pairs}`, `/graph/lotto/{pairs}`, `/graph/super/{pairs}`: route động implementation cũ đọc API/JSON local.
- `/graph/mega` và `/graph/power` redirect vào route động cũ `/graph/{mega|power}/0-...`; không nhầm với `/graph/mega/stats` và `/graph/power/stats` của luồng chính.

Các module Legacy chính gồm `PairsStatsPage`, `GameComboPage`, `GameFrequencyPage` và `GameKmeanPage`. `pages/graph/super/[pairs].js` là implementation cũ riêng.

## API local và mapping file

Các API dưới đây là API Legacy, đọc trực tiếp từ `process.cwd()/json` và nhận POST body `{ "message": "lotto|mega|power|super" }` (ngoại lệ `GET /api/gameName`):

| API | lotto | mega | power | super |
| --- | --- | --- | --- | --- |
| `getrawlog` | `reverb.35.json` | `reverb.45.json` | `reverb.55.json` | `reverb.55.json` |
| `getcountlog` | `data35.json` | `data45.json` | `data55.json` | `data.super.json` |
| `getduo` | `modeList35.json` | `modeList45.json` | `modeList55.json` | `modeList.super.json` |
| `getavgsum` | `sumAvg35.json` | `sumAvg45.json` | `sumAvg55.json` | `sumAvg.super.json` |
| `getfullsumlist` | `sumList.35.json` | `sumList.45.json` | `sumList.55.json` | `sumList.super.json` |
| `getonlysum` | `sumonly35.json` | `sumonly45.json` | `sumonly55.json` | `sumonly.super.json` |
| `getsumbreakdown` | `sumbreakdown35.json` | `sumbreakdown45.json` | `sumbreakdown55.json` | `sumbreakdown.super.json` |

`GET /api/gameName` trả `json/dataLength.json`, hiện ghi nhận: Mega 1538 kỳ, Power 1374 kỳ, Lotto 777 kỳ, Super 1374 kỳ. Đây là metadata/file local và có thể cũ hơn dữ liệu Supabase.

## Lệnh npm

```bash
npm run dev                 # Next dev server tại port 3000
npm run build               # production build
npm run start               # chạy production build
npm run lint                # Next lint

npm run reverb              # cập nhật raw từ Vietlott
npm run reverb:dry          # dry-run cập nhật raw
npm run raw                 # a35 + c35 + d35, tạo stat/collection/mode
npm run ratio               # kmeans + sumonly + sbd
npm run refresh             # reverb + raw + ratio; có network và ghi JSON
npm run all                 # yarn raw && yarn ratio

npm run analyze:535         # phân tích Lotto 5/35
npm run analyze:645         # phân tích Mega 6/45
npm run analyze:655         # phân tích Power 6/55
npm run analyze:sum655      # phân tích theo tổng Power

npm run migrate:supabase    # upsert raw Lotto/Mega/Power vào Supabase
npm run mig                  # yarn reverb && yarn migrate:supabase
npm run verify:supabase     # kiểm tra transform local khớp JSON API
npm run sbd                 # chạy riêng ratio/sbd.js
npm run iso                 # tra ringed.json bằng -p <key>
npm run iso4                # tra ringed4.json bằng -p <key>
npm run iso3                # tra ringed3.json bằng -p <key>
```

`reverb` mặc định cập nhật `lotto`, `mega`, `power`; có thể truyền game hoặc giới hạn số lần fetch, ví dụ:

```bash
npm run reverb -- --dry-run --max=1 mega
```

Các lệnh `raw`, `ratio`, `refresh`, `all` có thể ghi đè nhiều file trong `json/`. Không chạy chúng chỉ để xem dữ liệu nếu người dùng chưa yêu cầu cập nhật pipeline. `reverb`, `migrate:supabase` và `mig` cần network; migration cần biến môi trường Supabase hợp lệ.

## Pipeline dữ liệu

1. `npm run reverb` gọi Vietlott và cập nhật `json/reverb.35.json`, `reverb.45.json`, `reverb.55.json`.
2. `npm run raw` chạy `a35.js`, `c35.js`, `d35.js`, cập nhật `data*.json`, `dataLength.json`, `special35.json`, các thư mục `collection35/45/55/Super/` và `modeList*.json`.
3. `npm run ratio` chạy `ratio/kmeans.js`, `ratio/sumonly.js`, `ratio/sbd.js`, cập nhật `sumList*`, `sumAvg*`, `sumonly*`, `sumbreakdown*`.
4. `npm run migrate:supabase` đọc ba raw file Lotto/Mega/Power, validate và upsert vào bảng `lottery_draws`; không migrate `super` riêng.
5. `npm run verify:supabase` dựng lại các payload từ JSON local và so sánh với các file JSON hiện có; đây là kiểm tra transform, không phải kiểm tra kết nối database.

Hiện tại các file raw và file tổng hợp đã đồng bộ sau khi chạy `npm run raw` và `npm run ratio`: raw/sum có Lotto/Mega/Power lần lượt 777/1538/1374 kỳ; `data*.json` có thêm một phần tử stat khởi tạo nên lần lượt dài 778/1539/1375. `npm run verify:supabase` đã chạy thành công. Khi raw thay đổi, phải chạy lại pipeline có chủ đích rồi kiểm tra diff.

Khi sửa pipeline, phải kiểm tra shape output mà cả API Legacy, module Legacy và `lib/lotteryData.js` đang mong đợi. Tránh format lại toàn bộ JSON lớn nếu không cần.

## Biến môi trường

`.env.example` yêu cầu:

```text
SUPABASE_URL=...
SUPABASE_SECRET_KEY=...
```

Code còn chấp nhận `SUPABASE_SERVICE_ROLE_KEY` thay cho `SUPABASE_SECRET_KEY` trong `lib/supabaseRest.js`. `.env.local` hiện có `basepath`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`; không commit giá trị secret. `.env.development` hiện tắt lint/type checking trong Next:

```text
NEXT_DISABLE_ESLINT=true
NEXT_DISABLE_TYPECHECKING=true
```

`basepath` được dùng bởi một số route/API Legacy để fetch nội bộ. Khi SSR Legacy lỗi fetch, kiểm tra biến này trước.

## Hướng dẫn phân tích số liệu

Các file trong `json/` là nguồn dữ liệu cho câu hỏi về tần suất, cặp/bộ số, tổng, chuyển tiếp kỳ sau và xu hướng gần đây. Khi trả lời:

1. Xác định game và phạm vi kỳ; nếu không nêu, dùng toàn bộ kỳ hiện có và có thể bổ sung cửa sổ gần đây.
2. Đọc raw log để xác định term, ngày mới nhất và số kỳ; không suy đoán số kỳ từ tên file.
3. Chọn đúng file stat/sum/mode theo bảng mapping hoặc tự tính từ raw JSON rồi kiểm tra chéo.
4. Nêu rõ dữ liệu đến term/ngày nào, số kỳ mẫu và cách tính.
5. Diễn giải là thống kê lịch sử, không phải dự báo chắc chắn. Không khẳng định một bộ số có xác suất cao hơn trong các kỳ quay độc lập.

Quy ước số chính: Lotto dùng 5 `jackpot` và tách `special` khi câu hỏi không yêu cầu số phụ; Mega dùng 6 `jackpot`; Power dùng 6 `jackpot` và tách `magicnum`; Super dùng 7 số `ketqua` theo behavior của route Super.

Các báo cáo Markdown có sẵn nhưng có thể cũ hơn JSON:

- `public/magic.md`
- `public/cap-doi.md`
- `public/algo-535.md`

`algo-535.md` mô tả thuật toán chấm điểm/duyệt bộ Lotto 5/35, không phải mô hình dự đoán.

## Train và dự đoán

Các script train/dự đoán nằm trong `scripts/analysis/` và dùng chung các module trong `scripts/analysis/lib/`:

- `lib/options.js`: đọc tham số CLI (`--seed`, `--runs`, `--holdout`, ...).
- `lib/gameConfig.js`: cấu hình 3 game (`535`, `645`, `655`), file dữ liệu/model mặc định và mốc tập test khóa `lockedTestFrom` (`00878`, `01393`, `01228`).
- `lib/rng.js`: PRNG Mulberry32 có seed (`createRng`, `meanAndStd`).
- `lib/nn.js`: mạng MLP 1 lớp ẩn dùng chung cho cả `retrain` và `poolnn`.
- `lib/baselines.js`: baseline Ngẫu nhiên (lý thuyết siêu bội + mô phỏng) và Tần suất nhân quả.
- `lib/evaluate.js`: quy trình train/đánh giá `retrain` & `--predict`.
- `lib/poolnn.js`: module dùng chung cho `pick{535,645,655}-poolnn.js`.

Lệnh chính:

```bash
npm run retrain:535         # train + đánh giá ngoài mẫu (200 kỳ trước test khóa) + lưu model
npm run retrain:645         # train + đánh giá ngoài mẫu (300 kỳ trước test khóa) + lưu model
npm run retrain:655         # train + đánh giá ngoài mẫu (300 kỳ trước test khóa) + lưu model
npm run train:all           # chạy retrain lần lượt cho 535, 645, 655
npm run weekly              # cập nhật raw -> train:all -> score (chạy 1 lần sau mỗi kỳ quay)
npm run predict:535         # dự đoán từ model đã lưu (tương tự predict:645, predict:655)
npm run nn:535              # chạy poolnn (tương tự nn:645, nn:655)
npm run score               # chấm điểm dự đoán chính thức & theo dõi mốc 200 (--write, --include-experimental)
npm run compare             # chạy walk-forward trên vùng phát triển
npm run wf:535              # walk-forward 5 seed cho 535 (tương tự wf:645, wf:655)
npm run final-test:535      # chạy test khóa có xác nhận y/N (tương tự final-test:645, final-test:655)
npm test                    # chạy bộ unit test + hồi quy node:test
```

Tham số quan trọng:

- `--seed=N` (mặc định `1`): cố định PRNG để lặp lại kết quả.
- `--runs=K` (mặc định `1`): chạy `K` seed liên tiếp (`seed..seed+K-1`), báo cáo trung bình ± độ lệch chuẩn.
- `--holdout=N`: số kỳ ngoài mẫu ngay trước `lockedTestFrom` (mặc định `200` cho `535`, `300` cho `645`/`655`; `--holdout=0` để tắt).
- `--no-stage3`: bỏ giai đoạn train lại GD3.
- `--no-log`: không ghi vào `json/predictions.jsonl` (bắt buộc dùng khi thử nghiệm cùng `--model=models/_tmp.json`).
- `--quiet-notice`: ẩn dòng lưu ý cuối output `retrain`/`predict`.
- `--final-test`: chỉ dùng một lần khi chốt quyết định để đánh giá trên tập test khóa (`docs/locked_test_runs.md`); hỏi xác nhận `y/N` (chặn khi không có TTY trừ khi thêm `--yes`).

Cách đọc báo cáo: khối **KIEM TRA NGOAI MAU (KET LUAN CHINH)** và bảng **SO SANH NGOAI MAU** (Ngẫu nhiên / Tần suất / NN-GD1 / NN-GD3) cùng kiểm định `z`-score là số liệu chính. Các bảng GD2/GD3 trong phần `CHAY CHINH` có nhãn *"chỉ tham khảo (trong mẫu, bị thổi phồng)"* không dùng để đánh giá hiệu quả.

## Quy tắc khi sửa code

- Đọc route/component hiện tại trước khi sửa; repo có luồng Primary mới và Legacy cũ song song.
- Ưu tiên module dùng chung, nhưng không gộp hoặc refactor toàn bộ Legacy chỉ vì một thay đổi UI nhỏ.
- Không đổi mapping `super`: code database/raw là `655`/`reverb.55.json`, còn UI Super dùng `ketqua` 7 số.
- Số trong raw JSON thường là string hai chữ số; khi so sánh với number phải normalize bằng `String(Number(value)).padStart(2, "0")`.
- `term` raw có zero-padding; mảng stat local có phần tử khởi tạo ở index 0, còn nhiều UI dùng range theo term bắt đầu từ 1. Kiểm tra kỹ lệch index khi sửa route `[pairs]`.
- Không đưa `SUPABASE_SECRET_KEY` hoặc `SUPABASE_SERVICE_ROLE_KEY` vào client bundle/log.
- Không dùng dữ liệu Supabase trực tiếp ở client nếu có thể tải ở SSR server-side; giữ cơ chế cache/error fallback hiện tại.
- Các file JSON lớn và thư mục collection là output sinh tự động; tránh sửa tay hoặc reformat hàng loạt.

## Kiểm tra sau khi sửa

Tối thiểu chạy:

```bash
npm run lint
npm run build
```

Nếu thay đổi pipeline/transform, chạy thêm:

```bash
npm run verify:supabase
```

Nếu thay đổi UI, chạy `npm run dev` và kiểm tra các route đại diện:

- `/` (bộ số đề xuất)
- `/graph`
- `/graph/lotto/stats`, `/graph/lotto/combo`, `/graph/lotto/frequency`, `/graph/lotto/kmean`, `/graph/lotto/filter`
- `/graph/mega/stats`, `/graph/power/frequency`, `/graph/super/combo`
- `/graph/legacy`, `/graph/legacy/lotto/combo`, `/graph/legacy/super/0-...`
