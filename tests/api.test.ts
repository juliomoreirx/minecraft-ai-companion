import { afterEach, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../apps/api/app.ts";
import type { State } from "../packages/database/store.ts";
import { openStore } from "../packages/database/store.ts";
const dirs: string[] = [];
function start() {
  const dir = mkdtempSync(join(tmpdir(), "companion-test-"));
  dirs.push(dir);
  const app = createApp(dir, 4317, false);
  const headers = { host: "localhost:4317" };
  const get = async (profile = "local") =>
    (await app.inject({ url: "/api/" + profile, headers })).json<State>();
  const post = (command: unknown, revision = 0) =>
    app.inject({
      method: "POST",
      url: "/api/local",
      headers,
      payload: { revision, command },
    });
  return { get, post, app, dir };
}
afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});
const item = {
  key: "minecraft:stone",
  name: "Pedra",
  category: "Blocos",
  containerId: 1,
  reserved: 2,
  qty: 32,
  origin: "Manual",
};
it("separa perfis, migra e reabre sem duplicar", async () => {
  const { app, get, dir, post } = start();
  const d = await get("demo");
  expect((await get()).items).toHaveLength(0);
  const b = d.projects.find((p) => p.name === "Casa medieval")!.balance;
  expect(Object.fromEntries(b.map((m) => [m.key, m.missing]))).toEqual({
    "minecraft:stone": 0,
    "minecraft:oak_log": 0,
    "minecraft:oak_stairs": 20,
    "minecraft:oak_planks": 60,
  });
  expect((await post({ type: "item", value: item })).statusCode).toBe(200);
  await app.close();
  const again = openStore(join(dir, "local.sqlite"));
  expect(again.snapshot().items[0].qty).toBe(32);
  expect(again.snapshot().database.migration).toBe(2);
  again.close();
  const demo = openStore(join(dir, "demo.sqlite"), true);
  expect(demo.snapshot().revision).toBe(d.revision);
  demo.close();
});
it("previne duplicações e escritas obsoletas e permite baús distintos", async () => {
  const { app, post, get } = start();
  const c = { type: "item", value: item };
  await post(c);
  expect((await post(c, 1)).statusCode).toBe(409);
  expect((await post({ type: "rename", name: "Teste" })).statusCode).toBe(409);
  await post(
    { type: "container", value: { name: "Base", location: "Entrada" } },
    1,
  );
  await post({ ...c, value: { ...item, containerId: 2 } }, 2);
  expect((await get()).stock[0]).toMatchObject({ total: 64, available: 60 });
  await post({ type: "remove", kind: "item", id: 1 }, 3);
  expect((await get()).stock[0].total).toBe(32);
  await app.close();
});
it("limita corpo, origem, host, tipo e entradas", async () => {
  const { app, post } = start();
  for (const patch of [
    { reserved: 33 },
    { qty: -1 },
    { key: "../x" },
    { qty: 0.5 },
    { fake: true },
  ])
    expect(
      (await post({ type: "item", value: { ...item, ...patch } })).statusCode,
    ).toBe(400);
  expect(
    (await post({ type: "item", value: { ...item, origin: "Imagem" } }))
      .statusCode,
  ).toBe(409);
  for (const headers of [
    { host: "other" },
    { host: "localhost:4317", origin: "http://other" },
  ])
    expect((await app.inject({ url: "/api/local", headers })).statusCode).toBe(
      403,
    );
  for (const url of [
    "/data/local.sqlite",
    "/assets/%2e%2e%2fpackage.json",
    "/packages/database/001.sql",
  ])
    expect(
      (await app.inject({ url, headers: { host: "localhost:4317" } }))
        .statusCode,
    ).toBe(404);
  expect((await post("x".repeat(140000))).statusCode).toBe(413);
  expect(
    (
      await app.inject({
        url: "/api/local",
        method: "POST",
        headers: { host: "localhost:4317" },
        payload: "text",
      })
    ).statusCode,
  ).toBe(415);
  await app.close();
});
it("preserva blocos e desfaz alteração inválida", () => {
  const s = openStore(":memory:");
  const p = {
    name: "Teste",
    description: "",
    x: 2,
    y: 1,
    z: 1,
    style: "Livre",
    tasks: [],
    materials: [],
  };
  const { id } = s.save({ type: "project", value: p }, 0, [
    { key: item.key, x: 1, y: 0, z: 0, states: {} },
  ]);
  expect(() =>
    s.save({ type: "project", value: { ...p, id, x: 1 } }, 1),
  ).toThrow();
  expect(s.getBlueprint(id).project.x).toBe(2);
  expect(s.getBlueprint(id).project.materials[0].qty).toBe(1);
  s.close();
});

