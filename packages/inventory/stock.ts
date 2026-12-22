import type { Item, Material } from "../core/schema.ts";
export function summarize(items: Item[], needs: Material[]) {
  const totals = new Map<
    string,
    {
      key: string;
      name: string;
      total: number;
      reserved: number;
      needed: number;
    }
  >();
  function entry(m: Material) {
    if (!totals.has(m.key))
      totals.set(m.key, {
        key: m.key,
        name: m.name,
        total: 0,
        reserved: 0,
        needed: 0,
      });
    return totals.get(m.key)!;
  }
  for (const i of items) {
    const t = entry(i);
    t.total += i.qty;
    t.reserved += i.reserved;
  }
  for (const m of needs) entry(m).needed += m.qty;
  return Array.from(totals.values(), (t) => ({
    ...t,
    available: t.total - t.reserved,
    missing: Math.max(0, t.needed - t.total + t.reserved),
  }));
}
