import type { ToolCallLog } from "@openclaw/shared";

export interface ToolContext {
  jobId: string;
  stepName: string;
}

export interface ToolAdapter<I, O> {
  name: string;
  provider: string;
  execute(input: I, ctx: ToolContext): Promise<{ output: O; log: ToolCallLog }>;
}
