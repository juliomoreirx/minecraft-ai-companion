import type { State } from "../../packages/database/store.ts";
import type {
  Goal,
  Project,
  Item,
  Command,
} from "../../packages/core/schema.ts";
import type { OfficialItem } from "../../packages/vision/contract.ts";
export type { State, Goal, Project, Item, Command };
export type CatalogState = {
  imported: boolean;
  version: string | null;
  count: number;
  items: OfficialItem[];
};
export type Plan = State["projects"][number] | State["goals"][number];
export type Popup =
  | {
      type: "capture";
      live?: import("../../packages/vision/contract").Observation[];
    }
  | { type: "project"; value?: Project }
  | { type: "item"; value?: Item }
  | { type: "goal"; value?: Goal }
  | { type: "container" }
  | { type: "logs" }
  | { type: "rename" }
  | {
      type: "remove";
      kind: "project" | "goal" | "item";
      id: number;
      name: string;
    };
export type Controls = {
  s: State;
  open: (m: Popup) => void;
  save: (c: Command) => void;
  official?: CatalogState;
};
export function editable<T extends Plan>(p: T) {
  const { created, updated, percent, status, balance, ...data } = p;
  return data as unknown as T extends Project ? Project : Goal;
}
export function toggle(p: Plan, index: number): Command {
  const tasks = p.tasks.map((t, i) =>
    i === index ? { ...t, done: !t.done } : t,
  );
  return "style" in p
    ? { type: "project", value: { ...editable(p), tasks } }
    : { type: "goal", value: { ...editable(p), tasks } };
}
export function format(n: number) {
  return n.toLocaleString("pt-BR");
}
export function date(s: string) {
  return new Date(s).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export const total = (s: State) => s.stock.reduce((n, m) => n + m.total, 0);
