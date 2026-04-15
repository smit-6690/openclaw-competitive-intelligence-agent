import Fastify from "fastify";
import cors from "@fastify/cors";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { registerJobRoutes } from "./routes/jobs.js";

const app = Fastify({ logger: true });

await app.register(cors, { origin: true });
await app.register(registerJobRoutes, { prefix: "/api" });

app.get("/health", async () => ({ ok: true }));

app.listen({ host: "0.0.0.0", port: env.PORT }).then(() => {
  logger.info({ port: env.PORT }, "API server started");
});
