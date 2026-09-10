import fs from "node:fs";
import path from "node:path";

const GAME_NAME = "POWER 6/55 (mang no-ron - backpropagation)";
const MAIN_MIN = 1;
const MAIN_MAX = 55;
const MAIN_COUNT = 6;
const THEORETICAL_ODDS = 28_989_675;

const DEFAULT_WINDOW = 5; // so ky lien tiep truoc do dung lam dau vao
const DEFAULT_HIDDEN = 64;
const DEFAULT_EPOCHS = 3000;
const DEFAULT_LR = 0.1;
const DEFAULT_HOLDOUT = 1; // so ky gan nhat GIU LAI de kiem tra du doan that (khong dua vao huan luyen)
const DEFAULT_MEMORIZE_EPOCHS = 8000;

function readNumberOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`--${name} phai la so nguyen >= 0.`);
  }
  return parsed;
}

function readFloatOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`--${name} phai la so > 0.`);
  }
  return parsed;
}

function readStringOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length) : defaultValue;
}

function readBooleanFlag(name) {
  return process.argv.slice(2).includes(`--${name}`);
}

function normalizeDraw(rawDraw, index) {
  if (!Array.isArray(rawDraw?.jackpot) || rawDraw.jackpot.length !== MAIN_COUNT) {
    throw new Error(`Ky tai index ${index} khong co dung ${MAIN_COUNT} so jackpot.`);
  }
  const main = rawDraw.jackpot.map(Number).sort((a, b) => a - b);
  const uniqueMain = new Set(main);
  if (
    uniqueMain.size !== MAIN_COUNT ||
    main.some((number) => !Number.isInteger(number) || number < MAIN_MIN || number > MAIN_MAX)
  ) {
    throw new Error(`Ky tai index ${index} co day so chinh khong hop le.`);
  }
  return { term: String(rawDraw.term ?? ""), date: String(rawDraw.date ?? ""), main };
}

function formatNumber(number) {
  return String(number).padStart(2, "0");
}

function formatMain(main) {
  return main.map(formatNumber).join(" - ");
}

