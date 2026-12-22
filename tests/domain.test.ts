import { expect, it } from "vitest";
import { summarize } from "../packages/inventory/stock.ts";
import {
  checkGoals,
  recommend,
  progress,
} from "../packages/survival/progress.ts";
import { readPlan } from "../packages/architect/plan.ts";
import type { Goal, Item } from "../packages/core/schema.ts";
const m = { key: "minecraft:stone", name: "Pedra", qty: 8 };
const i: Item = {
  ...m,
  reserved: 3,
  containerId: 1,
  origin: "Manual",
  category: "Blocos",
};
it("agrega saldos e demandas uma vez e desconta reservas", () => {
  expect(summarize([i, { ...i, containerId: 2 }], [m, m])[0]).toMatchObject({
    total: 16,
    available: 10,
    needed: 16,
    missing: 6,
  });
  expect(summarize([], [m])[0].missing).toBe(8);
});
it("valida volume e extrai contagem dos blocos", () => {
  const b = { x: 0, y: 0, z: 0, key: m.key, states: {} };
  const p = {
    format: "companion/1",
    project: {
      name: "Casa",
      description: "",
      x: 2,
      y: 1,
      z: 1,
      style: "Livre",
      tasks: [],
      materials: [],
    },
    blocks: [b, { ...b, x: 1 }],
  };
  expect(readPlan(p).project.materials[0].qty).toBe(2);
  for (const x of [0, 2, -1])
    expect(() => readPlan({ ...p, blocks: [b, { ...b, x }] })).toThrow();
});
it("valida dependências, bloqueios e objetivos concluídos", () => {
  const a: Goal & { id: number } = {
    id: 1,
    name: "A",
    description: "",
    category: "Teste",
    priority: "Baixa",
    dependencies: [],
    materials: [],
    tasks: [{ name: "A", done: false }],
  };
  const b = { ...a, id: 2, priority: "Alta" as const, dependencies: [1] };
  expect(recommend([b, a])).toBe(a);
  expect(() => checkGoals([b, { ...a, dependencies: [2] }])).toThrow();
  expect(() =>
    checkGoals([a, { ...b, tasks: [{ name: "B", done: true }] }]),
  ).toThrow();
  a.tasks[0].done = true;
  expect(progress(a.tasks).percent).toBe(100);
  expect(recommend([b, a])).toBeNull();
});
