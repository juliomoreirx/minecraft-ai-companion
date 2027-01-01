import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { expect, it } from "vitest";
import { catalog, identify } from "../packages/vision/identify.ts";
import { extractSpriteIcon } from "../packages/vision/icon-match.ts";
import type { OfficialItem } from "../packages/vision/contract.ts";
import {
  decodePng,
  decodeTga,
  importBedrockCatalog,
  parseLang,
  renderFlat2dIcon,
  renderIsometricBlockIcon,
  stripJsonComments,
} from "../packages/knowledge/bedrock-import.ts";

function compositeOverSlotBg(sprite: Uint8ClampedArray, n = 72) {
  const out = new Uint8ClampedArray(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const k = i * 4;
    const a = sprite[k + 3] / 255;
    out[k] = Math.round(sprite[k] * a + 139 * (1 - a));
    out[k + 1] = Math.round(sprite[k + 1] * a + 139 * (1 - a));
    out[k + 2] = Math.round(sprite[k + 2] * a + 139 * (1 - a));
    out[k + 3] = 255;
  }
  return out;
}

function makeTinyPng(width: number, height: number, rgba: number[]) {
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[i] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, "ascii");
    const body = Buffer.concat([head.subarray(4), data]);
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc32(body), 0);
    return Buffer.concat([head, data, tail]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    for (let x = 0; x < width; x++) {
      const dst = y * (width * 4 + 1) + 1 + x * 4;
      raw[dst] = rgba[0];
      raw[dst + 1] = rgba[1];
      raw[dst + 2] = rgba[2];
      raw[dst + 3] = rgba[3];
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeTinyTga(width: number, height: number, bgra: number[]) {
  const header = Buffer.alloc(18);
  header[2] = 2; // uncompressed true-color
  header.writeUInt16LE(width, 12);
  header.writeUInt16LE(height, 14);
  header[16] = 32;
  header[17] = 0x20; // top-left origin
  const pixels = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    pixels[i * 4] = bgra[0];
    pixels[i * 4 + 1] = bgra[1];
    pixels[i * 4 + 2] = bgra[2];
    pixels[i * 4 + 3] = bgra[3];
  }
  return Buffer.concat([header, pixels]);
}

it("distingue formas vermelhas com e sem caule, mesmo com assinaturas iguais", () => {
  const n = 72;
  const pixels = new Uint8ClampedArray(n * n * 4).fill(139);
  function paint(x: number, y: number, w: number, h: number, color: number[]) {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) pixels.set(color, 4 * (j * n + i));
  }
  paint(22, 22, 26, 15, [155, 18, 25]);
  const dust = identify(pixels, n, [], catalog);
  expect(dust.label?.key).toBe("minecraft:redstone");
  expect(dust.confidence).toBe("uncertain");
  expect(dust.alternatives?.map((a) => a.key)).toContain("minecraft:poppy");
  paint(34, 43, 5, 21, [35, 109, 49]);
  const flower = identify(pixels, n, [], catalog);
  expect(flower.label?.key).toBe("minecraft:poppy");
  expect(flower.signature).toEqual(dust.signature);
  const conflict = identify(
    pixels,
    n,
    [{ key: "minecraft:redstone", signature: dust.signature }],
    catalog,
  );
  expect(conflict.confidence).toBe("uncertain");
  expect(conflict.label?.key).toBe("minecraft:poppy");
  paint(34, 43, 5, 21, [139, 139, 139]);
  expect(
    identify(
      pixels,
      n,
      [{ key: "minecraft:poppy", signature: flower.signature }],
      catalog,
    ).label?.key,
  ).toBe("minecraft:redstone");
  pixels.fill(139);
  paint(20, 20, 25, 18, [175, 115, 175]);
  expect(identify(pixels, n, [], catalog)).toMatchObject({
    occupied: true,
    confidence: "unknown",
    label: null,
  });
});

