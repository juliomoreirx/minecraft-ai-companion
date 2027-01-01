import type { Item } from "../core/schema.ts";
export type Label = Pick<Item, "key" | "name" | "category">;
export type Reference = { key: string; signature: number[] };
export type OfficialIcon = {
  kind: "2d" | "3d";
  colors: number[];
  alpha: number[];
};
export type OfficialItem = Label & {
  unstackable?: boolean;
  icon?: OfficialIcon;
};
export type Grid = {
  x: number;
  y: number;
  size: number;
  rows: number;
  gap: number;
  estimated?: boolean;
};
export type Observation = {
  slot: number;
  thumbnail: string;
  signature: number[];
  occupied: boolean;
  obscured?: boolean;
  label: Label | null;
  confidence: "certain" | "uncertain" | "unknown";
  alternatives?: Label[];
  quantity: number | null;
  inferredUnit?: boolean;
  reason: string;
};
export function rowY(g: Grid, row: number) {
  return g.y + row * g.size + (row === 3 && g.rows === 4 ? g.gap : 0);
}
export function height(g: Grid) {
  return g.rows * g.size + (g.rows === 4 ? g.gap : 0);
}
