import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, inflateSync } from "node:zlib";
import {
  officialCatalog,
  type CatalogEntry,
  type CatalogResponse,
  type Item,
  type OfficialCatalog,
} from "../core/schema.ts";
import { extractSpriteIcon } from "../vision/icon-match.ts";

export const BEDROCK_SAMPLES_VERSION = "v1.26.70.3";
export const BEDROCK_SAMPLES_URL =
  "https://codeload.github.com/Mojang/bedrock-samples/tar.gz/refs/tags/v1.26.70.3";
// Set to the verified SHA-256 of the v1.26.70.3 archive tarball.
export const BEDROCK_SAMPLES_SHA256 =
  "e3d60ae6bc1730d70f59a4c943b443d97d31b077662ddc5bba2642a46b90596f";

export type DecodedImage = {
  width: number;
  height: number;
  data: Uint8ClampedArray;
};

type VanillaItem = {
  name: string;
  serialization_id?: string;
  command_name?: string;
};

type VanillaBlock = {
  name: string;
  serialization_id?: string;
};

type TextureRef = string | { path?: string; overlay_color?: string; tint_color?: string };

const SLOT_SIZE = 72;
const DEFAULT_DATA_DIR = resolve(
  fileURLToPath(new URL("../../", import.meta.url)),
  process.env.COMPANION_DATA || "data",
);
export const DEFAULT_CATALOG_PATH = resolve(
  DEFAULT_DATA_DIR,
  "catalog",
  "bedrock-catalog.json",
);

