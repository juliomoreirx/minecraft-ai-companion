import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { join } from "node:path";
import { z } from "zod";
import { dataPath, openStore } from "../database/store.ts";
import { block, project, item, Conflict } from "../core/schema.ts";
const store = openStore(join(dataPath, "local.sqlite"));
const server = new McpServer({ name: "companion", version: "1.2.0" });
const id = z.int().positive(),
  revision = z.int().nonnegative();
function result(fn: () => unknown) {
  try {
    return { content: [{ type: "text" as const, text: JSON.stringify(fn()) }] };
  } catch (e) {
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text:
            e instanceof Conflict
              ? e.message
              : "Entrada inválida ou operação indisponível.",
        },
      ],
    };
  }
}
server.registerTool(
  "get_inventory",
  { description: "Estoque local e revisão atual" },
  () =>
    result(() => {
      const { revision, items, stock } = store.snapshot();
      return { revision, items, stock };
    }),
);
server.registerTool(
  "list_storage_containers",
  { description: "Baús locais e mochila" },
  () => result(() => store.snapshot().containers),
);
server.registerTool(
  "get_survival_progress",
  { description: "Progresso dos objetivos locais" },
  () => result(() => store.snapshot().goals),
);
server.registerTool(
  "recommend_next_objective",
  { description: "Próximo objetivo por prioridade e dependências" },
  () =>
    result(() => {
      const s = store.snapshot();
      return s.goals.find((g) => g.id === s.next) ?? null;
    }),
);
server.registerTool(
  "search_minecraft_knowledge",
  { inputSchema: { query: z.string().max(100) } },
  ({ query }) =>
    result(() => {
      const s = store.snapshot();
      return [...s.recipes, ...s.knowledge].filter((r) =>
        JSON.stringify(r).toLowerCase().includes(query.toLowerCase()),
      );
    }),
);
server.registerTool("get_blueprint", { inputSchema: { id } }, ({ id }) =>
  result(() => store.getBlueprint(id)),
);
server.registerTool(
  "calculate_materials",
  {
    inputSchema: { id: id.optional() },
    description: "Lista de projetos com balanço ou balanço de um projeto",
  },
  ({ id }) =>
    result(() =>
      store
        .snapshot()
        .projects.filter((p) => !id || p.id === id)
        .map(({ id, name, balance }) => ({ id, name, balance })),
    ),
);
if (process.argv.includes("--write")) {
  server.registerTool(
    "create_blueprint",
    {
      inputSchema: {
        revision,
        plan: project.omit({ id: true }),
        blocks: z.array(block).max(10000),
      },
    },
    ({ revision, plan, blocks }) =>
      result(
        () => store.save({ type: "project", value: plan }, revision, blocks).id,
      ),
  );
  server.registerTool(
    "update_inventory",
    { inputSchema: { revision, record: item } },
    ({ revision, record }) =>
      result(() => store.save({ type: "item", value: record }, revision).id),
  );
}
server.server.onclose = () => store.close();
await server.connect(new StdioServerTransport());
