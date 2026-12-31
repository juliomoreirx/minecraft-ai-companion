import { expect, it } from "vitest";
import { catalog, identify } from "../packages/vision/identify.ts";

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