const KNOWN_META: Record<string, [string, Item["category"]]> = {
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

const ITEM_TEXTURE_ALIASES: Record<string, string> = {
  redstone: "redstone_dust",
  lapis_lazuli: "dye_powder_blue",
  cooked_beef: "beef_cooked",
  beef: "beef_raw",
  cooked_porkchop: "porkchop_cooked",
  porkchop: "porkchop_raw",
  cooked_chicken: "chicken_cooked",
  chicken: "chicken_raw",
  cooked_mutton: "mutton_cooked",
  mutton: "mutton_raw",
  cooked_rabbit: "rabbit_cooked",
  rabbit: "rabbit_raw",
  cooked_cod: "fish_cooked",
  cod: "fish_raw",
  cooked_salmon: "salmon_cooked",
  salmon: "salmon_raw",
  sugar_cane: "reeds",
  slime_ball: "slimeball",
  clock: "clock_item",
  compass: "compass_item",
  golden_apple: "apple_golden",
  enchanted_golden_apple: "apple_golden",
  golden_carrot: "carrot_golden",
  glistering_melon_slice: "melon_speckled",
  melon_slice: "melon",
  baked_potato: "potato_baked",
  poisonous_potato: "potato_poisonous",
  spider_eye: "spider_eye",
  fermented_spider_eye: "spider_eye_fermented",
  ender_pearl: "ender_pearl",
  ender_eye: "ender_eye",
  experience_bottle: "experience_bottle",
  milk_bucket: "bucket_milk",
  water_bucket: "bucket_water",
  lava_bucket: "bucket_lava",
  powder_snow_bucket: "bucket_powder_snow",
  cod_bucket: "bucket_cod",
  salmon_bucket: "bucket_salmon",
  pufferfish_bucket: "bucket_pufferfish",
  tropical_fish_bucket: "bucket_tropical",
  axolotl_bucket: "bucket_axolotl",
  tadpole_bucket: "bucket_tadpole",
  wooden_sword: "wood_sword",
  wooden_pickaxe: "wood_pickaxe",
  wooden_axe: "wood_axe",
  wooden_shovel: "wood_shovel",
  wooden_hoe: "wood_hoe",
  golden_sword: "gold_sword",
  golden_pickaxe: "gold_pickaxe",
  golden_axe: "gold_axe",
  golden_shovel: "gold_shovel",
  golden_hoe: "gold_hoe",
  golden_helmet: "gold_helmet",
  golden_chestplate: "gold_chestplate",
  golden_leggings: "gold_leggings",
  golden_boots: "gold_boots",
  golden_horse_armor: "gold_horse_armor",
  iron_horse_armor: "iron_horse_armor",
  diamond_horse_armor: "diamond_horse_armor",
  leather_horse_armor: "leather_horse_armor",
  wheat_seeds: "seeds_wheat",
  pumpkin_seeds: "seeds_pumpkin",
  melon_seeds: "seeds_melon",
  beetroot_seeds: "seeds_beetroot",
  oak_door: "door_wood",
  spruce_door: "door_spruce",
  birch_door: "door_birch",
  jungle_door: "door_jungle",
  acacia_door: "door_acacia",
  dark_oak_door: "door_dark_oak",
  iron_door: "door_iron",
  oak_sign: "sign",
  oak_boat: "boat_oak",
  spruce_boat: "boat_spruce",
  birch_boat: "boat_birch",
  jungle_boat: "boat_jungle",
  acacia_boat: "boat_acacia",
  dark_oak_boat: "boat_dark_oak",
  minecart: "minecart_normal",
  chest_minecart: "minecart_chest",
  hopper_minecart: "minecart_hopper",
  tnt_minecart: "minecart_tnt",
  command_block_minecart: "minecart_command_block",
  glass_bottle: "potion_bottle_empty",
  glowstone_dust: "glowstone_dust",
  blaze_powder: "blaze_powder",
  magma_cream: "magma_cream",
  clay_ball: "clay_ball",
  quartz: "quartz",
  popped_chorus_fruit: "chorus_fruit_popped",
  writable_book: "book_writable",
  written_book: "book_written",
  enchanted_book: "book_enchanted",
  book: "book_normal",
  nether_wart: "nether_wart",
  cookie: "cookie",
  cake: "cake",
  lead: "lead",
  name_tag: "name_tag",
  fire_charge: "fireball",
  prismarine_shard: "prismarine_shard",
  prismarine_crystals: "prismarine_crystals",
  rabbit_foot: "rabbit_foot",
  rabbit_hide: "rabbit_hide",
  turtle_helmet: "turtle_helmet",
  scute: "turtle_shell_piece",
  totem_of_undying: "totem",
  firework_rocket: "fireworks",
  firework_star: "fireworks_charge",
  map: "map_filled",
  empty_map: "map_empty",
  snowball: "snowball",
  flint_and_steel: "flint_and_steel",
  fishing_rod: "fishing_rod_uncast",
  bow: "bow_standby",
  crossbow: "crossbow_standby",
  carrot_on_a_stick: "carrot_on_a_stick",
  warped_fungus_on_a_stick: "warped_fungus_on_a_stick",
  raw_iron: "raw_iron",
  raw_gold: "raw_gold",
  raw_copper: "raw_copper",
  red_dye: "dye_powder_red",
  blue_dye: "dye_powder_blue_new",
  green_dye: "dye_powder_green",
  yellow_dye: "dye_powder_yellow",
  black_dye: "dye_powder_black_new",
  white_dye: "dye_powder_white_new",
  brown_dye: "dye_powder_brown_new",
  purple_dye: "dye_powder_purple",
  cyan_dye: "dye_powder_cyan",
  light_gray_dye: "dye_powder_silver",
  gray_dye: "dye_powder_gray",
  pink_dye: "dye_powder_pink",
  lime_dye: "dye_powder_lime",
  light_blue_dye: "dye_powder_light_blue",
  magenta_dye: "dye_powder_magenta",
  orange_dye: "dye_powder_orange",
  bone_meal: "dye_powder_white",
  ink_sac: "dye_powder_black",
  cocoa_beans: "dye_powder_brown",
};

const LANG_ALIASES: Record<string, string[]> = {
  oak_planks: ["tile.planks.oak.name"],
  spruce_planks: ["tile.planks.spruce.name"],
  birch_planks: ["tile.planks.birch.name"],
  jungle_planks: ["tile.planks.jungle.name"],
  acacia_planks: ["tile.planks.acacia.name"],
  dark_oak_planks: ["tile.planks.big_oak.name"],
  cooked_beef: ["item.beefCooked.name", "item.cooked_beef.name"],
  cooked_chicken: ["item.chickenCooked.name", "item.cooked_chicken.name"],
  cooked_porkchop: ["item.porkchopCooked.name", "item.cooked_porkchop.name"],
  redstone: ["item.redstone.name"],
  lapis_lazuli: ["item.dye.blue.name"],
  grass_block: ["tile.grass.name"],
  oak_log: ["tile.log.oak.name"],
  spruce_log: ["tile.log.spruce.name"],
  birch_log: ["tile.log.birch.name"],
  jungle_log: ["tile.log.jungle.name"],
  acacia_log: ["tile.log.acacia.name"],
  dark_oak_log: ["tile.log.big_oak.name"],
  poppy: ["tile.red_flower.poppy.name"],
  cornflower: ["tile.red_flower.cornflower.name"],
  white_bed: ["item.bed.white.name", "tile.bed.white.name"],
  cobbled_deepslate: ["tile.cobbled_deepslate.name"],
  cobblestone_wall: ["tile.cobblestone_wall.normal.name"],
};

const FLAT_BLOCK_PATTERN =
  /(_sapling|_rail|_pane|_bars|_chain|_door|_trapdoor|_flower|torch|ladder|lever|web|tulip|orchid|allium|daisy|poppy|cornflower|dandelion|rose|fern|vine|lily|seagrass|kelp|sprout|mushroom|fungus|roots|cane|reeds|flower_pot|campfire|lantern|sign|banner|carpet|button|pressure_plate|crop|wheat|carrot|potato|beetroot|amethyst_bud|amethyst_cluster|pointed_dripstone|spore_blossom|hanging_roots|glow_lichen|sculk_vein|dead_bush|tall_grass|grass$)/;

const NON_CUBE_BLOCK_PATTERN =
  /(_slab$|_double_slab$|_stairs$|_fence$|_fence_gate$|^fence_gate$|_wall$|_button$|_pressure_plate$|_carpet$|_hanging_sign$|_sign$|_shelf$|^infested_|_anvil$|^anvil$|_head$|_skull$|_chest$|^chest$|^trapped_chest$|^ender_chest$|_shulker_box$|_banner$|_bed$|_door$|_trapdoor$|_repeater$|_comparator$|_daylight_detector$|_hopper$|_cauldron$|_brewing_stand$|_enchanting_table$|_lectern$|_stonecutter$|_grindstone$|_composter$|_bell$|_pot$|_candle$|_coral$|_coral_fan$|_cluster$|_bud$|_dripstone$|_dripleaf$|_lightning_rod$|_end_rod$|_conduit$|_egg$|_cake$|_lantern$|_campfire$|^scaffolding$|^snow_layer$|^tripwire_hook$|^bamboo$|^cactus$|^farmland$|^grass_path$|^dirt_path$|^soul_campfire$)/;

const KEEP_ARCHIVE_FILES = new Set([
  "metadata/vanilladata_modules/mojang-items.json",
  "metadata/vanilladata_modules/mojang-blocks.json",
  "resource_pack/blocks.json",
  "resource_pack/texts/pt_BR.lang",
  "resource_pack/texts/en_US.lang",
  "resource_pack/textures/item_texture.json",
  "resource_pack/textures/terrain_texture.json",
]);

function wantsArchivePath(path: string) {
  if (KEEP_ARCHIVE_FILES.has(path)) return true;
  if (
    (path.startsWith("resource_pack/textures/items/") ||
      path.startsWith("resource_pack/textures/blocks/")) &&
    (path.endsWith(".png") || path.endsWith(".tga"))
  ) {
    return true;
  }
  return false;
}

// Strips // and /* */ comments while preserving quoted JSON strings.
export function stripJsonComments(text: string): string {
  const input = text.replace(/^\uFEFF/, "");
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === "/" && next === "/") {
      while (i < input.length && input[i] !== "\n") i++;
      if (i < input.length) out += "\n";
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < input.length && !(input[i] === "*" && input[i + 1] === "/")) {
        if (input[i] === "\n") out += "\n";
        i++;
      }
      i++;
      continue;
    }
    out += ch;
  }
  // Remove trailing commas tolerated by Bedrock JSONC files.
  return out.replace(/,(\s*[}\]])/g, "$1");
}

