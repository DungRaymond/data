import { updateGame } from "./vietlott.js";

const result = await updateGame("power");
console.log(
  `[updated] ${result.game}: ${result.file} ${result.currentCount} -> ${result.nextCount}`,
);
