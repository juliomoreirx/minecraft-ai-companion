import { chromium } from "playwright";
import { build } from "vite";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const args = process.argv.slice(2);
let folder = "tests/fixtures/frames";
let catalogPath = "data/catalog/bedrock-catalog.json";
let noCatalog = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--no-catalog") noCatalog = true;
  else if (args[i] === "--catalog" && args[i + 1]) catalogPath = args[++i];
  else if (!args[i].startsWith("--")) folder = args[i];
}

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

let official = [];
let officialVersion = "";
if (!noCatalog && existsSync(catalogPath)) {
  const parsed = JSON.parse(readFileSync(catalogPath, "utf8"));
  official = parsed.items ?? [];
  officialVersion = parsed.version ?? "";
}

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

function createResult() {
  return {
    frames: files.length,
    missingGrid: 0,
    items: 0,
    correct: 0,
    counts: 0,
    correctCounts: 0,
    confident: 0,
    falseConfident: 0,
    uncertain: 0,
    unknown: 0,
    extra: 0,
  };
}

function summarize(result) {
  const rate = (a, b) => (b ? ((100 * a) / b).toFixed(2) + "%" : "sem amostra");
  return {
    ...result,
    accuracy: rate(result.correct, result.items),
    quantityAccuracy: rate(result.correctCounts, result.counts),
    confidentError: rate(result.falseConfident, result.confident),
  };
}

function accumulate(result, slots, rows) {
  if (!rows) result.missingGrid++;
  for (const slot of slots) {
    const row = rows?.find((r) => r.position === slot.position);
    result.items++;
    if (row?.key === slot.key) result.correct++;
    if (slot.qty !== undefined) {
      result.counts++;
      if (row?.qty === slot.qty) result.correctCounts++;
    }
    if (!row || row.confidence === "unknown") result.unknown++;
    else if (row.confidence === "uncertain") result.uncertain++;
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

try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.output[0].code });

  const iconKindMap = new Map(
    official.map((item) => [item.key, item.icon?.kind ?? "none"]),
  );

  const baselineResult = createResult();
  const officialResult = createResult();
  const runOfficial = official.length > 0;

  if (runOfficial) {
    await page.evaluate((items) => {
      globalThis.__officialCatalog = items;
    }, official);
  }

  for (const file of files) {
    const { image, slots } = sample.parse(
      JSON.parse(
        readFileSync(join(folder, file), "utf8").replace(/^\uFEFF/, ""),
      ),
    );
    const data = readFileSync(join(folder, image)).toString("base64");
    const output = await page.evaluate(
      async ({ data, runOfficial }) => {
        const img = new Image();
        img.src =
          "data:image/" +
          (data.startsWith("iVBOR") ? "png" : "jpeg") +
          ";base64," +
          data;
        await img.decode();
        const grid = reader.locate(img, 4, true);
        if (grid.estimated) return null;
        const mapRows = (list) =>
          list
            .filter((r) => r.occupied)
            .map((r) => ({
              position: r.slot + 1,
              key: r.label?.key,
              qty: r.quantity,
              confidence: r.confidence,
              reason: r.reason,
            }));
        const baseline = mapRows(reader.scan(img, grid, [], reader.catalog));
        const withOfficial = runOfficial
          ? mapRows(
              reader.scan(
                img,
                grid,
                [],
                reader.catalog,
                globalThis.__officialCatalog ?? [],
              ),
            )
          : null;
        return { baseline, withOfficial };
      },
      { data, runOfficial },
    );

    const baselineRows = output?.baseline ?? null;
    const officialRows = output?.withOfficial ?? null;
    accumulate(baselineResult, slots, baselineRows);
    if (runOfficial) accumulate(officialResult, slots, officialRows);

    console.log("\n=== " + file + " ===");
    for (const slot of slots) {
      const b = baselineRows?.find((r) => r.position === slot.position);
      const o = officialRows?.find((r) => r.position === slot.position);
      const kind = iconKindMap.get(slot.key) ?? "none";
      console.log(
        `slot ${String(slot.position).padStart(2, " ")} [${kind}] expected=${slot.key}` +
          ` | base=${b?.key ?? "-"} (${b?.confidence ?? "miss"})` +
          (runOfficial
            ? ` | official=${o?.key ?? "-"} (${o?.confidence ?? "miss"}, ${o?.reason ?? "-"})`
            : ""),
      );
    }
    const extraList = (runOfficial ? officialRows : baselineRows)?.filter(
      (r) => !slots.some((s) => s.position === r.position),
    );
    if (extraList?.length) {
      console.log("extra:", extraList);
    }
  }

  console.log("\nBaseline (sem catálogo oficial):");
  console.log(summarize(baselineResult));
  if (runOfficial) {
    console.log(
      `\nCom catálogo oficial (${officialVersion}, ${official.length} itens):`,
    );
    console.log(summarize(officialResult));
  } else {
    console.log(
      "\nCatálogo oficial não encontrado (execute npm.cmd run import:bedrock).",
    );
  }
} finally {
  await browser.close();
}
