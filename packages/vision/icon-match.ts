import type { OfficialIcon, OfficialItem } from "./contract.ts";

export type IconDescriptor = {
  colors: number[];
  alpha: number[];
  masked?: number[];
};

export type IconDistance = {
  distance: number;
  colorDiff: number;
  alphaDiff: number;
};

export type CatalogMatch = {
  item: OfficialItem;
  distance: number;
  colorDiff: number;
  alphaDiff: number;
};

export type CatalogMatchResult = {
  best: CatalogMatch | null;
  second: CatalogMatch | null;
  margin: number;
  alternatives: OfficialItem[];
};

// Conservative initial thresholds; tune only on calibration captures.
export const CERTAIN_MAX_D = 1.15;
export const CERTAIN_MIN_MARGIN = 0.35;
export const CERTAIN_MAX_ALPHA = 0.16;
export const UNCERTAIN_MAX_D = 2.25;

const GRID = 8;
const SAMPLES = 4;
const MIN_UV = 0.12;
const SPAN_UV = 0.76;
const SLOT_BG = 139;

function packColor(r: number, g: number, b: number) {
  const rq = Math.max(0, Math.min(15, Math.round(r / 17)));
  const gq = Math.max(0, Math.min(15, Math.round(g / 17)));
  const bq = Math.max(0, Math.min(15, Math.round(b / 17)));
  return (rq << 8) | (gq << 4) | bq;
}

function isDigitCell(gx: number, gy: number) {
  return gx >= 4 && gy >= 5;
}

function isNearSlotBg(r: number, g: number, b: number) {
  return (
    Math.abs(r - SLOT_BG) <= 10 &&
    Math.abs(g - SLOT_BG) <= 10 &&
    Math.abs(b - SLOT_BG) <= 10 &&
    Math.max(r, g, b) - Math.min(r, g, b) <= 10
  );
}

function isPointerHalo(r: number, g: number, b: number) {
  return (
    r >= 95 && r <= 145 && g >= 129 && g <= 154 && b >= g && b <= 194 && r <= g
  );
}

function isPackedNearSlotBg(packed: number) {
  const r = ((packed >> 8) & 15) * 17;
  const g = ((packed >> 4) & 15) * 17;
  const b = (packed & 15) * 17;
  return (
    Math.abs(r - SLOT_BG) <= 18 &&
    Math.abs(g - SLOT_BG) <= 18 &&
    Math.abs(b - SLOT_BG) <= 18 &&
    Math.max(r, g, b) - Math.min(r, g, b) <= 17
  );
}

// Extracts an 8x8 icon descriptor from a rendered slot crop on classic UI gray,
// dynamically masking white stack digits and their drop shadows in the lower-right area.
export function extractSlotIcon(
  data: Uint8ClampedArray,
  n: number,
): IconDescriptor {
  const digitMask = new Uint8Array(n * n);
  const yStart = Math.floor(n * 0.5);
  const xStart = Math.floor(n * 0.28);
  for (let py = yStart; py < n; py++) {
    for (let px = xStart; px < n; px++) {
      const k = (py * n + px) * 4;
      if (Math.min(data[k], data[k + 1], data[k + 2]) > 195) {
        const eyMax = Math.min(n - 1, py + 4);
        const exMax = Math.min(n - 1, px + 4);
        for (let ey = Math.max(0, py - 1); ey <= eyMax; ey++) {
          for (let ex = Math.max(0, px - 1); ex <= exMax; ex++) {
            digitMask[ey * n + ex] = 1;
          }
        }
      }
    }
  }

  const colors: number[] = [];
  const alpha: number[] = [];
  const masked: number[] = [];
  const maxIdx = n - 1;
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      let fr = 0,
        fg = 0,
        fb = 0,
        fgCount = 0;
      let ar = 0,
        ag = 0,
        ab = 0,
        kept = 0,
        digitHits = 0;
      for (let j = 0; j < SAMPLES; j++) {
        const v = MIN_UV + (SPAN_UV * (gy + (j + 0.5) / SAMPLES)) / GRID;
        const py = Math.max(0, Math.min(maxIdx, Math.floor(v * n)));
        for (let i = 0; i < SAMPLES; i++) {
          const u = MIN_UV + (SPAN_UV * (gx + (i + 0.5) / SAMPLES)) / GRID;
          const px = Math.max(0, Math.min(maxIdx, Math.floor(u * n)));
          if (digitMask[py * n + px]) {
            digitHits++;
            continue;
          }
          const k = (py * n + px) * 4;
          const r = data[k],
            g = data[k + 1],
            b = data[k + 2];
          ar += r;
          ag += g;
          ab += b;
          kept++;
          if (!isNearSlotBg(r, g, b) && !isPointerHalo(r, g, b)) {
            fr += r;
            fg += g;
            fb += b;
            fgCount++;
          }
        }
      }
      masked.push(digitHits >= 4 ? 1 : 0);
      alpha.push(kept > 0 ? Math.round((fgCount / kept) * 15) : 0);
      if (fgCount > 0) {
        colors.push(packColor(fr / fgCount, fg / fgCount, fb / fgCount));
      } else if (kept > 0) {
        colors.push(packColor(ar / kept, ag / kept, ab / kept));
      } else {
        colors.push(packColor(SLOT_BG, SLOT_BG, SLOT_BG));
      }
    }
  }
  return { colors, alpha, masked };
}

