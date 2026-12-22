import {
  blueprint,
  Conflict,
  type Material,
  type Block,
} from "../core/schema.ts";
export function checkMaterials(materials: Material[]) {
  if (new Set(materials.map((m) => m.key)).size !== materials.length)
    throw new Conflict("Agrupe as quantidades do mesmo material em uma linha.");
}
export function fromBlocks(blocks: Block[]) {
  const counts = new Map<string, Material>();
  for (const { key } of blocks) {
    const m = counts.get(key) ?? { key, name: key, qty: 0 };
    m.qty++;
    counts.set(key, m);
  }
  return [...counts.values()];
}
export function readPlan(input: unknown) {
  const plan = blueprint.parse(input);
  if (!plan.project.materials.length)
    plan.project.materials = fromBlocks(plan.blocks);
  checkMaterials(plan.project.materials);
  return plan;
}
