import { createApp } from "../apps/api/app.ts";
const app = createApp(":memory:", 4328);
await app.listen({ port: 4328, host: "127.0.0.1" });
process.on("SIGTERM", async () => {
  await app.close();
});