// Extracts the exact same 8x8 descriptor from a transparent RGBA sprite canvas.
export function extractSpriteIcon(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): IconDescriptor {
  const colors: number[] = [];
  const alpha: number[] = [];
  const maxX = width - 1;
  const maxY = height - 1;
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      let fr = 0,
        fg = 0,
        fb = 0,
        weight = 0;
      for (let j = 0; j < SAMPLES; j++) {
        const v = MIN_UV + (SPAN_UV * (gy + (j + 0.5) / SAMPLES)) / GRID;
        const py = Math.max(0, Math.min(maxY, Math.floor(v * height)));
        for (let i = 0; i < SAMPLES; i++) {
          const u = MIN_UV + (SPAN_UV * (gx + (i + 0.5) / SAMPLES)) / GRID;
          const px = Math.max(0, Math.min(maxX, Math.floor(u * width)));
          const k = (py * width + px) * 4;
          const a = rgba[k + 3] / 255;
          if (a <= 0.05) continue;
          const r = rgba[k] * a + SLOT_BG * (1 - a);
          const g = rgba[k + 1] * a + SLOT_BG * (1 - a);
          const b = rgba[k + 2] * a + SLOT_BG * (1 - a);
          fr += r * a;
          fg += g * a;
          fb += b * a;
          weight += a;
        }
      }
      const total = SAMPLES * SAMPLES;
      const frac = Math.max(0, Math.min(1, weight / total));
      alpha.push(Math.round(frac * 15));
      if (weight > 0) {
        colors.push(packColor(fr / weight, fg / weight, fb / weight));
      } else {
        colors.push(packColor(SLOT_BG, SLOT_BG, SLOT_BG));
      }
    }
  }
  return { colors, alpha };
}

export function iconDistance(
  slot: IconDescriptor,
  ref: IconDescriptor | OfficialIcon,
): IconDistance {
  let alphaSum = 0;
  let alphaWeight = 0;
  let colorSum = 0;
  let colorWeight = 0;
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const idx = gy * GRID + gx;
      if (slot.masked ? slot.masked[idx] === 1 : isDigitCell(gx, gy)) continue;
      const sa = slot.alpha[idx];
      const ra = ref.alpha[idx];
      const sc = slot.colors[idx];
      const rc = ref.colors[idx];

      // Suppress silhouette penalty when a gray block face happens to match #8b8b8b.
      const grayFace = isPackedNearSlotBg(rc) && isPackedNearSlotBg(sc);
      if (!grayFace) {
        alphaSum += Math.abs(sa - ra) / 15;
      }
      alphaWeight += 1;

      const sr = (sc >> 8) & 15;
      const sg = (sc >> 4) & 15;
      const sb = sc & 15;
      const rr = (rc >> 8) & 15;
      const rg = (rc >> 4) & 15;
      const rb = rc & 15;

      const active = sa >= 3 || ra >= 3;
      if (active) {
        const dr = sr - rr;
        const dg = sg - rg;
        const db = sb - rb;
        const rgb = Math.sqrt((dr * dr + dg * dg + db * db) / 3);
        const dc1 = sr - sg - (rr - rg);
        const dc2 = sg - sb - (rg - rb);
        const chroma = Math.sqrt((dc1 * dc1 + dc2 * dc2) / 2);
        const both = sa >= 3 && ra >= 3;
        const w = both ? 1.0 + Math.min(sa, ra) / 30 : 0.65;
        colorSum += (rgb * 0.72 + chroma * 0.28 + (both ? 0 : 1.1)) * w;
        colorWeight += w;
      }
    }
  }
  const alphaDiff = alphaWeight ? alphaSum / alphaWeight : 1;
  const colorDiff = colorWeight ? colorSum / colorWeight : 15;
  // Blend color and silhouette mismatch so thin 2D items never match solid 3D blocks.
  const distance = colorDiff + alphaDiff * 3.8;
  return { distance, colorDiff, alphaDiff };
}

export function matchOfficialCatalog(
  slotDesc: IconDescriptor,
  entries: OfficialItem[],
): CatalogMatchResult {
  const scored: CatalogMatch[] = [];
  for (const item of entries) {
    if (!item.icon) continue;
    const d = iconDistance(slotDesc, item.icon);
    scored.push({
      item,
      distance: d.distance,
      colorDiff: d.colorDiff,
      alphaDiff: d.alphaDiff,
    });
  }
  scored.sort((a, b) => a.distance - b.distance);
  const best = scored[0] ?? null;
  const second = scored[1] ?? null;
  const margin = best && second ? second.distance - best.distance : 99;
  const alternatives: OfficialItem[] = [];
  if (best) {
    for (let i = 1; i < scored.length && alternatives.length < 3; i++) {
      if (scored[i].distance <= UNCERTAIN_MAX_D + 0.75) {
        alternatives.push(scored[i].item);
      }
    }
  }
  return { best, second, margin, alternatives };
}
