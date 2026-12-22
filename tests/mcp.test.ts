import { expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
it("negocia stdio, exercita nove ferramentas e restringe escritas", async () => {
  const dir = mkdtempSync(join(tmpdir(), "companion-mcp-"));
  try {
    for (const write of [false, true, false]) {
      const client = new Client({ name: "test", version: "1" });
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: ["packages/integrations/mcp.ts", ...(write ? ["--write"] : [])],
        env: { COMPANION_DATA: dir },
      });
      await client.connect(transport);
      try {
        const names = (await client.listTools()).tools.map((t) => t.name);
        expect(names).toHaveLength(write ? 9 : 7);
        expect(names.includes("update_inventory")).toBe(write);
        async function call(name: string, args = {}) {
          const out = await client.callTool({ name, arguments: args });
          expect(out.isError, JSON.stringify(out.content)).not.toBe(true);
          return JSON.parse((out.content as { text: string }[])[0].text);
        }
        const inv = await call("get_inventory");
        expect((await call("list_storage_containers"))[0].name).toBe("Mochila");
        expect(await call("get_survival_progress")).toEqual([]);
        expect(await call("recommend_next_objective")).toBeNull();
        expect(
          (await call("search_minecraft_knowledge", { query: "picareta" }))
            .length,
        ).toBeGreaterThan(0);
        if (write) {
          const key = "minecraft:stone";
          const id = await call("create_blueprint", {
            revision: 0,
            plan: {
              name: "Bloco",
              description: "",
              x: 1,
              y: 1,
              z: 1,
              style: "Livre",
              materials: [],
              tasks: [],
            },
            blocks: [{ key, x: 0, y: 0, z: 0, states: {} }],
          });
          expect((await call("get_blueprint", { id })).blocks[0].key).toBe(key);
          expect(
            (await call("calculate_materials", { id }))[0].balance[0].missing,
          ).toBe(1);
          await call("update_inventory", {
            revision: 1,
            record: {
              name: "Pedra",
              key,
              qty: 1,
              category: "Blocos",
              containerId: 1,
              origin: "Manual",
              reserved: 0,
            },
          });
        } else if (inv.revision) expect(inv.stock[0].missing).toBe(0);
      } finally {
        await client.close();
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 15000);
