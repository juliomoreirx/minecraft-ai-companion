import type { Label, Reference } from "./contract.ts";
import type { Item } from "../core/schema.ts";
// Hand-tuned color and silhouette cues. No game textures are bundled.
const known: Record<string, [string, Item["category"]]> = {
  diamond: ["Diamante", "Recursos"],
  emerald: ["Esmeralda", "Recursos"],
  gold_ingot: ["Barra de ouro", "Recursos"],
  iron_ingot: ["Barra de ferro", "Recursos"],
  coal: ["Carvão", "Recursos"],
  redstone: ["Pó de redstone", "Recursos"],
  lapis_lazuli: ["Lápis-lazúli", "Recursos"],
  apple: ["Maçã", "Alimentos"],
  carrot: ["Cenoura", "Alimentos"],
  stick: ["Graveto", "Recursos"],
  diamond_pickaxe: ["Picareta de diamante", "Ferramentas"],
  diamond_sword: ["Espada de diamante", "Equipamentos"],
  stone: ["Pedra", "Blocos"],
  cobblestone: ["Pedregulho", "Blocos"],
  oak_planks: ["Tábuas de carvalho", "Blocos"],
  oak_log: ["Tronco de carvalho", "Blocos"],
  dirt: ["Terra", "Blocos"],
  sand: ["Areia", "Blocos"],
  obsidian: ["Obsidiana", "Blocos"],
  netherrack: ["Netherrack", "Blocos"],
  grass_block: ["Bloco de grama", "Blocos"],
};
export const catalog: Label[] = Object.entries(known).map(
  ([id, [name, category]]) => ({ key: "minecraft:" + id, name, category }),
);
function distance(a: number[], b: number[]) {
  let d = 0;
  for (let i = 0; i < a.length; i++)
    for (const shift of [0, 4, 8]) {
      const diff = ((a[i] >> shift) & 15) - ((b[i] >> shift) & 15);
      d += diff * diff;
    }
  return Math.sqrt(d / (a.length * 3));
}
export function identify(
  data: Uint8ClampedArray,
  n: number,
  refs: Reference[],
  labels: Label[],
) {
  const pixel = (x: number, y: number) =>
    4 * (Math.floor(y * n) * n + Math.floor(x * n));
  const signature: number[] = [];
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 8; x++) {
      const c = [0, 0, 0];
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const k = pixel(
            0.07 + (0.86 * (x + (i + 0.5) / 4)) / 8,
            0.075 + 0.103 * (y + (j + 0.5) / 4),
          );
          for (let a = 0; a < 3; a++) c[a] += data[k + a];
        }
      signature.push(((c[0] >> 8) << 8) | ((c[1] >> 8) << 4) | (c[2] >> 8));
    }
  // Bedrock highlights a hovered slot with a white upper/left rim and green fill.
  // The highlight and the mouse can mask the icon. Never learn them as an item.
  let brightRim = 0,
    greenFill = 0;
  for (const v of [0.16, 0.32, 0.5, 0.68, 0.84]) {
    for (const index of [pixel(0.028, v), pixel(v, 0.028)]) {
      if (Math.min(data[index], data[index + 1], data[index + 2]) > 185)
        brightRim++;
    }
    for (const index of [
      pixel(0.12, v),
      pixel(0.88, v),
      pixel(v, 0.12),
      pixel(v, 0.88),
    ]) {
      const r = data[index],
        g = data[index + 1],
        b = data[index + 2];
      if (g > 140 && g > r + 28 && g > b + 18) greenFill++;
    }
  }
  if (brightRim >= 5 && greenFill >= 4)
    return {
      signature,
      occupied: false,
      label: null,
      reason: "Cursor sobre a posição",
      obscured: true,
    };
  let total = 0,
    fg = 0,
    cyan = 0,
    green = 0,
    gold = 0,
    red = 0,
    blue = 0,
    dark = 0,
    light = 0,
    brown = 0,
    gray = 0,
    purple = 0,
    top = 0,
    body = 0,
    leaves = 0;
  let rsum = 0,
    gsum = 0,
    bsum = 0,
    sq = 0;
  let interior = 0;
  const colors: number[] = [];
  for (let y = 0.1; y < 0.9; y += 0.04)
    for (let x = 0.1; x < 0.9; x += 0.04) {
      if (y > 0.57 && x > 0.28) continue;
      const k = pixel(x, y),
        r = data[k],
        g = data[k + 1],
        b = data[k + 2];
      const spread = Math.max(r, g, b) - Math.min(r, g, b);
      total++;
      colors.push(r, g, b);
      // Ignore the low-contrast blue pointer halo on the neutral background.
      if (
        (spread <= 12 && r >= 125 && r <= 155) ||
        (r >= 95 &&
          r <= 145 &&
          g >= 129 &&
          g <= 154 &&
          b >= g &&
          b <= 194 &&
          r <= g)
      )
        continue;
      fg++;
      if (x > 0.2 && x < 0.8 && y > 0.2 && y < 0.8) interior++;

      rsum += r;
      gsum += g;
      bsum += b;
      sq += r * r;
      if (b > 120 && g > 140 && r < g * 0.74 && b > g * 0.79) cyan++;
      if (g > 90 && g > r * 1.35 && g > b * 1.24) green++;
      if (g > r * 1.1 && g > b * 1.4 && y < 0.45) leaves++;
      if (r > 190 && g > 135 && b < 105) gold++;
      if (r > 106 && r > g * 2 && r > b * 1.65) red++;
      if (b > 90 && b > g * 1.35 && b > r * 1.7) blue++;
      if (Math.max(r, g, b) < 68) dark++;
      if (spread < 23 && g > 180) light++;
      if (r > 64 && r > g * 1.12 && g > b * 1.18) brown++;
      if (spread < 13) gray++;
      if (b > r * 1.17 && b > g * 1.28 && b < 110) purple++;
      if (y < 0.34) top++;
      if (y > 0.42) body++;
    }
  const occupied =
    Math.max(...colors) - Math.min(...colors) > 26 && fg > 7 && interior >= 4;
  const matches = refs
    .map((r) => ({ ...r, d: distance(signature, r.signature) }))
    .sort((a, b) => a.d - b.d);
  const nearest = matches[0];
  if (
    occupied &&
    nearest &&
    nearest.d < 1.28 &&
    (!matches[1] || matches[1].d - nearest.d > 0.24)
  ) {
    const label = labels.find((l) => l.key === nearest.key);
    if (label)
      return { signature, occupied, label, reason: "Referência local" };
  }
  const r = rsum / fg,
    g = gsum / fg,
    b = bsum / fg,
    contrast = Math.sqrt(Math.max(0, sq / fg - r * r));
  const solid = fg > total * 0.74;
  let id = "";
  if (occupied) {
    if (cyan > 12 && brown > 6)
      id = top > body * 1.45 ? "diamond_pickaxe" : "diamond_sword";
    else if (cyan > fg * 0.21) id = "diamond";
    else if (leaves > 28 && brown > 25) id = "grass_block";
    else if (green > fg * 0.27) id = "emerald";
    else if (gold > fg * 0.2 && green > 5) id = "carrot";
    else if (gold > fg * 0.25) id = "gold_ingot";
    else if (red > fg * 0.32) id = green > 1 || r > 170 ? "apple" : "redstone";
    else if (blue > fg * 0.3) id = "lapis_lazuli";
    else if (purple > fg * 0.2 && r < 66) id = "obsidian";
    else if (dark > fg * 0.55 && gray > fg * 0.55) id = "coal";
    else if (light > fg * 0.29 && gray > fg * 0.55) id = "iron_ingot";
    else if (solid && gray > fg * 0.75 && r > 65 && r < 157)
      id = contrast > 25 ? "cobblestone" : "stone";
    else if (solid && r > g * 1.4 && b > g * 0.72) id = "netherrack";
    else if (solid && r > 167 && g > 153 && b > 95 && b < g * 0.86) id = "sand";
    else if (solid && brown > fg * 0.53)
      id = r > 123 ? "oak_planks" : contrast > 29 ? "oak_log" : "dirt";
    else if (fg < total * 0.28 && brown > fg * 0.55) id = "stick";
  }
  const label = labels.find((l) => l.key === "minecraft:" + id) ?? null;
  return {
    signature,
    occupied,
    label,
    reason: label
      ? "Sugestão visual"
      : occupied
        ? "Sem identificação"
        : "Possível vazio",
  };
}