it("reconhece ícone 2D e bloco 3D isométrico pelo catálogo oficial e respeita referências locais", () => {
  const n = 72;
  const gemTex = {
    width: 16,
    height: 16,
    data: new Uint8ClampedArray(16 * 16 * 4),
  };
  for (let y = 3; y < 13; y++) {
    for (let x = 4; x < 12; x++) {
      const k = (y * 16 + x) * 4;
      gemTex.data.set([40, 220, 210, 255], k);
    }
  }
  const gemSprite = renderFlat2dIcon(gemTex);
  const gemIcon = extractSpriteIcon(gemSprite, n, n);

  const similarTex = {
    width: 16,
    height: 16,
    data: new Uint8ClampedArray(gemTex.data),
  };
  for (let y = 3; y < 5; y++) {
    for (let x = 4; x < 12; x++) {
      const k = (y * 16 + x) * 4;
      similarTex.data.set([55, 220, 210, 255], k);
    }
  }
  const similarIcon = extractSpriteIcon(renderFlat2dIcon(similarTex), n, n);

  const stoneTex = {
    width: 16,
    height: 16,
    data: new Uint8ClampedArray(16 * 16 * 4),
  };
  for (let i = 0; i < 16 * 16; i++) {
    const shade = 128 + ((i * 7) % 15);
    stoneTex.data.set([shade, shade, shade, 255], i * 4);
  }
  const stoneSprite = renderIsometricBlockIcon(stoneTex, stoneTex, stoneTex);
  const stoneIcon = extractSpriteIcon(stoneSprite, n, n);

  const official: OfficialItem[] = [
    {
      key: "minecraft:diamond",
      name: "Diamante",
      category: "Recursos",
      icon: { kind: "2d", ...gemIcon },
    },
    {
      key: "minecraft:stone",
      name: "Pedra",
      category: "Blocos",
      icon: { kind: "3d", ...stoneIcon },
    },
  ];

  // Clear match on 2D sprite.
  const gemSlot = compositeOverSlotBg(gemSprite, n);
  const gemMatch = identify(gemSlot, n, [], catalog, official);
  expect(gemMatch.label?.key).toBe("minecraft:diamond");
  expect(gemMatch.confidence).toBe("certain");
  expect(gemMatch.reason).toBe("Catálogo oficial");

  // Two near-identical icons must downgrade to uncertain with alternatives.
  const ambiguousOfficial: OfficialItem[] = [
    ...official,
    {
      key: "minecraft:amethyst_shard",
      name: "Estilhaço de Ametista",
      category: "Recursos",
      icon: { kind: "2d", ...similarIcon },
    },
  ];
  const ambigMatch = identify(gemSlot, n, [], catalog, ambiguousOfficial);
  expect(ambigMatch.confidence).toBe("uncertain");
  expect(ambigMatch.alternatives?.map((a) => a.key)).toContain(
    "minecraft:amethyst_shard",
  );

  // 3D isometric stone block still matches even with white digits in lower-right corner.
  const stoneSlot = compositeOverSlotBg(stoneSprite, n);
  for (let y = 50; y < 68; y++) {
    for (let x = 44; x < 68; x++) {
      stoneSlot.set([255, 255, 255, 255], (y * n + x) * 4);
    }
  }
  const stoneMatch = identify(stoneSlot, n, [], catalog, official);
  expect(stoneMatch.label?.key).toBe("minecraft:stone");
  expect(stoneMatch.confidence).toBe("certain");
  expect(stoneMatch.reason).toBe("Catálogo oficial");

  // Local player reference overrides official catalog.
  const override = identify(
    gemSlot,
    n,
    [{ key: "minecraft:emerald", signature: gemMatch.signature }],
    catalog,
    official,
  );
  expect(override.label?.key).toBe("minecraft:emerald");
  expect(override.reason).toBe("Referência local");

  // Without official catalog, baseline behavior is preserved.
  const baseline = identify(gemSlot, n, [], catalog, []);
  expect(baseline.reason).not.toBe("Catálogo oficial");
});

