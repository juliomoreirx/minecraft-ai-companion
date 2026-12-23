// Rows of a five-column bitmap. Match the white foreground, ignoring the shadow.
const font = [
  [14, 17, 19, 21, 25, 17, 14],
  [4, 12, 4, 4, 4, 4, 31],
  [14, 17, 1, 6, 8, 16, 31],
  [30, 1, 1, 14, 1, 1, 30],
  [2, 6, 10, 18, 31, 2, 2],
  [31, 16, 30, 1, 1, 17, 14],
  [6, 8, 16, 30, 17, 17, 14],
  [31, 17, 1, 2, 4, 4, 4],
  [14, 17, 17, 14, 17, 17, 14],
  [14, 17, 17, 15, 1, 2, 12],
  [14, 17, 17, 17, 17, 17, 14],
  [14, 17, 1, 2, 4, 8, 31],
  [14, 17, 1, 14, 1, 17, 14],
  [14, 17, 16, 30, 17, 17, 14],
  [14, 17, 17, 15, 1, 17, 14],
  [14, 17, 1, 6, 8, 17, 31],
  [14, 17, 1, 6, 1, 17, 14],
  [2, 5, 9, 17, 31, 1, 1],
];
const value = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 2, 3, 6, 9, 2, 3, 4];
export function digits(data: Uint8ClampedArray, n: number) {
  const white = new Uint8Array(n * n);
  for (let i = 0; i < white.length; i++)
    white[i] =
      // Chroma subsampling bleeds saturated icon colours into white digits.
      Math.min(data[4 * i], data[4 * i + 1], data[4 * i + 2]) > 198 ? 1 : 0;
  const sample = (x: number, y: number) =>
    white[Math.floor(y) * n + Math.floor(x)] || 0;
  function read(x: number, y: number, scale: number) {
    const bits: number[] = [];
    let ink = 0;
    for (let j = 0; j < 7; j++) {
      let row = 0;
      for (let i = 0; i < 5; i++) {
        const on = sample(x + (i + 0.5) * scale, y + (j + 0.5) * scale);
        row = (row << 1) | on;
        ink += on;
      }
      bits.push(row);
    }
    let min = 36,
      num = -1;
    if (ink >= 7 && ink < 26)
      for (let k = 0; k < font.length; k++) {
        let errors = 0;
        for (let j = 0; j < 7; j++) {
          let d = bits[j] ^ font[k][j];
          while (d) {
            errors++;
            d &= d - 1;
          }
        }
        if (errors < min) {
          min = errors;
          num = value[k];
        }
      }
    return { num, min, ink };
  }
  const scores = new Map<number, number>();
  for (const s of [n / 18, n / 20, n / 22, n / 24, n / 26, n / 16]) {
    for (let right = n; right >= n * 0.8; right -= 0.5 * s)
      for (let bottom = n; bottom >= n * 0.79; bottom -= 0.5 * s) {
        const y = bottom - 7 * s,
          x = right - 5 * s;
        const unit = read(x, y, s);
        if (unit.min > 3) continue;
        const ten = read(x - 6 * s, y, s);
        if (ten.ink > 5 && (ten.min > 3 || ten.num <= 0)) continue;
        const both = ten.ink > 5;
        const qty = both ? 10 * ten.num + unit.num : unit.num;
        if (qty < 1 || qty > 64) continue;
        const score =
          unit.min +
          (both ? ten.min - 4 : 0) +
          ((2 * n - right - bottom) / s) * 0.18;
        scores.set(qty, Math.min(scores.get(qty) ?? 99, score));
      }
  }
  const best = [...scores].sort((a, b) => a[1] - b[1]);
  if (
    !best.length ||
    best[0][1] > 2.95 ||
    (best[1] && best[1][1] - best[0][1] < 0.6)
  )
    return null;
  return best[0][0];
}
