import { z } from "zod";
const name = z.string().trim().min(1).max(100);
const key = z
  .string()
  .regex(/^[a-z0-9_.-]+:[a-z0-9_.-]+$/)
  .max(100);
const qty = z.int().min(1).max(10000000);
const id = z.int().positive();
const axis = z.int().min(1).max(2048);
const pos = z.int().nonnegative();
export const material = z.strictObject({ key, name, qty });
const task = z.strictObject({ name, done: z.boolean() });
const base = {
  id: id.optional(),
  name,
  description: z.string().trim().max(1500),
  materials: z.array(material).max(150),
  tasks: z.array(task).max(100),
};
export const project = z.strictObject({
  ...base,
  x: axis,
  y: axis,
  z: axis,
  style: name,
});
export const block = z.strictObject({
  key,
  x: pos,
  y: pos,
  z: pos,
  states: z.record(
    z.string().regex(/^[a-z0-9_:]+$/),
    z.union([z.boolean(), z.int(), name]),
  ),
});
export const blueprint = z
  .strictObject({
    format: z.literal("companion/1"),
    project,
    blocks: z.array(block).max(10000),
  })
  .superRefine((b, ctx) => {
    const seen = new Set<string>();
    for (const p of b.blocks) {
      const k = [p.x, p.y, p.z].join();
      if (
        seen.has(k) ||
        p.x >= b.project.x ||
        p.y >= b.project.y ||
        p.z >= b.project.z
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Posição repetida ou fora do volume",
        });
        break;
      }
      seen.add(k);
    }
  });
export const priorities = ["Alta", "Média", "Baixa"] as const;
export const categories = [
  "Blocos",
  "Recursos",
  "Ferramentas",
  "Armaduras",
  "Equipamentos",
  "Alimentos",
  "Outros",
] as const;
export const goal = z.strictObject({
  ...base,
  priority: z.enum(priorities),
  category: name,
  dependencies: z.array(id).max(50),
  tasks: z.array(task).min(1).max(100),
});
export const item = material
  .extend({
    id: id.optional(),
    category: z.enum(categories),
    containerId: id,
    reserved: z.int().min(0),
    origin: z.enum(["Manual", "Imagem", "Importação"]),
  })
  .refine((i) => i.reserved <= i.qty);
export const container = z.strictObject({ name, location: name });
const captureSlot = material.extend({
  slot: z.int().min(0).max(53),
  qty: z.int().min(1).max(64),
  category: z.enum(categories),
  signature: z.array(z.int().min(0).max(4095)).length(40).optional(),
});
export const capture = z
  .strictObject({
    type: z.literal("capture"),
    confirmed: z.literal(true),
    containerId: id,
    slots: z.array(captureSlot).max(54),
    complete: z
      .strictObject({
        layout: z.enum(["bag", "chest", "double"]),
        empty: z.array(z.int().min(0).max(53)).max(54),
      })
      .optional(),
  })
  .refine(({ complete, containerId, slots }) => {
    if (!complete) return slots.length > 0;
    if ((containerId === 1) !== (complete.layout === "bag")) return false;
    const size = { bag: 36, chest: 27, double: 54 }[complete.layout];
    const positions = [...slots.map((s) => s.slot), ...complete.empty];
    return (
      positions.length === size &&
      new Set(positions).size === size &&
      positions.every((slot) => slot < size)
    );
  }, "Confira todas as posições da grade.");
export const command = z.discriminatedUnion("type", [
  capture,
  z.strictObject({ type: z.literal("project"), value: project }),
  z.strictObject({ type: z.literal("goal"), value: goal }),
  z.strictObject({ type: z.literal("item"), value: item }),
  z.strictObject({ type: z.literal("container"), value: container }),
  z.strictObject({
    type: z.literal("remove"),
    kind: z.enum(["project", "item", "goal"]),
    id,
  }),
  z.strictObject({ type: z.literal("rename"), name }),
]);
export const request = z.strictObject({ revision: pos, command });
export const catalogEntry = z.strictObject({
  key,
  name,
  category: z.enum(categories),
  unstackable: z.boolean().optional(),
  icon: z
    .strictObject({
      kind: z.enum(["2d", "3d"]),
      colors: z.array(z.int().min(0).max(4095)).length(64),
      alpha: z.array(z.int().min(0).max(15)).length(64),
    })
    .optional(),
});
export const officialCatalog = z.strictObject({
  schemaVersion: z.literal(1),
  source: z.literal("Mojang/bedrock-samples"),
  version: z.string().trim().min(1).max(64),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  importedAt: z.string().trim().min(1).max(64),
  items: z.array(catalogEntry).max(5000),
});
export const catalogResponse = z.strictObject({
  imported: z.boolean(),
  source: z.literal("Mojang/bedrock-samples"),
  version: z.string().nullable(),
  importedAt: z.string().nullable(),
  count: z.int().nonnegative(),
  items: z.array(catalogEntry).max(5000),
});
export type Command = z.infer<typeof command>;
export type Item = z.infer<typeof item>;
export type Project = z.infer<typeof project>;
export type Goal = z.infer<typeof goal>;
export type Task = z.infer<typeof task>;
export type Material = z.infer<typeof material>;
export type Block = z.infer<typeof block>;
export type CatalogEntry = z.infer<typeof catalogEntry>;
export type OfficialCatalog = z.infer<typeof officialCatalog>;
export type CatalogResponse = z.infer<typeof catalogResponse>;
export class Conflict extends Error {}
