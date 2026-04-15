import { z } from "zod";

export const companyRequestSchema = z.object({
  companyName: z.string().min(2),
  region: z.string().min(2).optional()
});

export const competitorSchema = z.object({
  name: z.string(),
  rationale: z.string(),
  confidence: z.number().min(0).max(1)
});

export const signalSchema = z.object({
  type: z.enum(["news", "launch", "hiring", "pricing", "messaging"]),
  title: z.string(),
  summary: z.string(),
  sourceUrl: z.string().url().optional(),
  occurredAt: z.string()
});

export const messagingSummarySchema = z.object({
  targetAudience: z.array(z.string()),
  valueProps: z.array(z.string()),
  differentiation: z.array(z.string()),
  weaknesses: z.array(z.string())
});

export const opportunityRiskSchema = z.object({
  opportunities: z.array(z.string()),
  risks: z.array(z.string())
});

export const finalReportSchema = z.object({
  company: z.string(),
  region: z.string().optional(),
  generatedAt: z.string(),
  topCompetitors: z.array(competitorSchema),
  recentSignals: z.array(signalSchema),
  messagingSummary: messagingSummarySchema,
  assessment: opportunityRiskSchema,
  markdown: z.string()
});

export type CompanyRequest = z.infer<typeof companyRequestSchema>;
export type Competitor = z.infer<typeof competitorSchema>;
export type Signal = z.infer<typeof signalSchema>;
export type MessagingSummary = z.infer<typeof messagingSummarySchema>;
export type OpportunityRisk = z.infer<typeof opportunityRiskSchema>;
export type FinalReport = z.infer<typeof finalReportSchema>;

export type AgentStepName =
  | "planner"
  | "research"
  | "signal"
  | "analyst"
  | "writer"
  | "reviewer";

export interface StepResult<T> {
  step: AgentStepName;
  payload: T;
  toolCalls: ToolCallLog[];
}

export interface ToolCallLog {
  tool: string;
  provider: string;
  input: unknown;
  output: unknown;
  startedAt: string;
  endedAt: string;
  status: "success" | "error";
  errorMessage?: string;
}
