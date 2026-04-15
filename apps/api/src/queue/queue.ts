import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { env } from "../config/env.js";

const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });

export const ciQueue = new Queue<{ jobId: string; companyName: string; region?: string }>("ci-jobs", {
  connection
});
