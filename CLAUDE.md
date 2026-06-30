# Mo ta du an cho agent

Tai lieu nay giup agent khac nhu Claude nhanh chong hieu repo `F:\repo\data` truoc khi sua code.

## Tong quan

Day la ung dung Next.js 12 + React 18 dung de xem, loc va phan tich du lieu xo so/lottery. App doc cac file JSON local trong thu muc `json/`, expose qua Next API routes trong `pages/api/`, sau do hien thi bang cac trang SSR o `pages/`.

Nhung game chinh:

- `lotto`: bo 35 so, thuong dung 5 so jackpot, du lieu `35`.
- `mega`: bo 45 so, 6 so jackpot, du lieu `45`.
- `power`: bo 55 so, 6 so jackpot + magic number, du lieu thong ke `55`.
- `super`: bien the dung ket qua 7 so (`ketqua`) tren raw log `reverb.55.json`; cac file thong ke rieng dung ten `.super.` de tranh nham voi `power`.

Ung dung khong co database. Nguon su that hien tai la cac file JSON trong `json/`.

## Lenh thuong dung

```bash
npm run dev        # chay Next dev server tai port 3000
npm run build      # build san pham
npm run lint       # lint Next
npm run reverb     # cap nhat raw result tu Vietlott
npm run reverb:dry # xem truoc cap nhat raw result
npm run raw        # tao/cap nhat data35, data45, data55 tu script raw
npm run ratio      # tao/cap nhat ratio, kmeans, sum, sbd
npm run refresh    # reverb + raw + ratio
npm run all        # yarn raw + yarn ratio
```

`package.json` dat `"type": "module"`, vi vay cac script Node moi nen dung ESM `import` tru khi co ly do khac.

## Cau truc thu muc

- `pages/`: Next pages. Moi route frontend nam o day.
- `pages/api/`: API doc file JSON local va tra JSON cho SSR/client.
- `modules/`: React components va helper dung chung cho nhieu game.
- `json/`: du lieu da xu ly va raw log. Day la phan quan trong nhat cua app.
- `getResultData/`: script lay/cap nhat ket qua tu Vietlott, dac biet `updateReverb.js` va `vietlott.js`.
- `ratio/`: script tao cac file ratio, sum, kmeans, sum breakdown.
- `styles/`: CSS global va style rieng cu.
- Cac file root nhu `a35.js`, `c35.js`, `d35.js`: script tao raw/stat JSON theo game.

## Mapping du lieu quan trong

API routes dung `req.body.message` de chon file:

| Message | Raw log | Count/stat | Ratio | Sum avg | Sum list | Sum only | SBD | Duo/mode |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `lotto` | `reverb.35.json` | `data35.json` | `ratio35.json` | `sumAvg35.json` | `sumList.35.json` | `sumonly35.json` | `sumbreakdown35.json` | `modeList35.json` |
| `mega` | `reverb.45.json` | `data45.json` | `ratio45.json` | `sumAvg45.json` | `sumList.45.json` | `sumonly45.json` | `sumbreakdown45.json` | `modeList45.json` |
| `power` | `reverb.55.json` | `data55.json` | `ratio55.json` | `sumAvg55.json` | `sumList.55.json` | `sumonly55.json` | `sumbreakdown55.json` | `modeList55.json` |
| `super` | `reverb.55.json` | `data.super.json` | `ratio.super.json` | `sumAvg.super.json` | `sumList.super.json` | `sumonly.super.json` | `sumbreakdown.super.json` | `modeList.super.json` |

Can than: `super` khong co raw file rieng; no doc `reverb.55.json` va dung field `ketqua` thay vi chi `jackpot` trong nhieu man hinh.

Du lieu raw co dang gan nhu:

```json
{
  "date": "01/08/2017",
  "term": "00001",
  "ketqua": ["05", "10", "14", "23", "24", "38", "35"],
  "jackpot": ["05", "10", "14", "23", "24", "38"],
  "magicnum": "35"
}
```

`data35/45/55.json` va `data.super.json` la mang stat tich luy theo ky, moi item co `stat`, trong do index 0 tuong ung so 1.

## Routes frontend

Trang chinh:

- `/`: menu dieu huong cho 4 game.

Moi game thuong co cac route:

- `/<game>/<p0>-<p1>-<p2>`: thong ke tan suat theo khoang ky, dung `PairsStatsPage` cho `lotto`, `mega`, `power`. Route `super/[pairs].js` hien van la implementation rieng cu, chua duoc gom hoan toan.
- `/<game>/combo`: tim cac lan xuat hien cua bo so va check combination.
- `/<game>/frequency`: xem `sumbreakdown` theo tong.
- `/<game>/kmean`: bieu do sum, average sum va Gaussian chart.
- `/<game>/linechart`: bieu do ratio theo tung so.
- `/<game>/filter`: co o `lotto`, `mega`, `power`; dung cho cac bo loc/check rieng.

