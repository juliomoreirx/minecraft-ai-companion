import type {
  Label,
  OfficialItem,
  Reference,
  Observation,
} from "./contract.ts";
import type { Item } from "../core/schema.ts";
import {
  CERTAIN_MAX_ALPHA,
  CERTAIN_MAX_D,
  CERTAIN_MIN_MARGIN,
  UNCERTAIN_MAX_D,
  extractSlotIcon,
  matchOfficialCatalog,
} from "./icon-match.ts";
// Hand-tuned color and silhouette cues. No game textures are bundled.
const known: Record<string, [string, Item["category"]]> = {
  diamond: ["Diamante", "Recursos"],
  emerald: ["Esmeralda", "Recursos"],
  gold_ingot: ["Barra de ouro", "Recursos"],
  iron_ingot: ["Barra de ferro", "Recursos"],
  coal: ["Carvão", "Recursos"],
  poppy: ["Papoula", "Blocos"],
  cornflower: ["Centáurea", "Blocos"],
  redstone: ["Pó de redstone", "Recursos"],
  lapis_lazuli: ["Lápis-lazúli", "Recursos"],
  apple: ["Maçã", "Alimentos"],
  carrot: ["Cenoura", "Alimentos"],
  stick: ["Graveto", "Recursos"],
  diamond_pickaxe: ["Picareta de diamante", "Ferramentas"],
  diamond_sword: ["Espada de diamante", "Equipamentos"],
  diamond_hoe: ["Enxada de diamante", "Ferramentas"],
  diamond_shovel: ["Pá de diamante", "Ferramentas"],
  crafting_table: ["Bancada de trabalho", "Blocos"],
  white_bed: ["Cama branca", "Blocos"],
  furnace: ["Fornalha", "Blocos"],
  raw_gold: ["Ouro bruto", "Recursos"],
  golden_chestplate: ["Peitoral de ouro", "Armaduras"],
  leather: ["Couro", "Recursos"],
  rotten_flesh: ["Carne podre", "Alimentos"],
  cooked_beef: ["Bife", "Alimentos"],
  cooked_chicken: ["Frango assado", "Alimentos"],
  cobblestone_wall: ["Muro de pedregulho", "Blocos"],
  cobbled_deepslate: ["Ardósia pedregosa", "Blocos"],
  cobbled_deepslate_wall: ["Muro de ardósia pedregosa", "Blocos"],
  gravel: ["Cascalho", "Blocos"],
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
  official: OfficialItem[] = [],
): Omit<Observation, "slot" | "thumbnail" | "quantity"> {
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
      confidence: "unknown",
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
  // Spatial cues above the stack count, independent of the slot or inventory.
  let upperLeft = 0,
    upperRight = 0,
    lowerRight = 0,
    metal = 0,
    head = 0,
    blade = 0,
    guard = 0,
    highlights = 0,
    warmTop = 0;
  // A flower has a narrow green stem below the petals. This region can
  // contain white quantity digits, so only count green pixels.
  let stemRows = 0;
  for (let y = 0.58; y < 0.89; y += 0.05) {
    let greens = 0;
    for (let x = 0.34; x < 0.67; x += 0.04) {
      const k = pixel(x, y);
      if (data[k + 1] > data[k] + 14 && data[k + 1] > data[k + 2] + 10)
        greens++;
    }
    if (greens > 0 && greens <= 5) stemRows++;
  }
  let flecks = 0,
    petals = 0;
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
      if (spread < 20 && r > 75 && r < 170) flecks++;
      if (y > 0.22 && x > 0.28 && x < 0.72 && (r > g + 55 || b > r + 45))
        petals++;
      if (x < 0.42 && y < 0.26) upperLeft++;
      if (x > 0.58 && y < 0.26) upperRight++;
      if (x > 0.66 && y > 0.34) lowerRight++;
      if (x > 0.5 && x < 0.75 && y < 0.29 && r > g + 24) warmTop++;
      if (r > 210 && g > 210 && b > 135) highlights++;
      if (b > r + 28 && g > r + 30) {
        metal++;
        if (x < 0.57 && y < 0.32) head++;
        if (x > 0.7 && y > 0.37) blade++;
        if (x < 0.38) guard++;
      }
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
  const flower =
    fg < total * 0.42 &&
    petals >= 8 &&
    stemRows >= 4 &&
    (red > fg * 0.28 || blue > fg * 0.28);
  const flowerId = red > blue ? "poppy" : "cornflower";
  if (
    occupied &&
    nearest &&
    nearest.d < 1.28 &&
    (!matches[1] || matches[1].d - nearest.d > 0.24)
  ) {
    const label = labels.find((l) => l.key === nearest.key);
    // Stored signatures cover the upper half only. A stem may distinguish
    // two otherwise identical signatures.
    const flowerReference =
      label?.key === "minecraft:poppy" || label?.key === "minecraft:cornflower";
    if (
      label &&
      (flower ? label.key === "minecraft:" + flowerId : !flowerReference)
    )
      return {
        signature,
        occupied,
        label,
        confidence: nearest.d < 0.7 ? "certain" : "uncertain",
        reason: "Referência local",
      };
  }
  const hasOfficialIcons =
    occupied && official.some((item) => item.icon !== undefined);
  if (hasOfficialIcons) {
    const slotIcon = extractSlotIcon(data, n);
    const { best, margin, alternatives } = matchOfficialCatalog(
      slotIcon,
      official,
    );
    if (best && best.distance <= UNCERTAIN_MAX_D) {
      const resolveLabel = (entry: OfficialItem): Label =>
        labels.find((l) => l.key === entry.key) ?? {
          key: entry.key,
          name: entry.name,
          category: entry.category,
        };
      const bestLabel = resolveLabel(best.item);
      const refConflict = matches.some(
        (m) => m.d < 1.28 && m.key !== bestLabel.key,
      );
      const flowerMismatch =
        flower &&
        !/(poppy|cornflower|dandelion|tulip|orchid|allium|daisy|bluet|lily|rose|flower)/.test(
          bestLabel.key,
        );
      const altLabels = alternatives.map(resolveLabel);
      if (flowerMismatch) {
        const flowerLabel =
          labels.find((l) => l.key === "minecraft:" + flowerId) ??
          official.find((o) => o.key === "minecraft:" + flowerId);
        if (
          flowerLabel &&
          flowerLabel.key !== bestLabel.key &&
          !altLabels.some((a) => a.key === flowerLabel.key)
        ) {
          altLabels.unshift({
            key: flowerLabel.key,
            name: flowerLabel.name,
            category: flowerLabel.category,
          });
        }
      }
      const certain =
        best.distance <= CERTAIN_MAX_D &&
        margin >= CERTAIN_MIN_MARGIN &&
        best.alphaDiff <= CERTAIN_MAX_ALPHA &&
        !refConflict &&
        !flowerMismatch;
      return {
        signature,
        occupied,
        label: bestLabel,
        confidence: certain ? "certain" : "uncertain",
        alternatives: altLabels,
        reason: "Catálogo oficial",
      };
    }
  }
  const r = rsum / fg,
    g = gsum / fg,
    b = bsum / fg,
    contrast = Math.sqrt(Math.max(0, sq / fg - r * r));
  const solid = fg > total * 0.74;
  let id = "";
  if (occupied) {
    if (flower) id = flowerId;
    else if (
      metal > 20 &&
      cyan > 8 &&
      fg < total * 0.56 &&
      contrast > 32 &&
      dark > 7
    ) {
      if (guard > 7 && upperRight > 9) id = "diamond_sword";
      else if (head > 6) id = blade > 7 ? "diamond_pickaxe" : "diamond_hoe";
      else if (blade > 6 && upperLeft < 4) id = "diamond_shovel";
    } else if (cyan > fg * 0.21) id = "diamond";
    else if (leaves > 28 && brown > 25) id = "grass_block";
    else if (green > fg * 0.27) id = "emerald";
    else if (gold > fg * 0.2 && green > 5) id = "carrot";
    else if (gold > fg * 0.25) {
      if (
        solid &&
        contrast > 55 &&
        warmTop < 7 &&
        upperLeft > 15 &&
        upperRight > 15
      )
        id = "golden_chestplate";
      else if (solid && highlights > 15 && warmTop > 8) id = "raw_gold";
      else id = "gold_ingot";
    } else if (
      solid &&
      brown > fg * 0.5 &&
      dark > 25 &&
      warmTop > 12 &&
      contrast > 35
    )
      id = "crafting_table";
    else if (brown > fg * 0.56 && contrast > 25 && fg > total * 0.4 && !solid) {
      if (upperLeft < 5 && body > top && warmTop > 8 && r > 112)
        id = "rotten_flesh";
      else if (upperLeft < 5 && body > top && warmTop < 7 && r < 125)
        id = "cooked_beef";
      else if (upperLeft > 9 && warmTop > 9 && r > 155 && g > 100 && b > 72)
        id = "cooked_chicken";
      else if (
        upperLeft > 9 &&
        upperRight > 8 &&
        top > body * 1.35 &&
        g < 100 &&
        contrast > 35
      )
        id = "leather";
    } else if (red > fg * 0.32)
      id = green > 1 || r > 170 ? "apple" : "redstone";
    else if (blue > fg * 0.3) id = "lapis_lazuli";
    else if (purple > fg * 0.2 && r < 66) id = "obsidian";
    else if (
      gray > fg * 0.86 &&
      fg > total * 0.5 &&
      upperLeft < 4 &&
      upperRight > 13 &&
      lowerRight > 12
    )
      id = r < 68 ? "cobbled_deepslate_wall" : "cobblestone_wall";
    else if (dark > fg * 0.55 && gray > fg * 0.75) {
      if (fg < total * 0.56 && upperRight < 6) id = "coal";
      else if (fg > total * 0.65 && contrast > 14 && b > r + 1.5)
        id = "cobbled_deepslate";
    } else if (light > fg * 0.48 && brown > 7 && upperLeft < 4 && contrast > 35)
      id = "white_bed";
    else if (light > fg * 0.29 && gray > fg * 0.55) id = "iron_ingot";
    else if (gray > fg * 0.9 && fg > total * 0.5 && r > 65 && r < 135) {
      if (contrast > 30 && dark < fg * 0.3) id = "cobblestone";
      else if (contrast > 26 && dark > fg * 0.3 && b >= r && light < 2)
        id = "furnace";
      else if (r > b + 2 && top < body * 0.75 && contrast > 20) id = "gravel";
      else if (solid && contrast <= 25) id = "stone";
    } else if (solid && gray > fg * 0.75 && r > 65 && r < 157)
      id = contrast > 25 ? "cobblestone" : "stone";
    else if (solid && r > g * 1.4 && b > g * 0.72) id = "netherrack";
    else if (solid && r > 167 && g > 153 && b > 95 && b < g * 0.86) id = "sand";
    else if (solid && brown > fg * 0.53)
      id =
        flecks > fg * 0.06 && r < 125
          ? "dirt"
          : r > 123
            ? "oak_planks"
            : contrast > 29
              ? "oak_log"
              : "dirt";
    else if (fg < total * 0.28 && brown > fg * 0.55) id = "stick";
  }
  const label = labels.find((l) => l.key === "minecraft:" + id) ?? null;
  const alternatives =
    [
      ["poppy", "redstone", "apple"],
      ["cornflower", "lapis_lazuli"],
      ["dirt", "oak_log", "oak_planks"],
    ].find((group) => group.includes(id)) ?? [];
  const conflict = matches.some(
    (match) => match.d < 1.28 && match.key !== label?.key,
  );
  const strongFlower = flower && stemRows >= 6 && petals >= 16 && !conflict;
  return {
    signature,
    occupied,
    label,
    confidence: !label ? "unknown" : strongFlower ? "certain" : "uncertain",
    alternatives: alternatives
      .filter((key) => key !== id)
      .flatMap((key) => {
        const option = labels.find((l) => l.key === "minecraft:" + key);
        return option ? [option] : [];
      }),
    reason: label
      ? "Sugestão visual"
      : occupied
        ? "Sem identificação"
        : "Possível vazio",
  };
}
