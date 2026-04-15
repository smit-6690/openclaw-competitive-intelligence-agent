import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { companyRequestSchema } from "@openclaw/shared";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { runWorkflow } from "../agents/orchestrator.js";

const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });

const worker = new Worker(
  "ci-jobs",
  async (job) => {
    const request = companyRequestSchema.parse({
      companyName: job.data.companyName,
      region: job.data.region
    });
    await runWorkflow(job.data.jobId, request);
  },
  {
    connection,
    concurrency: 3
  }
);

worker.on("failed", (job, err) => {
  logger.error({ jobId: job?.id, err }, "Queue job failed");
});

worker.on("completed", (job) => {
  logger.info({ jobId: job.id }, "Queue job completed");
});

logger.info("CI worker started");
