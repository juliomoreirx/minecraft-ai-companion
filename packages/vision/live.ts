import type { Grid, Observation } from "./contract";

// Keep native pixel boundaries on typical Bedrock windows. Bound analysis cost on larger monitors.
export function frameSize(width: number, height: number) {
  const scale = Math.min(1, 1600 / width, 900 / height);
  return { w: Math.floor(width * scale), h: Math.floor(height * scale) };
}
// Use only the grey slot borders. Reject ambiguous layouts before recognizing icons.
// The player grid has three adjoining rows, a spacer, then a separate nine-slot bar.
export function playerGrid(frame: ImageData): Grid | null {
  const { width: w, height: h, data } = frame;
  if (w < 162 || h < 110) return null;
  const first = Math.floor(h * 0.33);
  const lines = new Float32Array(w);
  const edges = new Uint8Array(w * h);
  const neutral = (p: number) =>
    Math.abs(data[p] - data[p + 1]) + Math.abs(data[p + 1] - data[p + 2]) < 32;
  for (let y = 1; y < h; y++) {
    for (let x = 1; x < w; x++) {
      const i = y * w + x,
        k = i * 4;
      if (!neutral(k)) continue;
      // Light rim of the previous slot immediately followed by the dark inset.
      if (data[k - 4] - data[k] > 48 && neutral(k - 4)) {
        edges[i] = 1;
        if (y >= first) lines[x]++;
      }
    }
  }
  const peaks: number[] = [];
  for (let x = 2; x < w - 2; x++) {
    if (
      lines[x] >= Math.max(15, h * 0.048) &&
      lines[x] >= lines[x - 1] &&
      lines[x] > lines[x + 1]
    )
      peaks.push(x);
  }
  // Fit inner boundaries 1 and 8, keeping only regularly spaced columns.
  const strongest = peaks.sort((a, b) => lines[b] - lines[a]).slice(0, 70);
  const candidates: { x: number; size: number; score: number }[] = [];
  for (const a of strongest)
    for (const b of strongest) {
      const size = (b - a) / 7,
        x = a - size;
      if (size < 14 || size > h / 4.1 || x < -1 || b + size > w + 1) continue;
      let score = 0,
        hits = 0;
      for (let j = 1; j < 9; j++) {
        const u = Math.round(x + j * size);
        const best = Math.max(lines[u], lines[u - 1], lines[u + 1]);
        score += Math.min(best, size * 4);
        if (best > size * 1.8) hits++;
      }
      if (hits >= 7) candidates.push({ x: Math.max(0, x), size, score });
    }
  let winner: Grid | null = null,
    quality = 0;
  for (const { x, size: s } of candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)) {
    const across = new Uint8Array(h),
      down = new Uint8Array(h);
    for (let y = 1; y < h; y++) {
      for (let j = 1; j < 9; j++) {
        const k = y * w + Math.round(x + j * s);
        if (edges[k] || edges[k - 1] || edges[k + 1]) down[y]++;
      }
      for (let j = 0; j < 9; j++) {
        // Numbers can cover the centre and right of a slot's lower rim.
        let hits = 0;
        for (const offset of [0.14, 0.25, 0.5, 0.66, 0.83]) {
          const k = 4 * (y * w + Math.round(x + (j + offset) * s));
          if (
            neutral(k) &&
            neutral(k - 4 * w) &&
            data[k - 4 * w] - data[k] > 42
          )
            hits++;
        }
        if (hits >= 2) across[y]++;
      }
    }
    // Reject chest/crafting lists with extra full rows of matching slots.
    const full = (y: number) => y >= 0 && y < h && down[Math.round(y)] >= 6;
    const band = (y: number) =>
      // The stack count can extend over the right bevel from row 10 of 18.
      [0.12, 0.25, 0.38, 0.5, 0.8].filter((k) => full(y + k * s)).length;
    const rim = (y: number) =>
      Math.max(
        across[Math.round(y)] || 0,
        across[Math.round(y) - 1] || 0,
        across[Math.round(y) + 1] || 0,
      );
    for (let mid = first; mid < h - 3 * s; mid++) {
      if (across[mid] < 6 || rim(mid + s) < 6) continue;
      const y = mid - s;
      if (
        y < h * 0.26 ||
        y + 4.08 * s > h + 1 ||
        band(y) < 4 ||
        band(y + s) < 4 ||
        band(y + 2 * s) < 4
      )
        continue;
      if (
        [1.25, 1.75, 2.25, 2.75, 3.25].some(
          (offset) => band(y - offset * s) >= 3,
        )
      )
        continue;
      if (band(y + 4.5 * s) >= 3) continue;
      let bestGap = 0,
        gapScore = 0;
      // Separate hotbar must have a real gap, not a fourth contiguous row.
      for (let gap = Math.max(2, Math.round(0.1 * s)); gap <= 0.55 * s; gap++) {
        const bar = y + 3 * s + gap;
        if (bar + s > h + 1 || full(y + 3 * s + 0.5 * gap) || band(bar) < 4)
          continue;
        const end = Math.round(bar + s);
        let matches = 0;
        for (let d = 1; d <= Math.max(2, Math.round(s * 0.09)); d++) {
          if (!full(bar - d)) matches++;
          if (full(bar + d)) matches++;
          if (full(end - d)) matches++;
          if (!full(end + d)) matches++;
        }
        const value = matches - Math.abs(gap - (s * 3) / 18) * 0.28;
        if (value > gapScore) {
          gapScore = value;
          bestGap = gap;
        }
      }
      if (!bestGap) continue;
      const score =
        (across[mid] + rim(mid + s) + band(y) + band(y + s) + band(y + 2 * s)) *
        s;
      if (score > quality) {
        quality = score;
        winner = { x, y, size: s, gap: bestGap, rows: 4 };
      }
    }
  }
  return winner;
}

// Require two consistent readings. Ignore tiny color changes from video compression.
export function readingKey(rows: Observation[]) {
  return rows
    .map((r) =>
      r.occupied
        ? [
            r.slot,
            r.label?.key ?? "?",
            r.confidence,
            r.quantity ?? "?",
            r.signature.reduce(
              (sum, c) => sum + (c >> 8) + ((c >> 4) & 15) + (c & 15),
              0,
            ) >> 6,
          ].join("/")
        : ".",
    )
    .join("|");
}
