/**
 * Normal distribution random number (Box-Muller transform)
 * Identical logic to original global normal_random() in Main.js
 */
export function normalRandom(mean = 0, variance = 1, includeNegatives = false) {
  mean = 1.0 * mean;
  variance = 1.0 * variance;
  if (mean === 0 && variance === 0) return 0;
  let V1, V2, S, X;
  do {
    let U1, U2;
    do {
      U1 = Math.random();
      U2 = Math.random();
      V1 = 2 * U1 - 1;
      V2 = 2 * U2 - 1;
      S = V1 * V1 + V2 * V2;
    } while (S > 1);
    X = Math.sqrt(-2 * Math.log(S) / S) * V1;
    X = mean + Math.sqrt(variance) * X;
  } while (!includeNegatives && X <= 0);
  return X;
}

/**
 * Average of a numeric array.
 * Replaces Array.prototype.average global from Main.js
 */
export function arrayAverage(arr) {
  if (arr.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < arr.length; i++) total += arr[i];
  return total / arr.length;
}