export function parseLang(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const rawLine of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1);
    const commentIdx = v.indexOf("\t#");
    if (commentIdx >= 0) v = v.slice(0, commentIdx);
    const inlineComment = v.indexOf(" #");
    if (inlineComment >= 0) v = v.slice(0, inlineComment);
    v = v.trim();
    if (k && v) map.set(k, v);
  }
  return map;
}

function readCString(buf: Buffer, start: number, len: number) {
  let end = start;
  const max = Math.min(buf.length, start + len);
  while (end < max && buf[end] !== 0) end++;
  return buf.subarray(start, end).toString("utf8");
}

function parseOctal(buf: Buffer, start: number, len: number) {
  const str = readCString(buf, start, len).trim();
  if (!str) return 0;
  return parseInt(str, 8) || 0;
}

function stripTopPrefix(entryName: string) {
  const normalized = entryName.replace(/\\/g, "/").replace(/^\.\//, "");
  const slash = normalized.indexOf("/");
  if (slash < 0) return normalized;
  return normalized.slice(slash + 1);
}

// Parses a .tar.gz buffer keeping only metadata JSONs, langs, and item/block textures.
export function parseTar(tarGzBuffer: Buffer): Map<string, Buffer> {
  const tar = gunzipSync(tarGzBuffer);
  const files = new Map<string, Buffer>();
  let offset = 0;
  let longName: string | null = null;
  let paxPath: string | null = null;

  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    offset += 512;
    let empty = true;
    for (let i = 0; i < 512; i++) {
      if (header[i] !== 0) {
        empty = false;
        break;
      }
    }
    if (empty) break;

    const rawName = readCString(header, 0, 100);
    const size = parseOctal(header, 124, 12);
    const typeFlag = String.fromCharCode(header[156] || 48);
    const prefix = readCString(header, 345, 155);
    const dataEnd = offset + size;
    const nextOffset = offset + Math.ceil(size / 512) * 512;
    if (dataEnd > tar.length) break;

    if (typeFlag === "L") {
      longName = tar
        .subarray(offset, dataEnd)
        .toString("utf8")
        .replace(/\0+$/, "");
      offset = nextOffset;
      continue;
    }
    if (typeFlag === "x") {
      const paxText = tar.subarray(offset, dataEnd).toString("utf8");
      const m = paxText.match(/ path=([^\n]+)\n/);
      if (m) paxPath = m[1];
      offset = nextOffset;
      continue;
    }

    const fullName =
      paxPath ?? longName ?? (prefix ? prefix + "/" + rawName : rawName);
    paxPath = null;
    longName = null;

    if (typeFlag === "0" || typeFlag === "\0") {
      const rel = stripTopPrefix(fullName);
      if (wantsArchivePath(rel)) {
        files.set(rel, Buffer.from(tar.subarray(offset, dataEnd)));
      }
    }
    offset = nextOffset;
  }
  return files;
}

function readLocalSource(dir: string): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  function walk(current: string) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const rel = relative(dir, full).replace(/\\/g, "/");
        if (wantsArchivePath(rel)) {
          files.set(rel, readFileSync(full));
        }
      }
    }
  }
  walk(dir);
  return files;
}

function paeth(a: number, b: number, c: number) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function cropTopSquare(img: DecodedImage): DecodedImage {
  if (img.height <= img.width || img.height % img.width !== 0) return img;
  const side = img.width;
  return {
    width: side,
    height: side,
    data: img.data.slice(0, side * side * 4),
  };
}

// Decodes standard non-interlaced PNG images (color types 0, 2, 3, 4, 6).
export function decodePng(buf: Buffer): DecodedImage | null {
  if (buf.length < 33) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== sig[i]) return null;
  }
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette: Buffer | null = null;
  let trns: Buffer | null = null;
  const idat: Buffer[] = [];
  let offset = 8;

  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) break;
    const chunk = buf.subarray(dataStart, dataEnd);
    if (type === "IHDR") {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8];
      colorType = chunk[9];
      interlace = chunk[12];
    } else if (type === "PLTE") {
      palette = chunk;
    } else if (type === "tRNS") {
      trns = chunk;
    } else if (type === "IDAT") {
      idat.push(chunk);
    } else if (type === "IEND") {
      break;
    }
    offset = dataEnd + 4;
  }
  if (!width || !height || interlace !== 0 || !idat.length) return null;
  if (width > 2048 || height > 4096) return null;

  const channelsMap: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelsMap[colorType];
  if (!channels) return null;
  if (![1, 2, 4, 8, 16].includes(bitDepth)) return null;

  const bitsPerPixel = channels * bitDepth;
  const bpp = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const rowBytes = Math.ceil((width * bitsPerPixel) / 8);

  let raw: Buffer;
  try {
    raw = inflateSync(Buffer.concat(idat));
  } catch {
    return null;
  }
  if (raw.length < (rowBytes + 1) * height) return null;

  const recon = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (rowBytes + 1)];
    const srcStart = y * (rowBytes + 1) + 1;
    const dstStart = y * rowBytes;
    const prevStart = (y - 1) * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const val = raw[srcStart + x];
      const left = x >= bpp ? recon[dstStart + x - bpp] : 0;
      const up = y > 0 ? recon[prevStart + x] : 0;
      const upLeft = y > 0 && x >= bpp ? recon[prevStart + x - bpp] : 0;
      let out = val;
      if (filter === 1) out = (val + left) & 255;
      else if (filter === 2) out = (val + up) & 255;
      else if (filter === 3) out = (val + ((left + up) >> 1)) & 255;
      else if (filter === 4) out = (val + paeth(left, up, upLeft)) & 255;
      else if (filter !== 0) return null;
      recon[dstStart + x] = out;
    }
  }

  const rgba = new Uint8ClampedArray(width * height * 4);
  const readSample = (rowStart: number, idx: number) => {
    if (bitDepth === 8) return recon[rowStart + idx];
    if (bitDepth === 16) return recon[rowStart + idx * 2];
    const perByte = 8 / bitDepth;
    const byte = recon[rowStart + Math.floor(idx / perByte)];
    const shift = 8 - bitDepth * ((idx % perByte) + 1);
    const mask = (1 << bitDepth) - 1;
    return (byte >> shift) & mask;
  };
  const scaleGray = (v: number) =>
    bitDepth >= 8 ? v : Math.round((v * 255) / ((1 << bitDepth) - 1));

  for (let y = 0; y < height; y++) {
    const rs = y * rowBytes;
    for (let x = 0; x < width; x++) {
      const out = (y * width + x) * 4;
      if (colorType === 6) {
        const i = x * 4;
        rgba[out] = readSample(rs, i);
        rgba[out + 1] = readSample(rs, i + 1);
        rgba[out + 2] = readSample(rs, i + 2);
        rgba[out + 3] = readSample(rs, i + 3);
      } else if (colorType === 2) {
        const i = x * 3;
        const r = readSample(rs, i);
        const g = readSample(rs, i + 1);
        const b = readSample(rs, i + 2);
        let a = 255;
        if (trns && trns.length >= 6) {
          const tr = bitDepth === 16 ? trns[0] : trns[1];
          const tg = bitDepth === 16 ? trns[2] : trns[3];
          const tb = bitDepth === 16 ? trns[4] : trns[5];
          if (r === tr && g === tg && b === tb) a = 0;
        }
        rgba[out] = r;
        rgba[out + 1] = g;
        rgba[out + 2] = b;
        rgba[out + 3] = a;
      } else if (colorType === 3) {
        if (!palette) return null;
        const idx = readSample(rs, x);
        if (idx * 3 + 2 >= palette.length) return null;
        rgba[out] = palette[idx * 3];
        rgba[out + 1] = palette[idx * 3 + 1];
        rgba[out + 2] = palette[idx * 3 + 2];
        rgba[out + 3] = trns && idx < trns.length ? trns[idx] : 255;
      } else if (colorType === 0) {
        const g = scaleGray(readSample(rs, x));
        let a = 255;
        if (trns && trns.length >= 2) {
          const tv = bitDepth === 16 ? trns[0] : trns[1];
          if (readSample(rs, x) === tv) a = 0;
        }
        rgba[out] = g;
        rgba[out + 1] = g;
        rgba[out + 2] = g;
        rgba[out + 3] = a;
      } else if (colorType === 4) {
        const i = x * 2;
        const g = scaleGray(readSample(rs, i));
        const a = scaleGray(readSample(rs, i + 1));
        rgba[out] = g;
        rgba[out + 1] = g;
        rgba[out + 2] = g;
        rgba[out + 3] = a;
      }
    }
  }
  return cropTopSquare({ width, height, data: rgba });
}