`pages/index.js` goi `/api/gameName` de lay do dai du lieu hien tai tu `json/dataLength.json`, roi tao link mac dinh den route `[pairs]`.

## Components dung chung

- `modules/PairsStatsPage.js`: component thong ke chinh cho route `[pairs]`, co chart bar, tim so hay di kem, tim so xuat hien o ky tiep theo, xem last N ky, loc theo khoang term.
- `modules/GameComboPage.js`: component combo chung cho `lotto`, `mega`, `power`, `super`.
- `modules/GameFrequencyPage.js`: component frequency/sumbreakdown chung.
- `modules/GameKmeanPage.js`: component kmean/sum chart chung.
- `modules/RatioDotsLineChart.js`: line/scatter chart cho ratio va linear trend.
- `modules/combination.js`, `combinationMagic.js`, `combination4.js`, `combinationUtils.js`: logic check combination.
- Cac file `Gaussian*.js`: bieu do phan phoi/gaussian cho tung game hoac bien the.

Khi them/tach code, uu tien reuse cac module chung thay vi copy logic trong page rieng.

## API routes

Tat ca API dang doc file tu `process.cwd()/json` bang `fs`. Cac route chinh:

- `GET /api/gameName`: tra `json/dataLength.json`.
- `POST /api/getrawlog`: tra raw log theo `message`.
- `POST /api/getcountlog`: tra stat/count theo `message`.
- `POST /api/getduo`: tra mode list theo `message`.
- `POST /api/getratio`: tra ratio theo `message`.
- `POST /api/getavgsum`: tra average sum.
- `POST /api/getfullsumlist`: tra full sum list.
- `POST /api/getonlysum`: tra mang sum only.
- `POST /api/getsumbreakdown`: tra breakdown theo tong.

Payload POST co dang:

```json
{ "message": "mega" }
```

## Luong cap nhat du lieu

1. `npm run reverb` chay `getResultData/updateReverb.js`, goi `updateGames` trong `getResultData/vietlott.js` de cap nhat raw `reverb.*.json`.
2. `npm run raw` chay `a35.js`, `c35.js`, `d35.js` de tao/cap nhat stat raw nhu `data35.json`, `data45.json`, `data55.json`.
3. `npm run ratio` chay cac script trong `ratio/` de tao `ratio*.json`, `sum*.json`, `modeList*.json`, `sumbreakdown*.json`.
4. `npm run refresh` gom ca ba buoc tren.

Neu sua pipeline, hay kiem tra output file trong `json/` co dung shape ma API va components dang mong doi.

## Bien moi truong

`getServerSideProps` va mot so trang dung `process.env.basepath` de fetch API noi bo. File `.env.local`/`.env.development` co cau hinh base path. Neu SSR fetch bi loi, kiem tra bien nay dau tien.

## Luu y khi sua code

- Khong doi mapping `super` mot cach tuy tien. Raw log dung `reverb.55.json`, nhung thong ke rieng dung cac file `.super.`.
- So trong raw result thuong la string 2 chu so (`"01"`, `"09"`). Khi so sanh voi input number can normalize bang `padStart(2, "0")`.
- `term` trong raw log la string co zero padding; index trong mang lai bat dau tu 0. Nhieu UI nhap term/khoang can tru/cong 1 can than.
- `PairsStatsPage` co ham clamp chi so de tranh range vuot do dai du lieu. Neu sua route `[pairs]`, giu hanh vi nay.
- Mot so page cu van con DOM access truc tiep (`document.getElementById`) va code lap lai, dac biet `pages/super/[pairs].js`. Khi refactor, lam tung buoc va test route lien quan.
- Du lieu JSON lon; tranh format lai toan bo file JSON neu khong can thiet de giam diff.
- App dung Material UI v5 va Chart.js/react-chartjs-2. Khi them UI, giu style hien co: layout bang MUI Grid/Box, chart responsive, khong doi palette lon neu khong duoc yeu cau.

## Cach kiem tra nhanh sau khi sua

Chay:

```bash
npm run lint
npm run build
```

Neu sua UI, chay:

```bash
npm run dev
```

Sau do mo cac route dai dien:

- `/`
- `/mega/combo`
- `/power/frequency`
- `/lotto/0-720-732` hoac link "Lotto Stats" tren trang chu
- `/super/combo`

## Nguyen tac lam viec trong repo nay

- Doc file route/component hien co truoc khi sua vi co nhieu pattern cu va moi song song.
- Sua trong pham vi hep; khong refactor toan bo pipeline du lieu neu yeu cau chi lien quan UI nho.
- Khi them game/endpoint moi, cap nhat ca API mapping, route page, link trang chu va script tao JSON.
- Khi dung script sinh du lieu, can biet no se ghi de file trong `json/`; nen chay dry-run neu co.
