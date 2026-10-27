import fs from "node:fs";
import path from "node:path";
import { logPrediction } from "./predictionLog.js";

const GAME_NAME = "LOTTO 5/35";
const MAIN_MIN = 1;
const MAIN_MAX = 35;
const MAIN_COUNT = 5;
const SPECIAL_MIN = 1;
const SPECIAL_MAX = 12;
const THEORETICAL_ODDS = 3_895_584;

const DEFAULT_WINDOW = 1; // so ky lien tiep truoc do dung lam dau vao
// Cua so tham chieu de chuan hoa theo fan-in: voi window <= 18 hanh vi giu nguyen;
// window lon hon thi khoi tao trong so va buoc hoc lop dau duoc giam tuong ung.
const REFERENCE_WINDOW = 18;
const DEFAULT_HIDDEN = 64;
const DEFAULT_EPOCHS = 30; // giai doan 1: train tren toan bo du lieu
const DEFAULT_EPOCHS2 = 50; // giai doan 3: train lai tren cac ky da chon
const DEFAULT_LR = 0.02;
const DEFAULT_START = 100; // du doan tu ky thu 100 (tinh tu 1) tro di
const DEFAULT_MIN_MATCH = 2; // chon cac ky co so du doan trung >= gia tri nay
const DEFAULT_HOLDOUT = 0; // tam tat kiem tra NGOAI MAU

function readIntOption(name, defaultValue, min = 0) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isInteger(parsed) || parsed < min) throw new Error(`--${name} phai la so nguyen >= ${min}.`);
  return parsed;
}

function readFloatOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isFinite(parsed) || parsed <= 0) throw new Error(`--${name} phai la so > 0.`);
  return parsed;
}

function readStringOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length) : defaultValue;
}

function readModelOption() {
  const prefix = "--model=";
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length) : "models/pick535-retrain.json";
}

function readBooleanFlag(name) {
  return process.argv.slice(2).includes(`--${name}`);
}

function normalizeDraw(rawDraw, index) {
  if (!Array.isArray(rawDraw?.jackpot) || rawDraw.jackpot.length !== MAIN_COUNT) {
    throw new Error(`Ky tai index ${index} khong co dung ${MAIN_COUNT} so jackpot.`);
  }
  const main = rawDraw.jackpot.map(Number).sort((a, b) => a - b);
  const special = Number(rawDraw.special ?? rawDraw.magicnum);
  const uniqueMain = new Set(main);
  if (
    uniqueMain.size !== MAIN_COUNT ||
    main.some((number) => !Number.isInteger(number) || number < MAIN_MIN || number > MAIN_MAX)
  ) {
    throw new Error(`Ky tai index ${index} co day so chinh khong hop le.`);
  }
  if (!Number.isInteger(special) || special < SPECIAL_MIN || special > SPECIAL_MAX) {
    throw new Error(`Ky tai index ${index} co so dac biet khong hop le.`);
  }
  return { term: String(rawDraw.term ?? ""), date: String(rawDraw.date ?? ""), main, special };
}

function formatNumber(number) {
  return String(number).padStart(2, "0");
}

function formatMain(main) {
  return main.map(formatNumber).join(" - ");
}

function binomial(n, k) {
  if (k < 0 || k > n) return 0;
  let result = 1;
  for (let i = 0; i < k; i += 1) result = (result * (n - i)) / (i + 1);
  return result;
}

// Phan phoi so trung khi doan ngau nhien MAIN_COUNT so trong MAIN_MAX so.
function randomMatchDistribution() {
  const total = binomial(MAIN_MAX, MAIN_COUNT);
  return Array.from({ length: MAIN_COUNT + 1 }, (_, k) => (binomial(MAIN_COUNT, k) * binomial(MAIN_MAX - MAIN_COUNT, MAIN_COUNT - k)) / total);
}