// Decodes uncompressed (type 2) and RLE (type 10) true-color 24/32-bit TGA images.
export function decodeTga(buf: Buffer): DecodedImage | null {
  if (buf.length < 18) return null;
  const idLength = buf[0];
  const colorMapType = buf[1];
  const imageType = buf[2];
  if (colorMapType !== 0 || (imageType !== 2 && imageType !== 10)) return null;
  const width = buf.readUInt16LE(12);
  const height = buf.readUInt16LE(14);
  const pixelDepth = buf[16];
  const descriptor = buf[17];
  if (
    !width ||
    !height ||
    width > 2048 ||
    height > 4096 ||
    (pixelDepth !== 24 && pixelDepth !== 32)
  )
    return null;

  const bytesPerPixel = pixelDepth / 8;
  const topOrigin = (descriptor & 0x20) !== 0;
  const totalPixels = width * height;
  const rgba = new Uint8ClampedArray(totalPixels * 4);
  let src = 18 + idLength;

  const writePixel = (idx: number, b: number, g: number, r: number, a: number) => {
    const x = idx % width;
    const yRaw = Math.floor(idx / width);
    const y = topOrigin ? yRaw : height - 1 - yRaw;
    const out = (y * width + x) * 4;
    rgba[out] = r;
    rgba[out + 1] = g;
    rgba[out + 2] = b;
    rgba[out + 3] = a;
  };

  if (imageType === 2) {
    if (src + totalPixels * bytesPerPixel > buf.length) return null;
    for (let i = 0; i < totalPixels; i++) {
      const b = buf[src];
      const g = buf[src + 1];
      const r = buf[src + 2];
      const a = bytesPerPixel === 4 ? buf[src + 3] : 255;
      src += bytesPerPixel;
      writePixel(i, b, g, r, a);
    }
  } else {
    let dst = 0;
    while (dst < totalPixels && src < buf.length) {
      const packet = buf[src++];
      const count = (packet & 0x7f) + 1;
      if (packet & 0x80) {
        if (src + bytesPerPixel > buf.length) return null;
        const b = buf[src];
        const g = buf[src + 1];
        const r = buf[src + 2];
        const a = bytesPerPixel === 4 ? buf[src + 3] : 255;
        src += bytesPerPixel;
        for (let k = 0; k < count && dst < totalPixels; k++) {
          writePixel(dst++, b, g, r, a);
        }
      } else {
        if (src + count * bytesPerPixel > buf.length) return null;
        for (let k = 0; k < count && dst < totalPixels; k++) {
          const b = buf[src];
          const g = buf[src + 1];
          const r = buf[src + 2];
          const a = bytesPerPixel === 4 ? buf[src + 3] : 255;
          src += bytesPerPixel;
          writePixel(dst++, b, g, r, a);
        }
      }
    }
    if (dst < totalPixels) return null;
  }
  return cropTopSquare({ width, height, data: rgba });
}

function parseHexTint(hex?: string): [number, number, number] | null {
  if (!hex) return null;
  const clean = hex.replace(/^#/, "");
  if (!/^[a-f0-9]{6}$/i.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ];
}

function isGrayscaleImage(img: DecodedImage) {
  let opaque = 0;
  let colored = 0;
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < 20) continue;
    opaque++;
    const spread =
      Math.max(img.data[i], img.data[i + 1], img.data[i + 2]) -
      Math.min(img.data[i], img.data[i + 1], img.data[i + 2]);
    if (spread > 10) colored++;
  }
  return opaque > 0 && colored / opaque < 0.1;
}