it("processa JSONC, .lang, PNG, TGA e importa catálogo sintético válido", () => {
  expect(
    JSON.parse(
      stripJsonComments(
        '// header comment\n{"a": "http://example.com", /* block */ "b": 1,}',
      ),
    ),
  ).toEqual({ a: "http://example.com", b: 1 });

  const lang = parseLang(
    "\uFEFF# comment\nitem.diamond.name=Diamante\ntile.stone.stone.name=Pedra\t# inline\n",
  );
  expect(lang.get("item.diamond.name")).toBe("Diamante");
  expect(lang.get("tile.stone.stone.name")).toBe("Pedra");

  const png = decodePng(makeTinyPng(4, 4, [20, 180, 220, 255]));
  expect(png?.width).toBe(4);
  expect(png?.data.slice(0, 4)).toEqual(new Uint8ClampedArray([20, 180, 220, 255]));

  const tga = decodeTga(makeTinyTga(4, 4, [90, 120, 150, 255]));
  expect(tga?.width).toBe(4);
  expect(tga?.data.slice(0, 4)).toEqual(new Uint8ClampedArray([150, 120, 90, 255]));

  const files = new Map<string, Buffer>([
    [
      "metadata/vanilladata_modules/mojang-items.json",
      Buffer.from(
        JSON.stringify({
          data_items: [
            { name: "minecraft:diamond", serialization_id: "item.diamond" },
            { name: "minecraft:stone", serialization_id: "item.stone" },
            { name: "minecraft:mystery_item", serialization_id: "item.mystery" },
          ],
        }),
      ),
    ],
    [
      "metadata/vanilladata_modules/mojang-blocks.json",
      Buffer.from(
        JSON.stringify({
          data_items: [
            { name: "minecraft:stone", serialization_id: "tile.stone.stone" },
          ],
        }),
      ),
    ],
    [
      "resource_pack/blocks.json",
      Buffer.from(JSON.stringify({ stone: { textures: "stone" } })),
    ],
    [
      "resource_pack/texts/pt_BR.lang",
      Buffer.from(
        "item.diamond.name=Diamante Oficial\ntile.stone.stone.name=Pedra Oficial\n",
      ),
    ],
    [
      "resource_pack/textures/item_texture.json",
      Buffer.from(
        '// comment\n{"texture_data":{"diamond":{"textures":"textures/items/diamond"}}}',
      ),
    ],
    [
      "resource_pack/textures/terrain_texture.json",
      Buffer.from(
        '{"texture_data":{"stone":{"textures":"textures/blocks/stone"}}}',
      ),
    ],
    [
      "resource_pack/textures/items/diamond.png",
      makeTinyPng(16, 16, [40, 220, 220, 255]),
    ],
    [
      "resource_pack/textures/blocks/stone.tga",
      makeTinyTga(16, 16, [120, 120, 120, 255]),
    ],
  ]);

  const { catalog: imported, stats } = importBedrockCatalog(files, {
    version: "v1.26.70.3",
    sha256: "a".repeat(64),
    importedAt: "2026-12-31T00:00:00.000Z",
  });
  expect(stats).toEqual({
    total: 3,
    ptBrNames: 2,
    icons2d: 1,
    icons3d: 1,
    noIcon: 1,
  });
  expect(imported.items.find((i) => i.key === "minecraft:diamond")).toMatchObject({
    name: "Diamante Oficial",
    category: "Recursos",
    icon: { kind: "2d" },
  });
  expect(imported.items.find((i) => i.key === "minecraft:stone")).toMatchObject({
    name: "Pedra Oficial",
    category: "Blocos",
    icon: { kind: "3d" },
  });
  expect(imported.items.find((i) => i.key === "minecraft:mystery_item")?.icon).toBeUndefined();

  // Ensure lapis_lazuli and blue_dye resolve to distinct Bedrock textures.
  const dyeFiles = new Map<string, Buffer>([
    [
      "metadata/vanilladata_modules/mojang-items.json",
      Buffer.from(
        JSON.stringify({
          data_items: [
            { name: "minecraft:lapis_lazuli", serialization_id: "item.dye.blue" },
            { name: "minecraft:blue_dye", serialization_id: "item.dye.blue" },
          ],
        }),
      ),
    ],
    [
      "resource_pack/textures/items/dye_powder_blue.png",
      makeTinyPng(16, 16, [40, 80, 200, 255]),
    ],
    [
      "resource_pack/textures/items/dye_powder_blue_new.png",
      makeTinyPng(16, 16, [30, 120, 230, 255]),
    ],
  ]);
  const dyeCatalog = importBedrockCatalog(dyeFiles, {
    version: "v1.26.70.3",
    sha256: "b".repeat(64),
    importedAt: "2026-12-31T00:00:00.000Z",
  }).catalog;
  const lapis = dyeCatalog.items.find((i) => i.key === "minecraft:lapis_lazuli");
  const blueDye = dyeCatalog.items.find((i) => i.key === "minecraft:blue_dye");
  expect(lapis?.icon?.colors).not.toEqual(blueDye?.icon?.colors);

  // Sanity check that temp directories stay clean if needed.
  const dir = mkdtempSync(join(tmpdir(), "companion-cat-"));
  try {
    mkdirSync(join(dir, "out"), { recursive: true });
    writeFileSync(join(dir, "out", "catalog.json"), JSON.stringify(imported));
    expect(imported.items.length).toBe(3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
