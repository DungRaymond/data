#!/usr/bin/env node
import { updateGames } from "./vietlott.js";

const args = process.argv.slice(2);
const options = {
  dryRun: args.includes("--dry-run"),
  maxFetch: Number.POSITIVE_INFINITY,
};

const maxArg = args.find((arg) => arg.startsWith("--max="));
if (maxArg) {
  const maxValue = Number(maxArg.split("=")[1]);
  options.maxFetch = Number.isFinite(maxValue) ? maxValue : Number.POSITIVE_INFINITY;
}

const games = args.filter((arg) => !arg.startsWith("--"));

try {
  const results = await updateGames(games, options);

  results.forEach((result) => {
    const terms = result.added.map((draw) => draw.term).join(", ") || "none";
    const mode = options.dryRun ? "dry-run" : "updated";
    console.log(
      `[${mode}] ${result.game}: ${result.file} ${result.currentCount} -> ${result.nextCount}; latest ${result.latestTerm}; added ${terms}`,
    );
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