function applyOverlayTint(
  img: DecodedImage,
  tint: [number, number, number],
): DecodedImage {
  const out = new Uint8ClampedArray(img.data.length);
  for (let i = 0; i < img.data.length; i += 4) {
    const mask = img.data[i + 3] / 255;
    const r = img.data[i];
    const g = img.data[i + 1];
    const b = img.data[i + 2];
    out[i] = Math.round(r * (1 - mask) + r * tint[0] * mask);
    out[i + 1] = Math.round(g * (1 - mask) + g * tint[1] * mask);
    out[i + 2] = Math.round(b * (1 - mask) + b * tint[2] * mask);
    out[i + 3] = 255;
  }
  return { width: img.width, height: img.height, data: out };
}

function applyTint(img: DecodedImage, tint: [number, number, number]): DecodedImage {
  const out = new Uint8ClampedArray(img.data.length);
  for (let i = 0; i < img.data.length; i += 4) {
    out[i] = Math.round(img.data[i] * tint[0]);
    out[i + 1] = Math.round(img.data[i + 1] * tint[1]);
    out[i + 2] = Math.round(img.data[i + 2] * tint[2]);
    out[i + 3] = img.data[i + 3];
  }
  return { width: img.width, height: img.height, data: out };
}

function transparencyRatio(img: DecodedImage) {
  let transparent = 0;
  const total = img.width * img.height;
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] < 128) transparent++;
  }
  return total ? transparent / total : 0;
}

function sampleNearest(img: DecodedImage, u: number, v: number, shade: number) {
  const x = Math.max(0, Math.min(img.width - 1, Math.floor(u * img.width)));
  const y = Math.max(0, Math.min(img.height - 1, Math.floor(v * img.height)));
  const k = (y * img.width + x) * 4;
  return [
    Math.min(255, Math.round(img.data[k] * shade)),
    Math.min(255, Math.round(img.data[k + 1] * shade)),
    Math.min(255, Math.round(img.data[k + 2] * shade)),
    img.data[k + 3],
  ] as const;
}

// Centers a 2D sprite inside a 72x72 transparent slot buffer.
export function renderFlat2dIcon(img: DecodedImage): Uint8ClampedArray {
  const out = new Uint8ClampedArray(SLOT_SIZE * SLOT_SIZE * 4);
  const drawSize = 60;
  const offset = Math.floor((SLOT_SIZE - drawSize) / 2);
  for (let y = 0; y < drawSize; y++) {
    const v = (y + 0.5) / drawSize;
    for (let x = 0; x < drawSize; x++) {
      const u = (x + 0.5) / drawSize;
      const [r, g, b, a] = sampleNearest(img, u, v, 1);
      if (a <= 5) continue;
      const idx = ((y + offset) * SLOT_SIZE + (x + offset)) * 4;
      out[idx] = r;
      out[idx + 1] = g;
      out[idx + 2] = b;
      out[idx + 3] = a;
    }
  }
  return out;
}

// Projects a solid block as an isometric inventory cube matching Bedrock GUI geometry and shading.
export function renderIsometricBlockIcon(
  topImg: DecodedImage,
  leftImg: DecodedImage,
  rightImg: DecodedImage,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(SLOT_SIZE * SLOT_SIZE * 4);
  const cx = 36;
  const cy = 36;
  const rx = 28;
  const ry = 15.5;
  const h = 31;

  for (let py = 0; py < SLOT_SIZE; py++) {
    for (let px = 0; px < SLOT_SIZE; px++) {
      const x = px + 0.5;
      const y = py + 0.5;
      const dx = (x - cx) / rx;
      const dyTop = (y - (cy - ry)) / ry;
      let sample: readonly [number, number, number, number] | null = null;

      if (Math.abs(dx) + Math.abs(dyTop) <= 1) {
        const u = 0.5 * (dx + dyTop + 1);
        const v = 0.5 * (dyTop - dx + 1);
        if (u >= 0 && u < 1 && v >= 0 && v < 1) {
          sample = sampleNearest(topImg, u, v, 1.0);
        }
      } else if (x >= cx - rx && x < cx) {
        const u = (x - (cx - rx)) / rx;
        const yTop = cy - ry + u * ry;
        const v = (y - yTop) / h;
        if (u >= 0 && u < 1 && v >= 0 && v < 1) {
          sample = sampleNearest(leftImg, u, v, 0.74);
        }
      } else if (x >= cx && x <= cx + rx) {
        const u = (x - cx) / rx;
        const yTop = cy - u * ry;
        const v = (y - yTop) / h;
        if (u >= 0 && u < 1 && v >= 0 && v < 1) {
          sample = sampleNearest(rightImg, u, v, 0.5);
        }
      }
      if (!sample || sample[3] <= 5) continue;
      const idx = (py * SLOT_SIZE + px) * 4;
      out[idx] = sample[0];
      out[idx + 1] = sample[1];
      out[idx + 2] = sample[2];
      out[idx + 3] = sample[3];
    }
  }
  return out;
}

