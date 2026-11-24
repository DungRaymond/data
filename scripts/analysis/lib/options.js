/**
 * Parse an integer CLI option `--name=value` with lower bound validation.
 */
export function readIntOption(name, defaultValue, min = 0) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).findLast((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isInteger(parsed) || parsed < min) throw new Error(`--${name} phai la so nguyen >= ${min}.`);
  return parsed;
}

/**
 * Parse a strictly positive floating-point CLI option `--name=value`.
 */
export function readFloatOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).findLast((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isFinite(parsed) || parsed <= 0) throw new Error(`--${name} phai la so > 0.`);
  return parsed;
}

/**
 * Parse a non-negative floating-point CLI option `--name=value`.
 */
export function readNonNegFloatOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).findLast((value) => value.startsWith(prefix));
  if (!argument) return defaultValue;
  const parsed = Number(argument.slice(prefix.length));
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`--${name} phai la so >= 0.`);
  return parsed;
}

/**
 * Parse a string CLI option `--name=value`.
 */
export function readStringOption(name, defaultValue) {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).findLast((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length) : defaultValue;
}

/**
 * Check whether boolean CLI flag `--name` is present.
 */
export function readBooleanFlag(name) {
  return process.argv.slice(2).includes(`--${name}`);
}
