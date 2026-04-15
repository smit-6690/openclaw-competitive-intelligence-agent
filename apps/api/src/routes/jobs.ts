import { companyRequestSchema } from "@openclaw/shared";
import { FastifyInstance } from "fastify";
import { prisma } from "../db/prisma.js";
import { ciQueue } from "../queue/queue.js";

export async function registerJobRoutes(app: FastifyInstance): Promise<void> {
  app.post("/jobs", async (request, reply) => {
    const body = companyRequestSchema.parse(request.body);
    const job = await prisma.job.create({
      data: {
        companyName: body.companyName,
        region: body.region,
        status: "PENDING"
      }
    });

    await ciQueue.add(
      "run-job",
      { jobId: job.id, companyName: body.companyName, region: body.region },
      { attempts: 3, backoff: { type: "exponential", delay: 1500 }, removeOnComplete: true }
    );

    return reply.code(202).send({ jobId: job.id, status: job.status });
  });

  app.get("/jobs", async () => {
    const jobs = await prisma.job.findMany({
      orderBy: { createdAt: "desc" },
      take: 50
    });
    return { jobs };
  });

  app.get("/jobs/:id", async (request, reply) => {
    const params = request.params as { id: string };
    const job = await prisma.job.findUnique({
      where: { id: params.id },
      include: { steps: true, toolCalls: true }
    });
    if (!job) {
      return reply.code(404).send({ message: "Job not found" });
    }
    return { job };
  });

  app.post("/jobs/:id/resume", async (request, reply) => {
    const params = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id: params.id } });
    if (!job) {
      return reply.code(404).send({ message: "Job not found" });
    }

    await prisma.job.update({ where: { id: params.id }, data: { status: "PENDING" } });
    await ciQueue.add("resume-job", { jobId: job.id, companyName: job.companyName, region: job.region ?? undefined });
    return { ok: true };
  });

  app.get("/jobs/:id/report.md", async (request, reply) => {
    const params = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id: params.id } });
    if (!job?.reportMd) {
      return reply.code(404).send({ message: "Report not ready" });
    }
    reply.type("text/markdown");
    return reply.send(job.reportMd);
  });

  app.get("/jobs/:id/report.json", async (request, reply) => {
    const params = request.params as { id: string };
    const job = await prisma.job.findUnique({ where: { id: params.id } });
    if (!job?.reportJson) {
      return reply.code(404).send({ message: "Report not ready" });
    }
    return job.reportJson;
  });
}
