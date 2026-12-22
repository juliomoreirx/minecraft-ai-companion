import { Conflict, priorities, type Task, type Goal } from "../core/schema.ts";
export function progress(tasks: Task[]) {
  const done = tasks.filter((t) => t.done).length;
  const percent = tasks.length ? Math.floor((done * 100) / tasks.length) : 0;
  return {
    percent,
    status:
      percent === 100 ? "Concluído" : percent ? "Em andamento" : "Planejado",
  };
}
type Stored = Goal & { id: number };
export function checkGoals(goals: Stored[]) {
  const byId = new Map(goals.map((g) => [g.id, g]));
  const path = new Set<number>(),
    visited = new Set<number>();
  function visit(g: Stored) {
    if (visited.has(g.id)) return;
    if (path.has(g.id))
      throw new Conflict("Dependências circulares não são permitidas.");
    path.add(g.id);
    if (new Set(g.dependencies).size !== g.dependencies.length)
      throw new Conflict("Dependência duplicada.");
    for (const id of g.dependencies) {
      const parent = byId.get(id);
      if (!parent)
        throw new Conflict(
          "Objetivo vinculado ausente. Revise as dependências.",
        );
      visit(parent);
      if (progress(parent.tasks).percent !== 100 && g.tasks.some((t) => t.done))
        throw new Conflict(
          "Conclua os pré-requisitos antes de avançar no objetivo dependente.",
        );
    }
    path.delete(g.id);
    visited.add(g.id);
  }
  goals.forEach(visit);
}
export function recommend(goals: Stored[]) {
  return (
    goals
      .filter(
        (g) =>
          progress(g.tasks).percent < 100 &&
          g.dependencies.every((id) =>
            goals.some((p) => p.id === id && progress(p.tasks).percent === 100),
          ),
      )
      .sort(
        (a, b) =>
          priorities.indexOf(a.priority) - priorities.indexOf(b.priority),
      )[0] ?? null
  );
}
