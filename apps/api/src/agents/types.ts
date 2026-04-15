import type { AgentStepName, CompanyRequest, Competitor, FinalReport, Signal } from "@openclaw/shared";

export interface RunState {
  request: CompanyRequest;
  plan?: {
    steps: AgentStepName[];
  };
  competitors?: Competitor[];
  signals?: Signal[];
  analysis?: {
    messagingSummary: {
      targetAudience: string[];
      valueProps: string[];
      differentiation: string[];
      weaknesses: string[];
    };
    opportunities: string[];
    risks: string[];
  };
  report?: FinalReport;
  reviewer?: {
    approved: boolean;
    notes: string;
  };
}