// Ma hoa 1 ky quay thanh vector multi-hot dai MAIN_MAX (chi so 0 = so 1, ... ).
function encodeDraw(main) {
  const vector = new Array(MAIN_MAX).fill(0);
  for (const number of main) vector[number - 1] = 1;
  return vector;
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

// === Mang no-ron 1 lop an, tu viet tu dau (khong dung thu vien ML nao) ===
// Kien truc: input (window*MAIN_MAX) -> hidden (sigmoid) -> output MAIN_MAX (sigmoid).
// Loss: MSE. Toi uu: gradient descent thuan (backpropagation tay).
function createNetwork(inputSize, hiddenSize, outputSize, seedScale = 0.5) {
  const randInit = () => (Math.random() * 2 - 1) * seedScale;
  return {
    inputSize,
    hiddenSize,
    outputSize,
    W1: Array.from({ length: hiddenSize }, () => Array.from({ length: inputSize }, randInit)),
    b1: Array(hiddenSize).fill(0),
    W2: Array.from({ length: outputSize }, () => Array.from({ length: hiddenSize }, randInit)),
    b2: Array(outputSize).fill(0),
  };
}

function forward(net, x) {
  const a1 = new Array(net.hiddenSize);
  for (let j = 0; j < net.hiddenSize; j += 1) {
    let z = net.b1[j];
    const row = net.W1[j];
    for (let k = 0; k < net.inputSize; k += 1) z += row[k] * x[k];
    a1[j] = sigmoid(z);
  }
  const a2 = new Array(net.outputSize);
  for (let i = 0; i < net.outputSize; i += 1) {
    let z = net.b2[i];
    const row = net.W2[i];
    for (let j = 0; j < net.hiddenSize; j += 1) z += row[j] * a1[j];
    a2[i] = sigmoid(z);
  }
  return { a1, a2 };
}

// Mot buoc backprop tren 1 vi du (x, y). Cap nhat truc tiep vao net (SGD, tung mau).
function trainStep(net, x, y, lr) {
  const { a1, a2 } = forward(net, x);

  const d2 = new Array(net.outputSize);
  for (let i = 0; i < net.outputSize; i += 1) {
    d2[i] = (a2[i] - y[i]) * a2[i] * (1 - a2[i]);
  }

  const d1 = new Array(net.hiddenSize).fill(0);
  for (let j = 0; j < net.hiddenSize; j += 1) {
    let sum = 0;
    for (let i = 0; i < net.outputSize; i += 1) sum += d2[i] * net.W2[i][j];
    d1[j] = sum * a1[j] * (1 - a1[j]);
  }

  for (let i = 0; i < net.outputSize; i += 1) {
    const row = net.W2[i];
    for (let j = 0; j < net.hiddenSize; j += 1) row[j] -= lr * d2[i] * a1[j];
    net.b2[i] -= lr * d2[i];
  }

  for (let j = 0; j < net.hiddenSize; j += 1) {
    const row = net.W1[j];
    for (let k = 0; k < net.inputSize; k += 1) row[k] -= lr * d1[j] * x[k];
    net.b1[j] -= lr * d1[j];
  }

  let loss = 0;
  for (let i = 0; i < net.outputSize; i += 1) loss += (a2[i] - y[i]) ** 2;
  return loss / net.outputSize;
}

// Xay tap vi du (x = ghep `window` ky lien tiep truoc do, y = ky ke tiep) tu mot
// khoang [startIndex, endIndexExclusive) trong mang draws.
function buildExamples(draws, window, startIndex, endIndexExclusive) {
  const examples = [];
  for (let t = Math.max(startIndex, window); t < endIndexExclusive; t += 1) {
    const x = [];
    for (let w = t - window; w < t; w += 1) x.push(...encodeDraw(draws[w].main));
    const y = encodeDraw(draws[t].main);
    examples.push({ x, y, targetIndex: t });
  }
  return examples;
}

function topKNumbers(outputVector, k) {
  return outputVector
    .map((probability, index) => ({ number: index + 1, probability }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, k);
}

function shuffleInPlace(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function main() {
  const window = readNumberOption("window", DEFAULT_WINDOW);
  const hidden = readNumberOption("hidden", DEFAULT_HIDDEN);
  const epochs = readNumberOption("epochs", DEFAULT_EPOCHS);
  const lr = readFloatOption("lr", DEFAULT_LR);
  const holdout = readNumberOption("holdout", DEFAULT_HOLDOUT);
  const memorize = readBooleanFlag("memorize");
  const memorizeEpochs = readNumberOption("memorize-epochs", DEFAULT_MEMORIZE_EPOCHS);
  const dataArgument = readStringOption("data", "json/reverb.55.json");
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) {
    throw new Error("File du lieu phai la mot mang khong rong.");
  }
  const draws = rawDraws.map(normalizeDraw);

  if (draws.length < window + holdout + 5) {
    throw new Error("Khong du du lieu: can it nhat window + holdout + 5 ky.");
  }

  const trainEnd = draws.length - holdout; // vi du huan luyen: [0, trainEnd)
  const trainExamples = buildExamples(draws, window, 0, trainEnd);
  const holdoutExamples = holdout > 0 ? buildExamples(draws, window, trainEnd, draws.length) : [];

  console.log(`PHAN TICH & DU DOAN ${GAME_NAME}`);
  console.log(`Nguon: ${dataArgument}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${draws.at(-1).term} ngay ${draws.at(-1).date}`);
  console.log(
    `Kien truc mang: input ${window}x${MAIN_MAX}=${window * MAIN_MAX} -> hidden ${hidden} (sigmoid) -> output ${MAIN_MAX} (sigmoid)`,
  );
  console.log(`Vi du huan luyen: ${trainExamples.length} | Vi du giu lai (hold-out, KHONG huan luyen): ${holdoutExamples.length}`);
  if (holdout > 0) {
    console.log(
      `--holdout=${holdout}: ${holdoutExamples.length} ky gan nhat trong file KHONG duoc dua vao huan luyen,` +
        " dung de kiem tra du doan that su ngoai mau (out-of-sample).",
    );
  } else {
    console.log("--holdout=0: TOAN BO du lieu duoc dua vao huan luyen (khong co phep thu ngoai mau).");
  }

  const net = createNetwork(window * MAIN_MAX, hidden, MAIN_MAX);

  console.log(`\nDang huan luyen ${epochs} epoch (SGD tung mau, xao tron moi epoch)...`);
  const order = trainExamples.map((_, i) => i);
  let lastLoss = NaN;
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    shuffleInPlace(order);
    let epochLoss = 0;
    for (const idx of order) {
      const { x, y } = trainExamples[idx];
      epochLoss += trainStep(net, x, y, lr);
    }
    lastLoss = epochLoss / Math.max(order.length, 1);
    if (epoch === 0 || (epoch + 1) % Math.max(1, Math.floor(epochs / 5)) === 0 || epoch === epochs - 1) {
      console.log(`  epoch ${epoch + 1}/${epochs} - MSE trung binh: ${lastLoss.toFixed(6)}`);
    }
  }

  // Baseline ly thuyet: doan ngau nhien 6 so trong 55 so, so trung ky vong voi
  // 1 ky thuc te la 6 * (6/55) = 36/55 = 0.6545...
  const randomBaseline = (MAIN_COUNT * MAIN_COUNT) / MAIN_MAX;

  if (holdoutExamples.length > 0) {
    console.log(`\n=== DANH GIA NGOAI MAU (hold-out) — mang CHUA TUNG thay cac ky nay khi huan luyen ===`);
    console.log(`Baseline ly thuyet neu doan ngau nhien hoan toan: trung binh ${randomBaseline.toFixed(4)} so / 6.`);

    let totalMatches = 0;
    holdoutExamples.forEach(({ x, y, targetIndex }) => {
      const { a2 } = forward(net, x);
      const predicted = topKNumbers(a2, MAIN_COUNT).map((p) => p.number);
      const actual = draws[targetIndex].main;
      const matches = predicted.filter((n) => actual.includes(n)).length;
      totalMatches += matches;
      console.log(
        `  Ky ${draws[targetIndex].term}: du doan [${formatMain(predicted.sort((a, b) => a - b))}]` +
          ` | thuc te [${formatMain(actual)}] | trung ${matches}/6`,
      );
    });
    const avgMatches = totalMatches / holdoutExamples.length;
    console.log(
      `\nTrung binh so trung khi du doan ngoai mau: ${avgMatches.toFixed(4)} / 6` +
        ` (baseline ngau nhien: ${randomBaseline.toFixed(4)} / 6).`,
    );
    console.log(
      avgMatches <= randomBaseline + 0.3
        ? "=> Ket qua XAP XI hoac KHONG vuot troi ro ret so voi doan ngau nhien — dung nhu du bao ly thuyet," +
            " vi xo so la cac su kien doc lap, khong co tin hieu that de mang hoc."
        : "=> Ket qua cao hon baseline trong lan chay nay, nhung voi so luong ky gioi han day nhieu kha nang" +
            " chi la ngau nhien (may man thong ke), khong phai bang chung mang da 'hoc' duoc quy luat that.",
    );
  }

  if (memorize && holdoutExamples.length > 0) {
    console.log(
      `\n=== CHE DO "GHI NHO" (memorize) — huan luyen THEM ${memorizeEpochs} epoch TRUC TIEP tren` +
        ` chinh (cac) ky da giu lai o tren ===`,
    );
    console.log(
      "LUU Y QUAN TRONG: day KHONG con la du doan ngoai mau nua. Tu day tro di mang duoc ep hoc thuoc long",
    );
    console.log(
      "chinh xac dau vao/dau ra cua vi du nay — giong hoc thuoc long dap an co san, khong phai suy luan ra quy luat.",
    );
    console.log("Ket qua sau day KHONG co gia tri du bao cho bat ky ky nao khac ngoai chinh vi du da hoc thuoc.");

    for (let epoch = 0; epoch < memorizeEpochs; epoch += 1) {
      for (const { x, y } of holdoutExamples) trainStep(net, x, y, lr);
    }

    holdoutExamples.forEach(({ x, targetIndex }) => {
      const { a2 } = forward(net, x);
      const predicted = topKNumbers(a2, MAIN_COUNT).map((p) => p.number).sort((a, b) => a - b);
      const actual = draws[targetIndex].main;
      const matches = predicted.filter((n) => actual.includes(n)).length;
      console.log(
        `  Ky ${draws[targetIndex].term} SAU KHI GHI NHO: du doan [${formatMain(predicted)}]` +
          ` | thuc te [${formatMain(actual)}] | trung ${matches}/6`,
      );
    });
  }

  // Du doan cho ky KE TIEP thuc su (chua biet ket qua) sau ky cuoi cung trong file.
  const lastWindowInput = [];
  for (let w = draws.length - window; w < draws.length; w += 1) lastWindowInput.push(...encodeDraw(draws[w].main));
  const { a2: nextOutput } = forward(net, lastWindowInput);
  const nextPrediction = topKNumbers(nextOutput, MAIN_COUNT)
    .map((p) => p.number)
    .sort((a, b) => a - b);

  console.log(`\n>>> DU DOAN CHO KY TIEP THEO (sau ky ${draws.at(-1).term}, KET QUA CHUA BIET): ${formatMain(nextPrediction)}`);

  // console.log("\nLuu y quan trong: xo so la cac su kien DOC LAP va DONG NHAT PHAN PHOI (i.i.d.) — ket qua ky");
  // console.log("truoc khong mang bat ky thong tin nao ve ky sau. Mot mang no-ron du phuc tap den dau, huan luyen");
  // console.log("bang backpropagation tren du lieu nay, VE MAT LY THUYET khong the vuot qua doan ngau nhien tren");
  // console.log(
  //   `du lieu THAT SU chua biet truoc. Xac suat ly thuyet trung Jackpot van la 1/${THEORETICAL_ODDS.toLocaleString("vi-VN")}` +
  //     " moi ky, khong doi bat ke mo hinh nao duoc dung.",
  // );
}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}