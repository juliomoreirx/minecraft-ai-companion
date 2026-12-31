import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  command,
  Conflict,
  type Command,
  type Block,
  type Material,
  type Item,
  type Goal,
  type Project,
  type Task,
} from "../core/schema.ts";
import { summarize } from "../inventory/stock.ts";
import { checkGoals, progress, recommend } from "../survival/progress.ts";
import { checkMaterials, readPlan } from "../architect/plan.ts";
import { tips, recipes } from "../knowledge/bedrock.ts";
import { examples } from "./demo.ts";
const root = fileURLToPath(new URL("../../", import.meta.url));
export const dataPath = resolve(root, process.env.COMPANION_DATA || "data");
type Saved<T> = T & { id: number; created: string; updated: string };
export function openStore(file: string, demo = false) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL",
  );
  const run = (sql: string, ...values: SQLInputValue[]) =>
    Number(db.prepare(sql).run(...values).lastInsertRowid);
  function rows<T>(sql: string, ...values: SQLInputValue[]) {
    return db.prepare(sql).all(...values) as T[];
  }
  function atomic<T>(action: () => T, write = true) {
    db.exec(write ? "BEGIN IMMEDIATE" : "BEGIN");
    try {
      const value = action();
      db.exec("COMMIT");
      return value;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const version = () =>
    Number(db.prepare("PRAGMA user_version").get()!.user_version);
  const revision = () =>
    Number(
      db.prepare("SELECT coalesce(max(id),0) AS rev FROM activity_logs").get()!
        .rev,
    );
  function plans() {
    const load = (p: Saved<Project> | Saved<Goal>, goal: boolean) => {
      const col = goal ? "goalId" : "projectId";
      const tasks = rows<{ name: string; done: number }>(
        "SELECT name,done FROM " +
          (goal ? "survival_tasks" : "project_steps") +
          " WHERE " +
          col +
          "=? ORDER BY id",
        p.id,
      ).map((t): Task => ({ ...t, done: !!t.done }));
      const materials = rows<Material>(
        "SELECT key,name,qty FROM materials WHERE " + col + "=? ORDER BY id",
        p.id,
      );
      return { tasks, materials, ...progress(tasks) };
    };
    const projects = rows<Saved<Project>>(
      "SELECT * FROM projects ORDER BY updated DESC,id DESC",
    ).map((p) => ({ ...p, ...load(p, false) }));
    const goals = rows<Saved<Goal>>(
      "SELECT * FROM survival_goals ORDER BY updated DESC,id DESC",
    ).map((g) => ({
      ...g,
      ...load(g, true),
      dependencies: rows<{ parentId: number }>(
        "SELECT parentId FROM dependencies WHERE goalId=?",
        g.id,
      ).map((d) => d.parentId),
    }));
    return { projects, goals };
  }
  function getBlueprint(id: number) {
    const p = plans().projects.find((v) => v.id === id);
    if (!p) throw new Conflict("Projeto inexistente.");
    const { created, updated, status, percent, ...project } = p;
    const blocks = rows<Omit<Block, "states"> & { states: string }>(
      "SELECT key,x,y,z,states FROM blueprint_blocks WHERE projectId=?",
      id,
    ).map((b) => ({ ...b, states: JSON.parse(b.states) }));
    return readPlan({ format: "companion/1", project, blocks });
  }
  function state() {
    const { projects, goals } = plans();
    const items = rows<Item & { id: number; updated: string }>(
      "SELECT s.*,i.name,i.category FROM storage_items s JOIN inventory_items i USING(key) ORDER BY s.updated DESC,s.id DESC",
    );
    const compare = <T extends { materials: Material[] }>(p: T) => ({
      ...p,
      balance: summarize(items, p.materials).filter((m) => m.needed),
    });
    const active = [...projects, ...goals].filter((p) => p.percent !== 100);
    const logs = rows<{
      id: number;
      kind: string;
      message: string;
      created: string;
    }>("SELECT * FROM activity_logs ORDER BY id DESC LIMIT 50");
    return {
      name: String(db.prepare("SELECT name FROM settings").get()!.name),
      demo,
      revision: revision(),
      projects: projects.map(compare),
      goals: goals.map(compare),
      next: recommend(goals)?.id,
      items,
      references: rows<{ key: string; signature: string }>(
        "SELECT key,signature FROM visual_references",
      ).map((r) => ({
        key: r.key,
        signature: JSON.parse(r.signature) as number[],
      })),
      stock: summarize(
        items,
        active.flatMap((p) => p.materials),
      ),
      containers: rows<{ id: number; name: string; location: string }>(
        "SELECT * FROM storage_containers",
      ),
      logs,
      recipes: rows<{
        name: string;
        description: string;
        verified: number;
        source: string;
      }>("SELECT * FROM recipes"),
      knowledge: rows<{
        category: string;
        description: string;
        verified: number;
      }>("SELECT * FROM knowledge_entries"),
      integrations: rows<{ name: string; status: string }>(
        "SELECT * FROM integrations",
      ),
      database: {
        file,
        migration: version(),
        sqlite: String(db.prepare("SELECT sqlite_version() AS v").get()!.v),
        node: process.version,
      },
    };
  }
  function apply(
    c: Command,
    blocks: Block[] = [],
    date = new Date().toISOString(),
  ) {
    let message = "",
      id = 0;
    if (c.type === "project" || c.type === "goal") {
      const p = c.value;
      checkMaterials(p.materials);
      const isProject = "style" in p;
      const owner = isProject ? "projectId" : "goalId";
      const tasks = isProject ? "project_steps" : "survival_tasks";
      const table = isProject ? "projects" : "survival_goals";
      if (
        p.id &&
        !db.prepare("SELECT id FROM " + table + " WHERE id=?").get(p.id)
      )
        throw new Conflict("Registro ausente.");
      if ("style" in p) {
        const values = [p.name, p.description, p.x, p.y, p.z, p.style, date];
        if (p.id) {
          id = p.id;
          run(
            "UPDATE projects SET name=?,description=?,x=?,y=?,z=?,style=?,updated=? WHERE id=?",
            ...values,
            id,
          );
          if (
            db
              .prepare(
                "SELECT 1 FROM blueprint_blocks WHERE projectId=? AND (x>=? OR y>=? OR z>=?)",
              )
              .get(id, p.x, p.y, p.z)
          )
            throw new Conflict("Existem blocos fora das novas dimensões.");
        } else {
          id = run(
            "INSERT INTO projects(name,description,x,y,z,style,updated,created) VALUES(?,?,?,?,?,?,?,?)",
            ...values,
            date,
          );
          run("INSERT INTO blueprints VALUES(?,?)", id, "companion/1");
          for (const b of blocks)
            run(
              "INSERT INTO blueprint_blocks VALUES(?,?,?,?,?,?)",
              id,
              b.x,
              b.y,
              b.z,
              b.key,
              JSON.stringify(b.states),
            );
        }
      } else {
        const values = [p.name, p.description, p.category, p.priority, date];
        if (p.id) {
          id = p.id;
          run(
            "UPDATE survival_goals SET name=?,description=?,category=?,priority=?,updated=? WHERE id=?",
            ...values,
            id,
          );
        } else
          id = run(
            "INSERT INTO survival_goals(name,description,category,priority,updated,created) VALUES(?,?,?,?,?,?)",
            ...values,
            date,
          );
        run("DELETE FROM dependencies WHERE goalId=?", id);
        for (const parent of p.dependencies) {
          if (
            !db.prepare("SELECT 1 FROM survival_goals WHERE id=?").get(parent)
          )
            throw new Conflict("Pré-requisito ausente.");
          if (
            db
              .prepare(
                "SELECT 1 FROM dependencies WHERE goalId=? AND parentId=?",
              )
              .get(id, parent)
          )
            throw new Conflict("Pré-requisito repetido.");
          run("INSERT INTO dependencies VALUES(?,?)", id, parent);
        }
      }
      run("DELETE FROM " + tasks + " WHERE " + owner + "=?", id);
      run("DELETE FROM materials WHERE " + owner + "=?", id);
      for (const t of p.tasks)
        run(
          "INSERT INTO " + tasks + " (" + owner + ",name,done) VALUES(?,?,?)",
          id,
          t.name,
          Number(t.done),
        );
      for (const m of p.materials)
        run(
          "INSERT INTO materials (" + owner + ",key,name,qty) VALUES(?,?,?,?)",
          id,
          m.key,
          m.name,
          m.qty,
        );
      if (!isProject) checkGoals(plans().goals);
      message =
        (isProject ? "Projeto " : "Objetivo ") +
        (p.id ? "atualizado" : "criado") +
        " • " +
        p.name;
    } else if (c.type === "capture") {
      const dest = db
        .prepare("SELECT name FROM storage_containers WHERE id=?")
        .get(c.containerId);
      if (!dest) throw new Conflict("Local de destino ausente.");
      const seen = new Set<number>();
      const groups = new Map<string, (typeof c.slots)[number]>();
      for (const row of c.slots) {
        if (seen.has(row.slot))
          throw new Conflict("Posição duplicada na captura.");
        seen.add(row.slot);
        const entry = groups.get(row.key);
        if (entry) {
          if (entry.name !== row.name || entry.category !== row.category)
            throw new Conflict(
              "Confira o nome e a categoria das pilhas de " + row.key,
            );
          entry.qty += row.qty;
        } else groups.set(row.key, { ...row });
      }
      if (c.complete) {
        const previous = rows<{ key: string; name: string; reserved: number }>(
          "SELECT s.key,i.name,s.reserved FROM storage_items s JOIN inventory_items i ON i.key=s.key WHERE s.containerId=?",
          c.containerId,
        );
        for (const item of previous) {
          if (groups.has(item.key)) continue;
          if (item.reserved > 0)
            throw new Conflict(
              "Reserva de " +
                item.name +
                " sem estoque. Confira a leitura ou a reserva.",
            );
          run(
            "DELETE FROM storage_items WHERE containerId=? AND key=?",
            c.containerId,
            item.key,
          );
        }
      }
      for (const i of groups.values()) {
        const prior = db
          .prepare(
            "SELECT reserved FROM storage_items WHERE key=? AND containerId=?",
          )
          .get(i.key, c.containerId);
        if (Number(prior?.reserved ?? 0) > i.qty)
          throw new Conflict(
            "Quantidade abaixo da reserva de " + i.name + ". Revise o estoque.",
          );
        const existing = db
          .prepare("SELECT name,category FROM inventory_items WHERE key=?")
          .get(i.key);
        if (
          existing &&
          (existing.name !== i.name || existing.category !== i.category)
        )
          throw new Conflict(
            "Use o nome e categoria cadastrados para " + i.key,
          );
        if (!existing)
          run(
            "INSERT INTO inventory_items VALUES(?,?,?)",
            i.key,
            i.name,
            i.category,
          );
        run(
          "INSERT INTO storage_items(key,containerId,qty,reserved,origin,updated) VALUES(?,?,?,0,'Imagem',?) ON CONFLICT(containerId,key) DO UPDATE SET qty=excluded.qty,origin=excluded.origin,updated=excluded.updated",
          i.key,
          c.containerId,
          i.qty,
          date,
        );
        if (i.signature)
          run(
            "INSERT INTO visual_references VALUES(?,?) ON CONFLICT(key) DO UPDATE SET signature=excluded.signature",
            i.key,
            JSON.stringify(i.signature),
          );
      }
      message =
        (c.complete ? "Leitura completa • " : "Leitura parcial • ") +
        dest.name +
        " • " +
        groups.size +
        " tipo(s), " +
        c.slots.length +
        " pilha(s)";
    } else if (c.type === "item") {
      const i = c.value;
      if (i.origin !== "Manual")
        throw new Conflict("Use a revisão de captura para registrar imagens.");
      if (
        !db
          .prepare("SELECT id FROM storage_containers WHERE id=?")
          .get(i.containerId)
      )
        throw new Conflict("Baú ausente.");
      if (
        i.id &&
        !db
          .prepare("SELECT id FROM storage_items WHERE id=? AND key=?")
          .get(i.id, i.key)
      )
        throw new Conflict(
          "O identificador do registro não pode ser alterado.",
        );
      if (
        db
          .prepare(
            "SELECT 1 FROM storage_items WHERE containerId=? AND key=? AND id<>?",
          )
          .get(i.containerId, i.key, i.id ?? 0)
      )
        throw new Conflict("Este item já existe no local. Edite a quantidade.");
      const existing = db
        .prepare("SELECT * FROM inventory_items WHERE key=?")
        .get(i.key);
      if (
        existing &&
        !i.id &&
        (existing.name !== i.name || existing.category !== i.category)
      )
        throw new Conflict(
          "Use o nome e a categoria já registrados para esse ID.",
        );
      run(
        "INSERT INTO inventory_items VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET name=excluded.name,category=excluded.category",
        i.key,
        i.name,
        i.category,
      );
      const values = [i.containerId, i.qty, i.reserved, i.origin, date];
      if (i.id) {
        id = i.id;
        run(
          "UPDATE storage_items SET containerId=?,qty=?,reserved=?,origin=?,updated=? WHERE id=?",
          ...values,
          id,
        );
      } else
        id = run(
          "INSERT INTO storage_items(containerId,qty,reserved,origin,updated,key) VALUES(?,?,?,?,?,?)",
          ...values,
          i.key,
        );
      message =
        (i.id ? "Estoque atualizado" : "Item cadastrado") +
        " • " +
        i.name +
        " × " +
        i.qty;
    } else if (c.type === "container") {
      if (
        db
          .prepare("SELECT 1 FROM storage_containers WHERE name=?")
          .get(c.value.name)
      )
        throw new Conflict("Nome de baú em uso.");
      id = run(
        "INSERT INTO storage_containers(name,location) VALUES(?,?)",
        c.value.name,
        c.value.location,
      );
      message = "Baú criado • " + c.value.name;
    } else if (c.type === "remove") {
      const table = {
        item: "storage_items",
        goal: "survival_goals",
        project: "projects",
      }[c.kind];
      if (
        c.kind === "goal" &&
        db.prepare("SELECT 1 FROM dependencies WHERE parentId=?").get(c.id)
      )
        throw new Conflict("Remova o vínculo de dependência primeiro.");
      const record = db
        .prepare("DELETE FROM " + table + " WHERE id=? RETURNING *")
        .get(c.id);
      if (!record) throw new Conflict("Registro ausente.");
      if (c.kind === "item")
        run(
          "DELETE FROM inventory_items WHERE key NOT IN (SELECT key FROM storage_items)",
        );
      message = "Registro excluído • " + (record.name ?? record.key);
    } else {
      run("UPDATE settings SET name=?", c.name);
      message = "Mundo renomeado • " + c.name;
    }
    run(
      "INSERT INTO activity_logs(kind,message,created) VALUES(?,?,?)",
      c.type === "remove" ? c.kind : c.type,
      message,
      date,
    );
    return id;
  }
  atomic(() => {
    if (version() > 2)
      throw new Conflict("Migração mais recente que o aplicativo.");
    if (!version()) {
      db.exec(readFileSync(new URL("./001.sql", import.meta.url), "utf8"));
      for (const r of recipes) run("INSERT INTO recipes VALUES(?,?,?,1)", ...r);
      for (const t of tips)
        run("INSERT INTO knowledge_entries VALUES(?,?,0)", ...t);
      if (demo) {
        const seed = examples();
        seed.forEach((c, i) =>
          apply(
            command.parse(c),
            [],
            new Date(Date.now() - (seed.length - i) * 600000).toISOString(),
          ),
        );
      }
      db.exec("PRAGMA user_version=1");
    }
    if (version() === 1)
      db.exec(readFileSync(new URL("./002.sql", import.meta.url), "utf8"));
  });
  return {
    close: () => db.close(),
    snapshot: () => atomic(state, false),
    getBlueprint: (id: number) => atomic(() => getBlueprint(id), false),
    save: (input: Command, expected: number, blocks: Block[] = []) =>
      atomic(() => {
        if (expected !== revision())
          throw new Conflict(
            "Dados alterados em outra janela. Recarregue antes de editar.",
          );
        const c = command.parse(input);
        if (blocks.length) {
          if (c.type !== "project" || c.value.id)
            throw new Conflict("Blocos exigem projeto novo.");
          c.value = readPlan({
            format: "companion/1",
            project: c.value,
            blocks,
          }).project;
        }
        const id = apply(c, blocks);
        return { id, state: state() };
      }),
  };
}
export type State = ReturnType<ReturnType<typeof openStore>["snapshot"]>;