// === Mang no-ron 1 lop an, tu viet (backpropagation) ===
// Dau vao la multi-hot thua nen chi luu danh sach chi so
// dang bat va chi cong/cap nhat cac hang tuong ung cua W1 -> nhanh hon ~7 lan.
// W1 luu dang chuyen vi: W1T[k] = vector trong so noi dau vao k toi cac neuron an.
function createNetwork(inputSize, hiddenSize, outputSize, scale = 0.1) {
  // So dau vao BAT moi mau ty le voi window. Chuan hoa theo fan-in de pre-activation
  // cua lop an khong bi bao hoa va buoc cap nhat lop dau khong qua lon khi window lon.
  const window = inputSize / MAIN_MAX;
  const fanInFactor = Math.min(1, REFERENCE_WINDOW / window);
  const initScale = scale * Math.sqrt(fanInFactor);
  const rand = () => (Math.random() * 2 - 1) * initScale;
  const randOut = () => (Math.random() * 2 - 1) * scale;
  return {
    inputSize,
    hiddenSize,
    outputSize,
    lr1Factor: fanInFactor,
    W1T: Array.from({ length: inputSize }, () => Float64Array.from({ length: hiddenSize }, rand)),
    b1: new Float64Array(hiddenSize),
    W2: Array.from({ length: outputSize }, () => Float64Array.from({ length: hiddenSize }, randOut)),
    b2: new Float64Array(outputSize),
  };
}

function cloneNetwork(net) {
  return {
    inputSize: net.inputSize,
    hiddenSize: net.hiddenSize,
    outputSize: net.outputSize,
    lr1Factor: net.lr1Factor,
    W1T: net.W1T.map((row) => Float64Array.from(row)),
    b1: Float64Array.from(net.b1),
    W2: net.W2.map((row) => Float64Array.from(row)),
    b2: Float64Array.from(net.b2),
  };
}

function restoreNetwork(net, inputSize, hiddenSize, outputSize) {
  const restoreVector = (value, size) => {
    if (!value || Object.keys(value).length !== size) throw new Error("Model co trong so khong hop le.");
    const vector = Float64Array.from(Array.isArray(value) || ArrayBuffer.isView(value)
      ? value
      : Array.from({ length: size }, (_, index) => value[index]));
    if (vector.some((weight) => !Number.isFinite(weight))) throw new Error("Model co trong so khong hop le.");
    return vector;
  };
  if (
    net?.inputSize !== inputSize || net?.hiddenSize !== hiddenSize || net?.outputSize !== outputSize ||
    !Array.isArray(net.W1T) || net.W1T.length !== inputSize ||
    !Array.isArray(net.W2) || net.W2.length !== outputSize
  ) throw new Error("Model co trong so khong hop le.");
  return {
    ...net,
    W1T: net.W1T.map((row) => restoreVector(row, hiddenSize)),
    W2: net.W2.map((row) => restoreVector(row, hiddenSize)),
    b1: restoreVector(net.b1, hiddenSize),
    b2: restoreVector(net.b2, outputSize),
  };
}

function restoreSpecialWeights(net, hiddenSize) {
  if (net?.hiddenSize !== hiddenSize || !Array.isArray(net.inputWeights) || !Array.isArray(net.weights) || net.weights.length !== SPECIAL_MAX) {
    throw new Error("Model so dac biet khong hop le; hay train lai model.");
  }
  const vector = (value, size) => Float64Array.from(Array.isArray(value) || ArrayBuffer.isView(value) ? value : Array.from({ length: size }, (_, i) => value?.[i]));
  const weights = net.weights.map((row) => Float64Array.from(Array.isArray(row) || ArrayBuffer.isView(row)
    ? row
    : Array.from({ length: hiddenSize }, (_, i) => row[i])));
  const inputWeights = net.inputWeights.map((row) => vector(row, hiddenSize));
  const hiddenBias = vector(net.hiddenBias, hiddenSize);
  const bias = vector(net.bias, SPECIAL_MAX);
  if (inputWeights.some((row) => row.length !== hiddenSize || row.some((value) => !Number.isFinite(value))) || weights.some((row) => row.length !== hiddenSize || row.some((value) => !Number.isFinite(value))) || hiddenBias.some((value) => !Number.isFinite(value)) || bias.some((value) => !Number.isFinite(value))) {
    throw new Error("Model so dac biet khong hop le; hay train lai model.");
  }
  return { hiddenSize, inputWeights, hiddenBias, weights, bias };
}

