import Fastify from "fastify";
import { join, extname } from "node:path";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ZodError } from "zod";
import { Conflict, request } from "../../packages/core/schema.ts";
import { openStore, dataPath } from "../../packages/database/store.ts";
import { loadOfficialCatalog } from "../../packages/knowledge/bedrock-import.ts";
import pkg from "../../package.json" with { type: "json" };
export function createApp(directory = dataPath, port = 4317, serve = true) {
  const app = Fastify({ bodyLimit: 131072, logger: false });
  const hosts = ["localhost", "127.0.0.1"].map((h) => h + ":" + port);
  app.addHook("onRequest", async (req, res) => {
    res
      .header(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; connect-src 'self'",
      )
      .header("X-Content-Type-Options", "nosniff")
      .header("Cache-Control", "no-store");
    if (
      !hosts.includes(req.headers.host ?? "") ||
      (req.headers.origin &&
        req.headers.origin !== "http://" + req.headers.host) ||
      req.headers["sec-fetch-site"] === "cross-site"
    )
      return res.code(403).send({ error: "Acesso apenas local." });
    if (
      req.method === "POST" &&
      req.headers["content-type"]?.split(";")[0] !== "application/json"
    )
      return res.code(415).send({ error: "Apenas JSON." });
  });
  app.setErrorHandler((err: Error & { statusCode?: number }, req, res) => {
    const code =
      err instanceof ZodError
        ? 400
        : err instanceof Conflict
          ? 409
          : (err.statusCode ?? 500);
    if (code >= 500) console.error("Falha interna", req.id, err.name);
    res
      .code(code)
      .send({
        error:
          err instanceof Conflict
            ? err.message
            : code === 400
              ? "Revise os campos, identificadores e quantidades."
              : code === 413
                ? "Limite de 128 KiB excedido."
                : "Operação indisponível.",
      });
  });
  for (const profile of ["demo", "local"]) {
    const store = openStore(
      directory === ":memory:"
        ? directory
        : join(directory, profile + ".sqlite"),
      profile === "demo",
    );
    app.addHook("onClose", async () => store.close());
    app.get("/api/" + profile, async () => store.snapshot());
    app.post("/api/" + profile, async (req) => {
      const body = request.parse(req.body);
      return store.save(body.command, body.revision).state;
    });
  }
  app.get("/api/catalog", async () => loadOfficialCatalog(directory));
  app.get("/api/versions", async () => ({
    app: pkg.version,
    ...pkg.dependencies,
    vite: pkg.devDependencies.vite,
    typescript: pkg.devDependencies.typescript,
  }));
  if (serve) {
    const root = fileURLToPath(new URL("../dashboard/dist/", import.meta.url));
    const types: Record<string, string> = {
      ".html": "text/html; charset=utf-8",
      ".js": "text/javascript",
      ".css": "text/css",
      ".woff2": "font/woff2",
      ".png": "image/png",
      ".svg": "image/svg+xml",
    };
    for (const path of [
      "index.html",
      ...readdirSync(join(root, "assets"))
        .filter((n) => /^[\w.-]+$/.test(n))
        .map((n) => "assets/" + n),
    ]) {
      const type = types[extname(path)];
      if (type) {
        const data = readFileSync(join(root, path));
        app.get(path === "index.html" ? "/" : "/" + path, async (_, res) =>
          res.type(type).send(data),
        );
      }
    }
  }
  return app;
}