function titleCase(short: string) {
  return short
    .split("_")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

function inferCategory(
  short: string,
  isBlock: boolean,
): Item["category"] {
  const known = KNOWN_META[short];
  if (known) return known[1];
  if (
    /(_pickaxe|_axe|_shovel|_hoe|shears|flint_and_steel|fishing_rod|brush|spyglass|clock|compass)$/.test(
      short,
    )
  )
    return "Ferramentas";
  if (
    /(_helmet|_chestplate|_leggings|_boots|elytra|turtle_helmet|shield|_horse_armor)$/.test(
      short,
    )
  )
    return "Armaduras";
  if (/(_sword|^bow$|^crossbow$|^trident$|^mace$|^arrow$|^totem_of_undying$)/.test(short))
    return "Equipamentos";
  if (
    /(apple|bread|beef|porkchop|chicken|mutton|rabbit|cod|salmon|potato|carrot|beetroot|melon_slice|berries|stew|soup|pie|cake|cookie|dried_kelp|rotten_flesh|spider_eye|honey_bottle|chorus_fruit|pufferfish|tropical_fish|glow_berries|sweet_berries)/.test(
      short,
    ) &&
    !isBlock
  )
    return "Alimentos";
  if (isBlock) return "Blocos";
  if (
    /(ingot|nugget|gem|dust|coal|charcoal|stick|leather|string|feather|bone|flint|clay_ball|brick|quartz|prismarine|amethyst|echo_shard|breeze_rod|blaze_rod|ender_pearl|ghast_tear|slime_ball|gunpowder|paper|book|_dye$|diamond|emerald|netherite|lapis|redstone|raw_|copper|iron|gold|ink_sac|cocoa_beans|diamond|scute|nautilus_shell|heart_of_the_sea|nether_star|shulker_shell|phantom_membrane)/.test(
      short,
    )
  )
    return "Recursos";
  return "Outros";
}

function isUnstackable(short: string) {
  return /(_pickaxe|_axe|_shovel|_hoe|_sword|_helmet|_chestplate|_leggings|_boots|_bed$|_boat$|_chest_boat$|_bucket$|_minecart$|_stew$|_soup$|^bow$|^crossbow$|^trident$|^mace$|^shield$|^elytra$|^shears$|^flint_and_steel$|^fishing_rod$|^brush$|^spyglass$|^saddle$|^totem_of_undying$|^music_disc_|^potion$|^splash_potion$|^lingering_potion$|_horse_armor$|^carrot_on_a_stick$|^warped_fungus_on_a_stick$|^writable_book$|^enchanted_book$)/.test(
    short,
  );
}

function resolveName(
  short: string,
  itemSer: string | undefined,
  blockSer: string | undefined,
  ptBr: Map<string, string>,
  enUs: Map<string, string>,
) {
  const candidates: string[] = [];
  if (blockSer) {
    candidates.push(blockSer.endsWith(".name") ? blockSer : blockSer + ".name");
  }
  if (itemSer) {
    candidates.push(itemSer.endsWith(".name") ? itemSer : itemSer + ".name");
  }
  if (LANG_ALIASES[short]) candidates.push(...LANG_ALIASES[short]);
  candidates.push(
    "item." + short + ".name",
    "tile." + short + ".name",
    "tile." + short + ".default.name",
  );
  for (const key of candidates) {
    const pt = ptBr.get(key);
    if (pt) return { name: pt.slice(0, 100), fromPtBr: true };
  }
  const known = KNOWN_META[short];
  if (known) return { name: known[0], fromPtBr: true };
  for (const key of candidates) {
    const en = enUs.get(key);
    if (en) return { name: en.slice(0, 100), fromPtBr: false };
  }
  return { name: titleCase(short).slice(0, 100), fromPtBr: false };
}

function parseJsonc(buf: Buffer) {
  return JSON.parse(stripJsonComments(buf.toString("utf8")));
}

function pickTextureRef(
  entry: unknown,
): { path: string; overlayColor: string | null; tintColor: string | null } | null {
  if (!entry) return null;
  let value: TextureRef | undefined;
  if (typeof entry === "string") value = entry;
  else if (Array.isArray(entry)) value = entry[0] as TextureRef | undefined;
  else if (typeof entry === "object") {
    const obj = entry as {
      textures?: unknown;
      path?: string;
      overlay_color?: string;
      tint_color?: string;
    };
    if ("textures" in obj) return pickTextureRef(obj.textures);
    value = obj;
  }
  if (!value) return null;
  if (typeof value === "string")
    return { path: value, overlayColor: null, tintColor: null };
  if (value.path) {
    return {
      path: value.path,
      overlayColor: value.overlay_color ?? null,
      tintColor: value.tint_color ?? null,
    };
  }
  return null;
}

const TOOL_MAT_INDEX: Record<string, number> = {
  wooden: 0,
  stone: 1,
  iron: 2,
  golden: 3,
  diamond: 4,
  netherite: 5,
  copper: 6,
};

const BED_COLOR_INDEX: Record<string, number> = {
  white: 0,
  orange: 1,
  magenta: 2,
  light_blue: 3,
  yellow: 4,
  lime: 5,
  pink: 6,
  gray: 7,
  light_gray: 8,
  cyan: 9,
  purple: 10,
  blue: 11,
  brown: 12,
  green: 13,
  red: 14,
  black: 15,
};

export function importBedrockCatalog(
  files: Map<string, Buffer>,
  meta: { version: string; sha256: string; importedAt?: string },
): {
  catalog: OfficialCatalog;
  stats: {
    total: number;
    ptBrNames: number;
    icons2d: number;
    icons3d: number;
    noIcon: number;
  };
} {
  const itemsBuf = files.get("metadata/vanilladata_modules/mojang-items.json");
  if (!itemsBuf) throw Error("mojang-items.json ausente no pacote Bedrock.");
  const itemsJson = parseJsonc(itemsBuf) as { data_items?: VanillaItem[] };
  const vanillaItems = itemsJson.data_items ?? [];

  const blocksBuf = files.get("metadata/vanilladata_modules/mojang-blocks.json");
  const vanillaBlocks = blocksBuf
    ? ((parseJsonc(blocksBuf) as { data_items?: VanillaBlock[] }).data_items ?? [])
    : [];
  const blockSerMap = new Map<string, string>();
  for (const b of vanillaBlocks) {
    if (b.name && b.serialization_id) blockSerMap.set(b.name, b.serialization_id);
  }

  const rpBlocksBuf = files.get("resource_pack/blocks.json");
  const rpBlocks = (rpBlocksBuf ? parseJsonc(rpBlocksBuf) : {}) as Record<
    string,
    { textures?: unknown; carried_textures?: unknown }
  >;

  const ptBr = files.has("resource_pack/texts/pt_BR.lang")
    ? parseLang(files.get("resource_pack/texts/pt_BR.lang")!.toString("utf8"))
    : new Map<string, string>();
  const enUs = files.has("resource_pack/texts/en_US.lang")
    ? parseLang(files.get("resource_pack/texts/en_US.lang")!.toString("utf8"))
    : new Map<string, string>();

  const itemTexJson = files.has("resource_pack/textures/item_texture.json")
    ? (parseJsonc(files.get("resource_pack/textures/item_texture.json")!) as {
        texture_data?: Record<string, { textures?: unknown }>;
      })
    : {};
  const terrainTexJson = files.has("resource_pack/textures/terrain_texture.json")
    ? (parseJsonc(files.get("resource_pack/textures/terrain_texture.json")!) as {
        texture_data?: Record<string, { textures?: unknown }>;
      })
    : {};

  const itemTexData = itemTexJson.texture_data ?? {};
  const terrainTexData = terrainTexJson.texture_data ?? {};

  const decodedCache = new Map<string, DecodedImage | null>();
  function loadTexture(relWithoutExt: string): DecodedImage | null {
    const clean = relWithoutExt.replace(/^resource_pack\//, "").replace(/\.(png|tga)$/i, "");
    if (decodedCache.has(clean)) return decodedCache.get(clean)!;
    const base = "resource_pack/" + clean;
    const png = files.get(base + ".png");
    const tga = files.get(base + ".tga");
    let img: DecodedImage | null = null;
    if (png) img = decodePng(png);
    else if (tga) img = decodeTga(tga);
    decodedCache.set(clean, img);
    return img;
  }

  function resolveItemTexture(short: string): DecodedImage | null {
    const candidates: string[] = [];
    if (ITEM_TEXTURE_ALIASES[short]) candidates.push(ITEM_TEXTURE_ALIASES[short]);
    candidates.push(short);
    const toolMatch = short.match(/^(wooden|stone|iron|golden|diamond|netherite|copper)_(pickaxe|axe|shovel|hoe|sword)$/);
    if (toolMatch) {
      const mat = toolMatch[1];
      const kind = toolMatch[2];
      const entry = itemTexData[kind]?.textures;
      if (Array.isArray(entry) && typeof entry[TOOL_MAT_INDEX[mat]] === "string") {
        const img = loadTexture(entry[TOOL_MAT_INDEX[mat]]);
        if (img) return img;
      }
      candidates.unshift(
        mat.replace("wooden", "wood").replace("golden", "gold") + "_" + kind,
      );
    }
    const bedMatch = short.match(/^([a-z_]+)_bed$/);
    if (bedMatch && bedMatch[1] in BED_COLOR_INDEX) {
      const entry = itemTexData.bed?.textures;
      const idx = BED_COLOR_INDEX[bedMatch[1]];
      if (Array.isArray(entry) && typeof entry[idx] === "string") {
        const img = loadTexture(entry[idx]);
        if (img) return img;
      }
      candidates.unshift("bed_" + bedMatch[1].replace("light_gray", "silver"));
    }
    const cookedMatch = short.match(/^(cooked|raw)_([a-z_]+)$/);
    if (cookedMatch) candidates.push(cookedMatch[2] + "_" + cookedMatch[1]);
    if (short.startsWith("wooden_")) candidates.push("wood_" + short.slice(7));
    if (short.startsWith("golden_")) candidates.push("gold_" + short.slice(7));
    if (short.startsWith("light_gray_")) candidates.push("silver_" + short.slice(11));

    for (const c of candidates) {
      const ref = pickTextureRef(itemTexData[c]);
      if (ref) {
        const img = loadTexture(ref.path);
        if (img) return img;
      }
      const direct = loadTexture("textures/items/" + c);
      if (direct) return direct;
    }
    return null;
  }

  function resolveTerrainTexture(texKey: string): DecodedImage | null {
    const ref = pickTextureRef(terrainTexData[texKey]);
    let img: DecodedImage | null = null;
    if (ref) {
      img = loadTexture(ref.path);
    }
    if (!img) img = loadTexture("textures/blocks/" + texKey);
    if (!img) return null;
    const overlay = parseHexTint(ref?.overlayColor ?? undefined);
    if (overlay) return applyOverlayTint(img, overlay);
    const tint = parseHexTint(ref?.tintColor ?? undefined);
    if (tint && isGrayscaleImage(img)) return applyTint(img, tint);
    if (isGrayscaleImage(img)) {
      if (texKey.includes("grass_top") || texKey.includes("grass_carried"))
        return applyTint(img, [0.47, 0.75, 0.35]);
      if (texKey.includes("leaves")) return applyTint(img, [0.35, 0.68, 0.19]);
    }
    return img;
  }

  function resolveBlockFaces(short: string, blockSer?: string) {
    const lookupKeys = [short];
    if (blockSer) {
      const stripped = blockSer.replace(/^tile\./, "");
      if (!lookupKeys.includes(stripped)) lookupKeys.push(stripped);
      const base = stripped.split(".")[0];
      if (!lookupKeys.includes(base)) lookupKeys.push(base);
    }
    let def: { textures?: unknown; carried_textures?: unknown } | undefined;
    for (const k of lookupKeys) {
      if (rpBlocks[k]) {
        def = rpBlocks[k];
        break;
      }
    }
    const raw = def?.carried_textures ?? def?.textures;
    if (typeof raw === "string") {
      const img = resolveTerrainTexture(raw);
      return img ? { top: img, left: img, right: img } : null;
    }
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const faces = raw as Record<string, string>;
      const sideKey = faces.side ?? faces.south ?? faces.north ?? faces.east ?? faces.west ?? faces.up;
      const topKey = faces.up ?? sideKey;
      const leftKey = faces.east ?? faces.west ?? sideKey;
      const rightKey = faces.south ?? faces.north ?? sideKey;
      const top = topKey ? resolveTerrainTexture(topKey) : null;
      const left = leftKey ? resolveTerrainTexture(leftKey) : null;
      const right = rightKey ? resolveTerrainTexture(rightKey) : null;
      const fallback = top ?? left ?? right;
      if (!fallback) return null;
      return {
        top: top ?? fallback,
        left: left ?? fallback,
        right: right ?? fallback,
      };
    }
    const direct = resolveTerrainTexture(short);
    return direct ? { top: direct, left: direct, right: direct } : null;
  }

  const seen = new Set<string>();
  const catalogItems: CatalogEntry[] = [];
  let ptBrNames = 0;
  let icons2d = 0;
  let icons3d = 0;
  let noIcon = 0;

  for (const vi of vanillaItems) {
    const key = vi.name;
    if (!key || !/^[a-z0-9_.-]+:[a-z0-9_.-]+$/.test(key) || seen.has(key)) continue;
    seen.add(key);
    const short = key.slice(key.indexOf(":") + 1);
    const isBlock = blockSerMap.has(key);
    const blockSer = blockSerMap.get(key);
    const { name, fromPtBr } = resolveName(short, vi.serialization_id, blockSer, ptBr, enUs);
    if (fromPtBr) ptBrNames++;
    const category = inferCategory(short, isBlock);
    const entry: CatalogEntry = { key, name, category };
    if (isUnstackable(short)) entry.unstackable = true;

    const itemImg = resolveItemTexture(short);
    if (itemImg) {
      const rendered = renderFlat2dIcon(itemImg);
      const desc = extractSpriteIcon(rendered, SLOT_SIZE, SLOT_SIZE);
      entry.icon = { kind: "2d", colors: desc.colors, alpha: desc.alpha };
      icons2d++;
    } else {
      const faces = resolveBlockFaces(short, blockSer);
      if (faces) {
        const isFlat =
          FLAT_BLOCK_PATTERN.test(short) ||
          transparencyRatio(faces.left) > 0.15 ||
          transparencyRatio(faces.top) > 0.15;
        if (isFlat) {
          const rendered = renderFlat2dIcon(faces.left);
          const desc = extractSpriteIcon(rendered, SLOT_SIZE, SLOT_SIZE);
          entry.icon = { kind: "2d", colors: desc.colors, alpha: desc.alpha };
          icons2d++;
        } else if (NON_CUBE_BLOCK_PATTERN.test(short)) {
          noIcon++;
        } else {
          const rendered = renderIsometricBlockIcon(faces.top, faces.left, faces.right);
          const desc = extractSpriteIcon(rendered, SLOT_SIZE, SLOT_SIZE);
          entry.icon = { kind: "3d", colors: desc.colors, alpha: desc.alpha };
          icons3d++;
        }
      } else {
        noIcon++;
      }
    }
    catalogItems.push(entry);
  }

  catalogItems.sort((a, b) => a.key.localeCompare(b.key));

  const catalog = officialCatalog.parse({
    schemaVersion: 1,
    source: "Mojang/bedrock-samples",
    version: meta.version,
    sha256: meta.sha256,
    importedAt: meta.importedAt ?? new Date().toISOString(),
    items: catalogItems,
  });

  return {
    catalog,
    stats: {
      total: catalogItems.length,
      ptBrNames,
      icons2d,
      icons3d,
      noIcon,
    },
  };
}

function sha256Hex(buf: Buffer) {
  return createHash("sha256").update(buf).digest("hex");
}

function parseArgs(argv: string[]) {
  let source = "";
  let out = DEFAULT_CATALOG_PATH;
  let allowUnpinned = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--source" && argv[i + 1]) source = argv[++i];
    else if (arg === "--out" && argv[i + 1]) out = resolve(argv[++i]);
    else if (arg === "--allow-unpinned") allowUnpinned = true;
  }
  return { source, out, allowUnpinned };
}

