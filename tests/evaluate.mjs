import { chromium } from "playwright";
import { build } from "vite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const folder = process.argv[2] ?? "tests/fixtures/frames";
const files = readdirSync(folder).filter((name) => name.endsWith(".json"));
if (!files.length)
  throw Error("Adicione amostras conforme tests/fixtures/frames/README.md");
const sample = z.strictObject({
  image: z.string().regex(/^[a-z0-9_-]+\.(png|jpe?g)$/i),
  slots: z
    .array(
      z.strictObject({
        position: z.int().min(1).max(36),
        key: z.string().startsWith("minecraft:"),
        qty: z.int().min(1).max(64).optional(),
      }),
    )
    .refine(
      (rows) => new Set(rows.map((r) => r.position)).size === rows.length,
    ),
});
const [bundle] = await build({
  configFile: false,
  logLevel: "error",
  build: {
    write: false,
    lib: { entry: "tests/reader.ts", formats: ["iife"], name: "reader" },
  },
});
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const result = {
  frames: files.length,
  missingGrid: 0,
  items: 0,
  correct: 0,
  counts: 0,
  correctCounts: 0,
  confident: 0,
  falseConfident: 0,
  extra: 0,
};
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.output[0].code });
  for (const file of files) {
    const { image, slots } = sample.parse(
      JSON.parse(
        readFileSync(join(folder, file), "utf8").replace(/^\uFEFF/, ""),
      ),
    );
    const data = readFileSync(join(folder, image)).toString("base64");
    const rows = await page.evaluate(async (data) => {
      const img = new Image();
      img.src =
        "data:image/" +
        (data.startsWith("iVBOR") ? "png" : "jpeg") +
        ";base64," +
        data;
      await img.decode();
      const grid = reader.locate(img, 4, true);
      if (grid.estimated) return null;
      return reader
        .scan(img, grid, [], reader.catalog)
        .filter((r) => r.occupied)
        .map((r) => ({
          position: r.slot + 1,
          key: r.label?.key,
          qty: r.quantity,
          confidence: r.confidence,
        }));
    }, data);
    if (!rows) result.missingGrid++;
    console.log(file, rows);
    for (const slot of slots) {
      const row = rows?.find((r) => r.position === slot.position);
      result.items++;
      if (row?.key === slot.key) result.correct++;
      if (slot.qty !== undefined) {
        result.counts++;
        if (row?.qty === slot.qty) result.correctCounts++;
      }
    }
    for (const row of rows ?? []) {
      const expected = slots.find((s) => s.position === row.position);
      if (!expected) result.extra++;
      if (row.confidence === "certain") {
        result.confident++;
        if (!expected || row.key !== expected.key) result.falseConfident++;
      }
    }
  }
  const rate = (a, b) => (b ? ((100 * a) / b).toFixed(2) + "%" : "sem amostra");
  console.log({
    ...result,
    accuracy: rate(result.correct, result.items),
    quantityAccuracy: rate(result.correctCounts, result.counts),
    confidentError: rate(result.falseConfident, result.confident),
  });
} finally {
  await browser.close();
}