it("exige revisão, consolida pilhas e protege reservas em lote", async () => {
  const { app, get, post } = start();
  try {
    await post({ type: "item", value: item });
    const a = {
      key: item.key,
      name: item.name,
      category: item.category,
      qty: 5,
      slot: 0,
    };
    const command = {
      type: "capture",
      confirmed: true,
      containerId: 1,
      slots: [a, { ...a, slot: 1 }],
    };
    expect((await post({ ...command, confirmed: false }, 1)).statusCode).toBe(
      400,
    );
    expect((await post({ ...command, slots: [a, a] }, 1)).statusCode).toBe(409);
    expect(
      (
        await post(
          {
            ...command,
            slots: [
              { ...a, key: "minecraft:coal" },
              { ...a, slot: 1, qty: 1 },
            ],
          },
          1,
        )
      ).statusCode,
    ).toBe(409);
    expect((await get()).items).toHaveLength(1);
    for (const rev of [1, 2])
      expect((await post(command, rev)).statusCode).toBe(200);
    expect((await get()).items[0]).toMatchObject({
      qty: 10,
      origin: "Imagem",
      reserved: 2,
    });
  } finally {
    await app.close();
  }
});

it("distingue captura parcial, grade incompleta e local esvaziado, preservando outro local", async () => {
  const { app, get, post } = start();
  try {
    const stone = { ...item, reserved: 0 };
    await post({ type: "item", value: stone });
    await post(
      { type: "container", value: { name: "Oficina", location: "Base" } },
      1,
    );
    await post({ type: "item", value: { ...stone, containerId: 2 } }, 2);
    const coal = {
      key: "minecraft:coal",
      name: "Carvão",
      category: "Recursos",
      slot: 0,
      qty: 5,
    };
    const partial = {
      type: "capture",
      containerId: 1,
      confirmed: true,
      slots: [coal],
    };
    expect((await post(partial, 3)).statusCode).toBe(200);
    expect((await get()).items).toHaveLength(3);
    const empty = Array.from({ length: 36 }, (_, i) => i);
    for (const complete of [
      { layout: "bag", empty: empty.slice(2) },
      { layout: "bag", empty: empty.slice(0, 35) },
      { layout: "chest", empty: empty.slice(1, 27) },
    ])
      expect((await post({ ...partial, complete }, 4)).statusCode).toBe(400);
    const full = {
      ...partial,
      complete: { layout: "bag", empty: empty.slice(1) },
    };
    expect((await post(full, 4)).statusCode).toBe(200);
    expect(
      (await get()).items.filter((i) => i.containerId === 1),
    ).toMatchObject([{ key: coal.key, qty: 5 }]);
    const clear = { ...partial, slots: [], complete: { layout: "bag", empty } };
    expect((await post(clear, 4)).statusCode).toBe(409);
    expect((await post(clear, 5)).statusCode).toBe(200);
    expect((await get()).items).toMatchObject([{ containerId: 2, qty: 32 }]);
  } finally {
    await app.close();
  }
});

it("recusa a remoção de item reservado e desfaz o lote inteiro", async () => {
  const { app, get, post } = start();
  try {
    await post({
      type: "item",
      value: { ...item, key: "minecraft:coal", name: "Carvão", reserved: 0 },
    });
    await post({ type: "item", value: item }, 1);
    const before = await get();
    const clear = {
      type: "capture",
      confirmed: true,
      containerId: 1,
      slots: [],
      complete: {
        layout: "bag",
        empty: Array.from({ length: 36 }, (_, i) => i),
      },
    };
    expect((await post(clear, 2)).statusCode).toBe(409);
    expect((await get()).items).toEqual(before.items);
  } finally {
    await app.close();
  }
});

it("expõe catálogo oficial somente leitura em GET /api/catalog com fallback seguro", async () => {
  const { app, dir } = start();
  try {
    const headers = { host: "localhost:4317" };
    const empty = await app.inject({ url: "/api/catalog", headers });
    expect(empty.statusCode).toBe(200);
    expect(empty.json()).toMatchObject({
      imported: false,
      version: null,
      count: 0,
      items: [],
    });

    const blocked = await app.inject({
      url: "/api/catalog",
      headers: { host: "other" },
    });
    expect(blocked.statusCode).toBe(403);

    mkdirSync(join(dir, "catalog"), { recursive: true });
    const file = join(dir, "catalog", "bedrock-catalog.json");
    writeFileSync(
      file,
      JSON.stringify({
        schemaVersion: 1,
        source: "Mojang/bedrock-samples",
        version: "v1.26.70.3",
        sha256: "a".repeat(64),
        importedAt: "2026-12-31T00:00:00.000Z",
        items: [
          {
            key: "minecraft:diamond",
            name: "Diamante",
            category: "Recursos",
          },
        ],
      }),
    );
    const loaded = await app.inject({ url: "/api/catalog", headers });
    expect(loaded.statusCode).toBe(200);
    expect(loaded.json()).toMatchObject({
      imported: true,
      version: "v1.26.70.3",
      count: 1,
      items: [
        { key: "minecraft:diamond", name: "Diamante", category: "Recursos" },
      ],
    });

    writeFileSync(file, "{corrompido");
    const broken = await app.inject({ url: "/api/catalog", headers });
    expect(broken.statusCode).toBe(200);
    expect(broken.json()).toMatchObject({
      imported: false,
      count: 0,
      items: [],
    });
  } finally {
    await app.close();
  }
});