async function runCli() {
  const args = parseArgs(process.argv.slice(2));
  let files: Map<string, Buffer>;
  let sha256: string;

  if (args.source) {
    const resolved = resolve(args.source);
    if (!existsSync(resolved)) throw Error("Fonte não encontrada: " + resolved);
    if (statSync(resolved).isDirectory()) {
      files = readLocalSource(resolved);
      sha256 = sha256Hex(
        Buffer.from(
          [...files.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => k + ":" + sha256Hex(v))
            .join("\n"),
        ),
      );
    } else {
      const archive = readFileSync(resolved);
      sha256 = sha256Hex(archive);
      files = parseTar(archive);
    }
  } else {
    console.log("Baixando Mojang/bedrock-samples " + BEDROCK_SAMPLES_VERSION + "...");
    const res = await fetch(BEDROCK_SAMPLES_URL);
    if (!res.ok) {
      throw Error("Falha ao baixar bedrock-samples: HTTP " + res.status);
    }
    const archive = Buffer.from(await res.arrayBuffer());
    sha256 = sha256Hex(archive);
    if (BEDROCK_SAMPLES_SHA256) {
      if (sha256 !== BEDROCK_SAMPLES_SHA256) {
        throw Error(
          "SHA-256 divergente! Esperado " +
            BEDROCK_SAMPLES_SHA256 +
            ", recebido " +
            sha256,
        );
      }
    } else if (!args.allowUnpinned) {
      console.log("SHA-256 do pacote baixado: " + sha256);
    }
    files = parseTar(archive);
  }

  const { catalog, stats } = importBedrockCatalog(files, {
    version: BEDROCK_SAMPLES_VERSION,
    sha256,
  });

  mkdirSync(dirname(args.out), { recursive: true });
  const tmp = args.out + ".tmp";
  writeFileSync(tmp, JSON.stringify(catalog));
  renameSync(tmp, args.out);

  console.log(
    JSON.stringify(
      {
        output: args.out,
        version: catalog.version,
        sha256: catalog.sha256,
        ...stats,
      },
      null,
      2,
    ),
  );
}