function trainSpecial(net, examples, epochs, lr) {
  const order = examples.map((_, i) => i);
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    shuffleInPlace(order);
    for (const i of order) {
      const { hidden, output } = specialForward(net, examples[i].active);
      const target = examples[i].special - 1;
      const error = output.map((value, k) => value - (k === target ? 1 : 0));
      const delta = new Float64Array(net.hiddenSize);
      for (let k = 0; k < SPECIAL_MAX; k += 1) {
        for (let j = 0; j < net.hiddenSize; j += 1) delta[j] += error[k] * net.weights[k][j];
      }
      for (let j = 0; j < net.hiddenSize; j += 1) delta[j] *= hidden[j] * (1 - hidden[j]);
      for (let k = 0; k < SPECIAL_MAX; k += 1) {
        for (let j = 0; j < net.hiddenSize; j += 1) net.weights[k][j] -= lr * error[k] * hidden[j];
        net.bias[k] -= lr * error[k];
      }
      for (let p = 0; p < examples[i].active.length; p += 1) {
        const row = net.inputWeights[examples[i].active[p]];
        for (let j = 0; j < net.hiddenSize; j += 1) row[j] -= lr * delta[j];
      }
      for (let j = 0; j < net.hiddenSize; j += 1) net.hiddenBias[j] -= lr * delta[j];
    }
  }
}

function createSpecialNetwork(inputSize, hiddenSize) {
  const base = createNetwork(inputSize, hiddenSize, SPECIAL_MAX);
  return { hiddenSize, inputWeights: base.W1T, hiddenBias: base.b1, weights: base.W2, bias: base.b2 };
}

function specialForward(net, active) {
  const hidden = Float64Array.from(net.hiddenBias);
  for (const index of active) for (let j = 0; j < net.hiddenSize; j += 1) hidden[j] += net.inputWeights[index][j];
  for (let j = 0; j < net.hiddenSize; j += 1) hidden[j] = 1 / (1 + Math.exp(-hidden[j]));
  const logits = Float64Array.from(net.bias, (bias, k) => bias + net.weights[k].reduce((sum, weight, j) => sum + weight * hidden[j], 0));
  const max = Math.max(...logits);
  const exp = Float64Array.from(logits, (value) => Math.exp(value - max));
  const total = exp.reduce((sum, value) => sum + value, 0);
  return { hidden, output: Float64Array.from(exp, (value) => value / total) };
}

function buildSpecialExamples(draws, window) {
  return draws.slice(window).map((draw, index) => ({ active: encodeWindow(draws, index + window, window), special: draw.special }));
}

function forward(net, active) {
  const { hiddenSize, outputSize } = net;
  const a1 = Float64Array.from(net.b1);
  for (let p = 0; p < active.length; p += 1) {
    const row = net.W1T[active[p]];
    for (let j = 0; j < hiddenSize; j += 1) a1[j] += row[j];
  }
  for (let j = 0; j < hiddenSize; j += 1) a1[j] = 1 / (1 + Math.exp(-a1[j]));

  const out = new Float64Array(outputSize);
  for (let i = 0; i < outputSize; i += 1) {
    const row = net.W2[i];
    let z = net.b2[i];
    for (let j = 0; j < hiddenSize; j += 1) z += row[j] * a1[j];
    out[i] = z; // dau ra TUYEN TINH (hoi quy 0/1)
  }
  return { a1, out };
}

function trainStep(net, active, y, lr) {
  const { hiddenSize, outputSize } = net;
  const { a1, out } = forward(net, active);

  const d2 = new Float64Array(outputSize);
  let loss = 0;
  for (let i = 0; i < outputSize; i += 1) {
    d2[i] = out[i] - y[i];
    loss += d2[i] * d2[i];
  }

  // d1 phai tinh bang W2 TRUOC khi cap nhat W2.
  const d1 = new Float64Array(hiddenSize);
  for (let i = 0; i < outputSize; i += 1) {
    const row = net.W2[i];
    const di = d2[i];
    for (let j = 0; j < hiddenSize; j += 1) d1[j] += di * row[j];
  }
  for (let j = 0; j < hiddenSize; j += 1) d1[j] *= a1[j] * (1 - a1[j]);

  for (let i = 0; i < outputSize; i += 1) {
    const row = net.W2[i];
    const step = lr * d2[i];
    for (let j = 0; j < hiddenSize; j += 1) row[j] -= step * a1[j];
    net.b2[i] -= step;
  }
  const lr1 = lr * net.lr1Factor;
  for (let p = 0; p < active.length; p += 1) {
    const row = net.W1T[active[p]];
    for (let j = 0; j < hiddenSize; j += 1) row[j] -= lr1 * d1[j];
  }
  for (let j = 0; j < hiddenSize; j += 1) net.b1[j] -= lr * d1[j];

  return loss / outputSize;
}

