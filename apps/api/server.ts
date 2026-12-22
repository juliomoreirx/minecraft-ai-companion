import { createApp } from "./app.ts";
const port = Number(process.env.COMPANION_PORT ?? 4317);
const app = createApp(undefined, port);
console.log(await app.listen({ host: "127.0.0.1", port }));
for (const signal of ["SIGTERM", "SIGINT"] as const)
  process.once(signal, () => void app.close());