function emptyCatalogResponse(): CatalogResponse {
  return {
    imported: false,
    source: "Mojang/bedrock-samples",
    version: null,
    importedAt: null,
    count: 0,
    items: [],
  };
}

let catalogCache: {
  path: string;
  mtimeMs: number;
  value: CatalogResponse;
} | null = null;

// Reads the fixed internal catalog file without failing when absent or invalid.
export function loadOfficialCatalog(
  directory = DEFAULT_DATA_DIR,
): CatalogResponse {
  if (directory === ":memory:") return emptyCatalogResponse();
  const filePath = join(directory, "catalog", "bedrock-catalog.json");
  if (!existsSync(filePath)) return emptyCatalogResponse();
  try {
    const mtimeMs = statSync(filePath).mtimeMs;
    if (
      catalogCache &&
      catalogCache.path === filePath &&
      catalogCache.mtimeMs === mtimeMs
    ) {
      return catalogCache.value;
    }
    const parsed = officialCatalog.safeParse(
      JSON.parse(readFileSync(filePath, "utf8")),
    );
    if (!parsed.success) return emptyCatalogResponse();
    const value: CatalogResponse = {
      imported: true,
      source: parsed.data.source,
      version: parsed.data.version,
      importedAt: parsed.data.importedAt,
      count: parsed.data.items.length,
      items: parsed.data.items,
    };
    catalogCache = { path: filePath, mtimeMs, value };
    return value;
  } catch {
    return emptyCatalogResponse();
  }
}

const isMain =
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  runCli().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