function shuffleInPlace(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function trainNetwork(net, examples, epochs, lr, label) {
  console.log(`\n[${label}] Huan luyen tren ${examples.length} vi du, ${epochs} epoch...`);
  const order = examples.map((_, i) => i);
  const checkpoint = Math.max(1, Math.floor(epochs / 4));
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    shuffleInPlace(order);
    let epochLoss = 0;
    for (const idx of order) epochLoss += trainStep(net, examples[idx].active, examples[idx].y, lr);
    if (epoch === 0 || (epoch + 1) % checkpoint === 0 || epoch === epochs - 1) {
      console.log(`  [${label}] epoch ${epoch + 1}/${epochs} - MSE: ${(epochLoss / Math.max(order.length, 1)).toFixed(6)}`);
    }
  }
}

// Ma hoa `window` ky ngay TRUOC ky t thanh danh sach chi so dau vao dang bat.
function encodeWindow(draws, t, window) {
  const active = new Int32Array(window * MAIN_COUNT);
  let p = 0;
  for (let w = 0; w < window; w += 1) {
    for (const number of draws[t - window + w].main) active[p++] = w * MAIN_MAX + (number - 1);
  }
  return active;
}

function buildExamples(draws, window) {
  const examples = [];
  for (let t = window; t < draws.length; t += 1) {
    const y = new Float64Array(MAIN_MAX);
    for (const number of draws[t].main) y[number - 1] = 1;
    examples.push({ t, active: encodeWindow(draws, t, window), y, actual: draws[t].main, special: draws[t].special });
  }
  return examples;
}

