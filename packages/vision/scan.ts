import { playerGrid, frameSize } from "./live";
import { digits } from "./digits";
import { identify } from "./identify";
import {
  height,
  rowY,
  type Grid,
  type Label,
  type Observation,
  type OfficialItem,
  type Reference,
} from "./contract";

function canvas(w: number, h: number) {
  const node = document.createElement("canvas");
  node.width = w;
  node.height = h;
  const ctx = node.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("Canvas indisponível neste navegador.");
  return ctx;
}
export async function decode(file: File) {
  if (file.size > 12 * 1024 * 1024) throw Error("O arquivo excede 12 MB.");
  const header = new DataView(await file.slice(0, 4).arrayBuffer());
  if (
    header.byteLength < 4 ||
    !(header.getUint32(0) === 0x89504e47 || header.getUint16(0) === 0xffd8)
  )
    throw Error("Use uma imagem PNG ou JPEG.");
  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await new Promise<void>((ok, fail) => {
      img.onload = () => ok();
      img.onerror = () => fail(Error("Não foi possível abrir a captura."));
    });
    if (
      img.width * img.height > 16777216 ||
      img.width > 8192 ||
      img.height > 8192 ||
      img.width < 144 ||
      img.height < 32
    )
      throw Error(
        "Use uma captura de até 16 MP, com largura mínima de 144 px e lados de até 8192 px.",
      );
    return img;
  } finally {
    URL.revokeObjectURL(src);
  }
}

// Search for the repeated neutral bevels along the nine columns. Score both axes
// independently, then find the best 3/6-row band within the selected columns.
export function locate(
  img: HTMLImageElement,
  rows: number,
  lower: boolean,
): Grid {
  const { w, h } = frameSize(img.width, img.height);
  const scale = w / img.width;
  const ctx = canvas(w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const frame = ctx.getImageData(0, 0, w, h);
  // A recipe/armor panel can look like a row of slots to a generic edge search.
  // Match the spaced hotbar before falling back to adjustable alignment.
  if (lower && [1, 3, 4].includes(rows)) {
    const bag = playerGrid(frame);
    if (bag) {
      return fit(
        {
          rows,
          x: bag.x / scale,
          y: ((rows === 1 ? rowY(bag, 3) : bag.y) * img.height) / h,
          size: bag.size / scale,
          gap: rows === 4 ? (bag.gap * img.height) / h : 0,
        },
        img,
      );
    }
  }
  const { data } = frame;
  const vertical = new Float64Array(w),
    horizontal = new Float64Array(h);
  const edge = (a: number, b: number) => {
    if (
      Math.abs(data[a] - data[a + 1]) + Math.abs(data[a + 1] - data[a + 2]) >
        24 ||
      Math.abs(data[b] - data[b + 2]) > 18
    )
      return 0;
    return Math.min(130, Math.max(0, Math.abs(data[a] - data[b]) - 22));
  };
  for (let y = 1; y < h; y++)
    for (let x = 1; x < w; x++) {
      const k = (y * w + x) * 4;
      vertical[x] += edge(k, k - 4);
    }
  let size = Math.min(w / 9, h / (rows + 0.3)),
    left = (w - size * 9) / 2,
    score = 0;
  const at = (arr: Float64Array, i: number) => arr[Math.round(i)] || 0;
  for (
    let step = Math.max(6, 16 * scale);
    step <= Math.min(w / 9, h / rows);
    step += 0.25
  ) {
    for (let x = 0; x <= w - step * 9 + 2; x++) {
      let sum = 0,
        hits = 0;
      for (let c = 0; c <= 9; c++) {
        const pos = x + c * step;
        const v =
          at(vertical, pos) +
          0.4 * (at(vertical, pos - 1) + at(vertical, pos + 1));
        if (v > step * 28) hits++;
        sum += v;
      }
      const weight =
        sum * hits * (1 - 0.25 * Math.abs((x + 4.5 * step) / w - 0.5));
      if (hits >= 7 && weight > score) {
        size = step;
        left = x;
        score = weight;
      }
    }
  }
  left = Math.max(0, Math.min(w - 9 * size, left));
  for (let y = 1; y < h; y++)
    for (let x = Math.ceil(left); x < left + size * 9; x++) {
      const k = (y * w + x) * 4;
      horizontal[y] += edge(k, k - w * 4);
    }
  const gap = rows === 4 ? (size * 3) / 18 : 0;
  let top = Math.max(0, (h - size * rows - gap) / 2),
    best = 0;
  for (let y = 0; y <= h - rows * size - gap + 1; y++) {
    let sum = 0;
    for (let j = 0; j <= rows; j++) {
      const pos = y + size * j + (j > 3 ? gap : 0);
      sum +=
        at(horizontal, pos) +
        0.4 * (at(horizontal, pos - 1) + at(horizontal, pos + 1));
    }
    sum *= 1 + ((lower ? 1 : -1) * 0.28 * y) / h;
    if (sum > best) {
      best = sum;
      top = y;
    }
  }
  return fit(
    {
      estimated: lower && rows === 4,
      size: size / scale,
      x: left / scale,
      y: top / scale,
      rows,
      gap: gap / scale,
    },
    img,
  );
}
export function fit(grid: Grid, img: HTMLImageElement) {
  const gap =
    grid.rows === 4 ? Math.max(0, Math.min(grid.gap, img.height * 0.25)) : 0;
  const size = Math.min(
    Math.max(4, grid.size),
    img.width / 9,
    (img.height - gap) / grid.rows,
  );
  return {
    ...grid,
    size,
    gap,
    x: Math.max(0, Math.min(img.width - 9 * size, grid.x)),
    y: Math.max(
      0,
      Math.min(img.height - height({ ...grid, gap, size }), grid.y),
    ),
  };
}
// Only infer a missing unit for items that cannot be stacked.
const single = new Set([
  "minecraft:diamond_pickaxe",
  "minecraft:diamond_sword",
  "minecraft:diamond_hoe",
  "minecraft:diamond_shovel",
  "minecraft:golden_chestplate",
  "minecraft:white_bed",
]);
export function scan(
  img: HTMLImageElement | HTMLCanvasElement,
  g: Grid,
  refs: Reference[],
  labels: Label[],
  official: OfficialItem[] = [],
): Observation[] {
  const n = 72,
    ctx = canvas(n, n);
  ctx.imageSmoothingEnabled = false;
  const officialUnstackable = new Set(
    official.filter((item) => item.unstackable).map((item) => item.key),
  );
  return Array.from({ length: g.rows * 9 }, (_, slot) => {
    ctx.clearRect(0, 0, n, n);
    ctx.drawImage(
      img,
      g.x + (slot % 9) * g.size,
      rowY(g, Math.floor(slot / 9)),
      g.size,
      g.size,
      0,
      0,
      n,
      n,
    );
    const pixels = ctx.getImageData(0, 0, n, n).data;
    const item = identify(pixels, n, refs, labels, official);
    const count = item.occupied ? digits(pixels, n) : null;
    const inferredUnit =
      count === null &&
      !!item.label &&
      (single.has(item.label.key) || officialUnstackable.has(item.label.key));
    return {
      ...item,
      slot,
      thumbnail: ctx.canvas.toDataURL(),
      quantity: inferredUnit ? 1 : count,
      inferredUnit,
    };
  });
}