function topNumbers(out, k) {
  return Array.from(out, (score, index) => ({ number: index + 1, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

function bestCombination(out, historySet) {
  const theoreticalMean = (MAIN_COUNT * (MAIN_MAX + 1)) / 2;
  const theoreticalStd = Math.sqrt((MAIN_COUNT * (MAIN_MAX - MAIN_COUNT) * (MAIN_MAX + 1)) / 12);
  const min = Math.min(...out);
  const max = Math.max(...out);
  let best = null;
  for (let poolSize = MAIN_COUNT; poolSize <= MAIN_COUNT + 10 && !best; poolSize += 1) {
    const pool = topNumbers(out, Math.min(poolSize, MAIN_MAX)).map(({ number, score }) => ({
      number,
      score: max === min ? 0.5 : (score - min) / (max - min),
    }));
    const selected = [];
    function search(start, sum, score) {
      if (selected.length === MAIN_COUNT) {
        const key = [...selected].sort((a, b) => a - b).join("-");
        if (historySet.has(key)) return;
        const z = (sum - theoreticalMean) / theoreticalStd;
        const finalScore = (score / MAIN_COUNT) * Math.exp(-0.288 * z * z);
        if (!best || finalScore > best.finalScore) best = { numbers: [...selected], finalScore, z };
        return;
      }
      for (let i = start; i <= pool.length - (MAIN_COUNT - selected.length); i += 1) {
        selected.push(pool[i].number);
        search(i + 1, sum + pool[i].number, score + pool[i].score);
        selected.pop();
      }
    }
    search(0, 0, 0);
  }
  if (!best) throw new Error("Khong tim thay to hop chua xuat hien.");
  return best;
}

// Du doan top-MAIN_COUNT cho tung vi du, dem so trung voi ket qua thuc te.
function evaluate(net, examples, draws, historyLimit = draws.length) {
  const matches = new Array(examples.length);
  const counts = new Array(MAIN_COUNT + 1).fill(0);
  let total = 0;
    let historyEnd = examples[0]?.t ?? 0;
  const historySet = new Set(draws.slice(0, Math.min(historyEnd, historyLimit)).map((d) => d.main.join("-")));
  examples.forEach((example, i) => {
    while (historyEnd < example.t && historyEnd < historyLimit) historySet.add(draws[historyEnd++].main.join("-"));
    const { out } = forward(net, example.active);
    const predicted = bestCombination(out, historySet).numbers;
    const m = predicted.filter((n) => example.actual.includes(n)).length;
    matches[i] = m;
    counts[m] += 1;
    total += m;
    historyEnd = example.t + 1;
  });
  return { matches, counts, average: examples.length > 0 ? total / examples.length : 0, size: examples.length };
}

function printDistribution(title, summary) {
  const baseline = randomMatchDistribution();
  const baselineAverage = (MAIN_COUNT * MAIN_COUNT) / MAIN_MAX;
  const atLeast2 = summary.counts.slice(2).reduce((a, b) => a + b, 0) / Math.max(summary.size, 1);
  const baselineAtLeast2 = baseline.slice(2).reduce((a, b) => a + b, 0);

  console.log(`\n${title} (${summary.size} ky)`);
  summary.counts.forEach((count, k) => {
    console.log(
      `  trung ${k}/${MAIN_COUNT}: ${String(count).padStart(5)} ky (${((count / Math.max(summary.size, 1)) * 100).toFixed(2)}%)` +
        ` | ngau nhien: ${(baseline[k] * 100).toFixed(2)}%`,
    );
  });
  console.log(
    `  Trung binh: ${summary.average.toFixed(3)}/${MAIN_COUNT} (ngau nhien: ${baselineAverage.toFixed(3)})` +
      ` | Ty le trung >= 2: ${(atLeast2 * 100).toFixed(2)}% (ngau nhien: ${(baselineAtLeast2 * 100).toFixed(2)}%)`,
  );
}

// Chay tron 3 giai doan tren draws[0, trainEnd).
function runPipeline(draws, examples, trainEnd, cfg, label) {
  const trainExamples = examples.filter((e) => e.t < trainEnd);
  const startIndex = Math.max(cfg.start - 1, cfg.window); // chi so 0-based cua ky bat dau du doan

  const net1 = createNetwork(cfg.window * MAIN_MAX, cfg.hidden, MAIN_MAX);
  trainNetwork(net1, trainExamples, cfg.epochs, cfg.lr, `${label} | GD1: train toan bo`);

  const predictExamples = trainExamples.filter((e) => e.t >= startIndex);
  const stage1 = predictExamples.length ? evaluate(net1, predictExamples, draws, trainEnd) : { matches: [], counts: new Array(MAIN_COUNT + 1).fill(0), average: 0, size: 0 };
  const selected = predictExamples.filter((_, i) => stage1.matches[i] >= cfg.minMatch);

  let net2;
  if (selected.length === 0) {
    console.log(`\n[${label}] Khong co ky nao trung >= ${cfg.minMatch} so -> bo qua giai doan train lai.`);
    net2 = cloneNetwork(net1);
  } else {
    net2 = cfg.fresh ? createNetwork(cfg.window * MAIN_MAX, cfg.hidden, MAIN_MAX) : cloneNetwork(net1);
    trainNetwork(
      net2,
      selected,
      cfg.epochs2,
      cfg.lr,
      `${label} | GD3: train lai tren ${selected.length} ky trung >= ${cfg.minMatch}${cfg.fresh ? " (khoi tao moi)" : " (tiep tuc tu mang GD1)"}`,
    );
  }
  const stage3 = predictExamples.length ? evaluate(net2, predictExamples, draws, trainEnd) : { matches: [], counts: new Array(MAIN_COUNT + 1).fill(0), average: 0, size: 0 };

  return { net1, net2, predictExamples, stage1, stage3, selected, trainExamples, startIndex };
}

function main() {
  const cfg = {
    window: readIntOption("window", DEFAULT_WINDOW, 1),
    hidden: readIntOption("hidden", DEFAULT_HIDDEN, 1),
    epochs: readIntOption("epochs", DEFAULT_EPOCHS, 1),
    epochs2: readIntOption("epochs2", DEFAULT_EPOCHS2, 1),
    lr: readFloatOption("lr", DEFAULT_LR),
    start: readIntOption("start", DEFAULT_START, 1),
    minMatch: readIntOption("minmatch", DEFAULT_MIN_MATCH, 1),
    holdout: readIntOption("holdout", DEFAULT_HOLDOUT, 0),
    fresh: readBooleanFlag("fresh"),
  };
  const dataArgument = readStringOption("data", "json/reverb.35.json");
  const dataFile = path.resolve(process.cwd(), dataArgument);

  const rawDraws = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(rawDraws) || rawDraws.length === 0) throw new Error("File du lieu phai la mot mang khong rong.");
  const draws = rawDraws.map(normalizeDraw);
  const sumFile = path.resolve(process.cwd(), `json/sumList.${MAIN_MAX}.json`);
  if (fs.existsSync(sumFile)) {
    const sums = new Map(JSON.parse(fs.readFileSync(sumFile, "utf8")).map((item) => [String(item.term), Number(item.sum)]));
    for (const draw of draws) {
      const listedSum = sums.get(draw.term);
      if (listedSum !== undefined && listedSum !== draw.main.reduce((a, b) => a + b, 0)) {
        throw new Error(`Tong sumList khong khop ket qua jackpot tai ky ${draw.term}.`);
      }
    }
  }
  const modelFile = path.resolve(process.cwd(), readModelOption());
  const predictOnly = readBooleanFlag("predict");

  const startIndex = Math.max(cfg.start - 1, cfg.window);
  if (predictOnly && draws.length < cfg.window) throw new Error(`Khong du du lieu: can it nhat ${cfg.window} ky (hien co ${draws.length}).`);
  if (!predictOnly && draws.length < 900) {
    throw new Error(`Khong du du lieu de train: can it nhat 900 ky (hien co ${draws.length}).`);
  }
  if (!predictOnly && draws.length < startIndex + 20) {
    throw new Error(`Khong du vi du train: voi --window=${cfg.window} va --start=${cfg.start}, can it nhat ${startIndex + 20} ky.`);
  }

  if (predictOnly) {
    const saved = JSON.parse(fs.readFileSync(modelFile, "utf8"));
    if (![GAME_NAME, "LOTTO 5/35 (NN train 2 giai doan: train toan bo -> chon ky trung >= N so -> train lai)"].includes(saved.game) || saved.mainMax !== MAIN_MAX || saved.mainCount !== MAIN_COUNT || saved.window !== cfg.window || saved.hidden !== cfg.hidden) {
      throw new Error(`Model ${modelFile} khong tuong thich; window/hidden/game phai khop luc train.`);
    }
    const window = encodeWindow(draws, draws.length, cfg.window);
    const net = restoreNetwork(saved.net, cfg.window * MAIN_MAX, cfg.hidden, MAIN_MAX);
    const prediction = bestCombination(forward(net, window).out, new Set(draws.map((d) => d.main.join("-"))));
    const specialNet = restoreSpecialWeights(saved.specialNet, cfg.hidden);
    const special = topNumbers(specialForward(specialNet, window).output, 1)[0];
    const numbers = prediction.numbers.sort((a, b) => a - b);
    logPrediction({ game: String(MAIN_MAX), sourceTerm: draws.at(-1).term, numbers, special: special.number, model: path.relative(process.cwd(), modelFile), mode: "predict" });
    console.log(`${GAME_NAME}\\nDu lieu moi nhat: ky ${draws.at(-1).term}\\nDu doan: ${formatMain(numbers)} | DB ${formatNumber(special.number)}`);
    console.log(`Diem to hop: z=${prediction.z.toFixed(3)}, diem=${prediction.finalScore.toFixed(6)}`);
    return;
  }

  console.log(`PHAN TICH & DU DOAN ${GAME_NAME}`);
  console.log(`Nguon: ${dataArgument}`);
  console.log(`Du lieu: ${draws.length} ky, den ky ${draws.at(-1).term} ngay ${draws.at(-1).date}`);
  console.log(
    `Kien truc: input ${cfg.window}x${MAIN_MAX}=${cfg.window * MAIN_MAX} -> hidden ${cfg.hidden} (sigmoid) -> output ${MAIN_MAX} (tuyen tinh); du doan ky ke tiep, lay top ${MAIN_COUNT} so.`,
  );
  console.log(
    `Quy trinh: GD1 train ${cfg.epochs} epoch tren TOAN BO ${draws.length - cfg.window} vi du -> GD2 du doan tu ky thu ${startIndex + 1}` +
      ` -> GD3 chon ky trung >= ${cfg.minMatch} so, train lai ${cfg.epochs2} epoch.`,
  );

  if (cfg.window > cfg.start - 1) {
    console.log(
      `LUU Y: window=${cfg.window} lon hon --start=${cfg.start}, nen moi ky chi du doan duoc khi da co du ${cfg.window} ky phia truoc:` +
        ` ky dau tien du doan duoc la ky thu ${startIndex + 1}, tong cong chi co ${draws.length - cfg.window} vi du huan luyen.`,
    );
  }

  const examples = buildExamples(draws, cfg.window);
  const specialNet = createSpecialNetwork(cfg.window * MAIN_MAX, cfg.hidden);
  trainSpecial(specialNet, buildSpecialExamples(draws, cfg.window), cfg.epochs, cfg.lr);

  // ===== CHAY CHINH: dung toan bo du lieu =====
  console.log("\n================ CHAY CHINH (toan bo du lieu) ================");
  const main1 = runPipeline(draws, examples, draws.length, cfg, "chinh");
  fs.mkdirSync(path.dirname(modelFile), { recursive: true });
  fs.writeFileSync(modelFile, JSON.stringify({ game: GAME_NAME, mainMax: MAIN_MAX, mainCount: MAIN_COUNT, window: cfg.window, hidden: cfg.hidden, net: main1.net2, specialNet }));
  console.log(`Model da luu: ${modelFile}`);

  printDistribution(
    `GD2 - Du doan tu ky ${main1.startIndex + 1} (mang GD1, TRONG MAU: da train tren chinh cac ky nay)`,
    main1.stage1,
  );
  console.log(`  => Co ${main1.selected.length} ky trung >= ${cfg.minMatch} so duoc chon de train lai.`);
  printDistribution("Sau GD3 - cung tap ky tren, mang da train lai (van TRONG MAU)", main1.stage3);

  const nextWindow = encodeWindow(draws, draws.length, cfg.window);
  const historySet = new Set(draws.map((d) => d.main.join("-")));
  const next1 = bestCombination(forward(main1.net1, nextWindow).out, historySet);
  const next3 = bestCombination(forward(main1.net2, nextWindow).out, historySet);
  const nextSpecial = topNumbers(specialForward(specialNet, nextWindow).output, 1)[0];
  const sortedNumbers = (list) => [...list.numbers].sort((a, b) => a - b);
  const numbers = sortedNumbers(next3);
  logPrediction({ game: String(MAIN_MAX), sourceTerm: draws.at(-1).term, numbers, special: nextSpecial.number, model: path.relative(process.cwd(), modelFile), mode: "retrain" });

  console.log(`\\n>>> DU DOAN KY TIEP THEO (sau ky ${draws.at(-1).term}):`);
  console.log(
    `  Mang GD1 (truoc khi train lai): ${formatMain(sortedNumbers(next1))}` +
      "",
  );
  console.log(
    `  Mang GD3 (sau khi train lai)  : ${formatMain(sortedNumbers(next3))}` +
      "",
  );
  console.log(`Diem to hop GD3: z=${next3.z.toFixed(3)}, diem=${next3.finalScore.toFixed(6)}`);
  console.log(`  So dac biet: ${formatNumber(nextSpecial.number)} (${(nextSpecial.score * 100).toFixed(2)}%)`);

  // ===== KIEM TRA NGOAI MAU (tuy chon) =====
  if (cfg.holdout > 0) {
    const trainEnd = draws.length - cfg.holdout;
    if (trainEnd < startIndex + 20) {
      console.log(`\n--holdout=${cfg.holdout} qua lon so voi du lieu, bo qua kiem tra ngoai mau.`);
    } else {
      console.log(
        `\n================ KIEM TRA NGOAI MAU: giu lai ${cfg.holdout} ky cuoi (ky ${draws[trainEnd].term}..${draws.at(-1).term}) ================`,
      );
      console.log("Lap lai TOAN BO quy trinh 3 giai doan chi voi du lieu truoc doan giu lai, roi kiem tra tren doan do.");
      const check = runPipeline(draws, examples, trainEnd, { ...cfg, window: Math.min(cfg.window, trainEnd - 20) }, "ngoai mau");
      const testExamples = examples.filter((e) => e.t >= trainEnd);

      printDistribution("NGOAI MAU - mang GD1 (chua train lai)", evaluate(check.net1, testExamples, draws, trainEnd));
      printDistribution("NGOAI MAU - mang GD3 (da train lai tren cac ky trung >= " + cfg.minMatch + ")", evaluate(check.net2, testExamples, draws, trainEnd));
    }
  }

}

try {
  main();
} catch (error) {
  console.error(`Loi: ${error.message}`);
  process.exitCode = 1;
}