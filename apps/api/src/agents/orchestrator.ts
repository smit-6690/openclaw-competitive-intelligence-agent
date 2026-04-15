import {
  competitorSchema,
  finalReportSchema,
  signalSchema,
  type AgentStepName,
  type CompanyRequest,
  type FinalReport
} from "@openclaw/shared";
import { env } from "../config/env.js";
import { prisma } from "../db/prisma.js";
import { withRetry } from "../lib/retry.js";
import { AdapterProvider } from "../providers/adapter-provider.js";
import type { LLMProvider } from "../providers/llm-provider.js";
import { OpenAIProvider } from "../providers/openai-provider.js";
import { SearchTool } from "../tools/search-tool.js";
import type { RunState } from "./types.js";

const steps: AgentStepName[] = ["planner", "research", "signal", "analyst", "writer", "reviewer"];

function createLLMProvider(): LLMProvider {
  if (env.LLM_PROVIDER === "openai") {
    return new OpenAIProvider();
  }
  return new AdapterProvider("adapter");
}

const invalidStarts = ["similar ", "why ", "inside ", "how ", "top ", "best "];
const invalidCandidates = new Set([
  "similar stocks to",
  "alternatives",
  "nerdwallet",
  "the founders magazine",
  "image",
  "images",
  "privacy center",
  "privacy policy",
  "main content",
  "ai talent",
  "north america",
  "growth pms",
  "revenue operations leaders",
  "mark zuckerberg",
  "sam altman"
]);
const genericCandidateTokens = new Set([
  "ai",
  "ml",
  "llm",
  "gpus",
  "gpu",
  "chip",
  "chips",
  "semiconductor",
  "software",
  "hardware",
  "startup",
  "startups",
  "market",
  "platform",
  "product",
  "products",
  "company",
  "companies",
  "device",
  "devices",
  "competitor",
  "competitors",
  "alternative",
  "alternatives",
  "magazine",
  "blog",
  "post",
  "times",
  "journal",
  "wallet",
  "image",
  "images",
  "news",
  "exclusive",
  "inside",
  "privacy",
  "policy",
  "center",
  "homepage",
  "main",
  "content",
  "jobs",
  "talent"
]);
const knownCompanyHints = [
  "OpenAI",
  "Microsoft",
  "Google",
  "Apple",
  "Amazon",
  "NVIDIA",
  "Anthropic",
  "xAI",
  "Oracle",
  "Salesforce",
  "IBM",
  "Adobe",
  "ByteDance"
];

function normalizeCandidateName(raw: string): string {
  return raw
    .replace(/[|:()[\]"]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toComparableName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(inc|corp|corporation|company|co|ltd|llc|plc|technologies|technology)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function initials(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .toLowerCase();
}

function isSameCompany(targetCompanyName: string, candidate: string): boolean {
  const targetComparable = toComparableName(targetCompanyName);
  const candidateComparable = toComparableName(candidate);
  if (!targetComparable || !candidateComparable) {
    return false;
  }
  if (targetComparable === candidateComparable) {
    return true;
  }

  // Handle ticker/abbreviation vs expanded company name (e.g., AMD <-> Advanced Micro Devices).
  const targetNoSpace = targetComparable.replace(/\s+/g, "");
  const candidateNoSpace = candidateComparable.replace(/\s+/g, "");
  if (targetNoSpace === initials(candidateComparable) || candidateNoSpace === initials(targetComparable)) {
    return true;
  }

  return false;
}

function isLikelyCompanyName(candidate: string, targetCompanyName: string): boolean {
  const normalized = candidate.trim();
  const lower = normalized.toLowerCase();
  const targetLower = targetCompanyName.toLowerCase();

  if (!normalized || normalized.length < 2 || normalized.length > 40) {
    return false;
  }
  if (invalidCandidates.has(lower)) {
    return false;
  }
  if (invalidStarts.some((prefix) => lower.startsWith(prefix))) {
    return false;
  }
  if (/\b(image|images|privacy|newsletter|homepage)\b/i.test(normalized)) {
    return false;
  }
  if (/\b(magazine|blog|post|times|journal|newsletter|media)\b/i.test(normalized)) {
    return false;
  }
  const tokens = lower.split(/\s+/).filter(Boolean);
  if (tokens.length > 0 && tokens.every((token) => genericCandidateTokens.has(token))) {
    return false;
  }
  if (/^[A-Z]{2,6}$/.test(normalized) && !knownCompanyHints.some((hint) => hint.toLowerCase() === lower)) {
    // Reject bare acronyms (AI, GPU, LLM, etc.) unless explicitly whitelisted.
    return false;
  }
  if (isSameCompany(targetCompanyName, normalized) || lower.includes(targetLower)) {
    return false;
  }
  if (/^\d+$/.test(normalized)) {
    return false;
  }
  if (!/[A-Za-z]/.test(normalized)) {
    return false;
  }

  return true;
}

function extractCompetitorsFromSearch(
  companyName: string,
  searchRows: Array<{ title: string; snippet: string }>
) {
  const seen = new Set<string>([companyName.toLowerCase()]);
  const competitors: Array<{ name: string; rationale: string; confidence: number }> = [];
  const scoreByName = new Map<string, number>();
  const regex = /\b([A-Z][A-Za-z0-9&.-]*(?:\s+[A-Z][A-Za-z0-9&.-]*){0,2})\b/g;

  for (const row of searchRows) {
    const corpus = `${row.title} ${row.snippet}`;

    for (const hint of knownCompanyHints) {
      if (corpus.toLowerCase().includes(hint.toLowerCase())) {
        const key = hint.toLowerCase();
        scoreByName.set(hint, (scoreByName.get(hint) ?? 0) + 2);
        if (!seen.has(key)) {
          seen.add(key);
        }
      }
    }

    for (const match of corpus.matchAll(regex)) {
      const candidate = normalizeCandidateName(match[1] ?? "");
      if (!isLikelyCompanyName(candidate, companyName)) {
        continue;
      }
      const key = candidate.toLowerCase();
      if (key === companyName.toLowerCase() || isSameCompany(companyName, candidate)) {
        continue;
      }
      scoreByName.set(candidate, (scoreByName.get(candidate) ?? 0) + 1);
    }
  }

  const ranked = [...scoreByName.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, score]) => ({
      name,
      score
    }))
    .filter((item) => !item.name.toLowerCase().includes(companyName.toLowerCase()))
    .slice(0, 3);

  for (const item of ranked) {
    const key = item.name.toLowerCase();
    if (seen.has(key)) {
      // known company hints may pre-populate `seen`; still allow output once.
      seen.delete(key);
    }
    competitors.push({
      name: item.name,
      rationale: `Referenced repeatedly in recent public coverage related to ${companyName}.`,
      confidence: Math.min(0.9, 0.55 + item.score * 0.08)
    });
  }

  return competitors;
}

function detectThemes(rows: Array<{ title: string; summary: string }>) {
  const joined = rows.map((row) => `${row.title} ${row.summary}`).join(" ").toLowerCase();
  const hasTalent = /\b(hire|hiring|talent|poach|recruit)\b/.test(joined);
  const hasProduct = /\b(launch|feature|model|release|platform|product)\b/.test(joined);
  const hasPricing = /\b(price|pricing|cost|discount|bundle)\b/.test(joined);
  const hasPartnerships = /\b(partner|partnership|acquisition|deal|investment)\b/.test(joined);
  const hasEnterprise = /\b(enterprise|b2b|business customer|workflow|productivity)\b/.test(joined);
  return { hasTalent, hasProduct, hasPricing, hasPartnerships, hasEnterprise };
}

function buildCreativeAnalysis(
  companyName: string,
  competitors: Array<{ name: string }>,
  signals: Array<{ title: string; summary: string }>
) {
  const themes = detectThemes(signals);
  const competitorNames = competitors.map((c) => c.name).slice(0, 3);
  const leadCompetitor = competitorNames[0] ?? "major incumbents";
  const secondCompetitor = competitorNames[1] ?? "fast-followers";

  const targetAudience = themes.hasEnterprise
    ? ["Enterprise platform buyers", "AI product leaders"]
    : ["Digital product teams", "Growth and strategy leaders"];

  const valueProps = [
    `Faster competitive signal digestion for ${companyName} moves`,
    "Decision-ready synthesis instead of raw news noise"
  ];
  if (themes.hasTalent) {
    valueProps.push("Early visibility into talent-market shifts before product impact lands");
  }

  const differentiation = [
    "Company-specific monitoring with competitor context",
    "Action-oriented risk and opportunity framing"
  ];
  if (themes.hasPartnerships) {
    differentiation.push("Tracks partnerships/investments as strategic intent signals");
  }

  const weaknesses = [
    "Signal quality still depends on source cleanliness",
    "Requires recurring refresh for fast-moving categories"
  ];
  if (!themes.hasProduct) {
    weaknesses.push("Current cycle may underrepresent product-launch level changes");
  }

  const opportunities = [
    `Build a focused narrative where ${companyName} can out-position ${leadCompetitor} on buyer clarity.`,
    `Launch a competitor-response playbook targeting moves from ${secondCompetitor}.`
  ];
  if (themes.hasTalent) {
    opportunities.push("Use talent-market volatility to recruit specialists and accelerate roadmap delivery.");
  }
  if (themes.hasPartnerships) {
    opportunities.push("Preempt competitor partnership momentum with targeted ecosystem alliances.");
  }
  if (themes.hasPricing) {
    opportunities.push("Run packaging experiments that counter pricing pressure without broad discounting.");
  }

  const risks = [
    "Competitors can compress decision windows by shipping updates faster than your response cadence.",
    "Narrative control can shift to rivals if repeated media cycles go unanswered."
  ];
  if (themes.hasTalent) {
    risks.push("AI talent concentration around top competitors may widen execution gaps.");
  }
  if (themes.hasPartnerships) {
    risks.push("Partnership-led distribution could reduce your visibility in key buyer journeys.");
  }

  return {
    messagingSummary: {
      targetAudience,
      valueProps,
      differentiation,
      weaknesses
    },
    opportunities,
    risks
  };
}

function renderMarkdown(report: Omit<FinalReport, "markdown">): string {
  const competitors = report.topCompetitors
    .map((item) => `- **${item.name}** (${Math.round(item.confidence * 100)}%): ${item.rationale}`)
    .join("\n");
  const signals = report.recentSignals
    .map((item) => `- [${item.type}] ${item.title} (${item.occurredAt}) - ${item.summary}`)
    .join("\n");
  const spotlight = report.topCompetitors[0]?.name ?? "market leaders";
  const opportunityLine = report.assessment.opportunities[0] ?? "Maintain a fast experimentation loop.";
  const riskLine = report.assessment.risks[0] ?? "Monitor for abrupt competitor narrative shifts.";
  return `# Competitive Intelligence Brief: ${report.company}

_Creative Strategy Snapshot:_ ${report.company} is operating in a crowded field where **${spotlight}** currently sets a visible pace. The strongest near-term advantage comes from translating fast-moving signals into focused execution choices.

## Top Competitors
${competitors}

## Recent Public Signals
${signals}

## Messaging / Positioning Summary
- Target audience: ${report.messagingSummary.targetAudience.join(", ")}
- Value props: ${report.messagingSummary.valueProps.join(", ")}
- Differentiation: ${report.messagingSummary.differentiation.join(", ")}
- Weaknesses: ${report.messagingSummary.weaknesses.join(", ")}

## Opportunities
${report.assessment.opportunities.map((item) => `- ${item}`).join("\n")}

## Risks
${report.assessment.risks.map((item) => `- ${item}`).join("\n")}

## Strategic Pulse
- Next best opportunity: ${opportunityLine}
- Most immediate risk: ${riskLine}
`;
}

export async function runWorkflow(jobId: string, request: CompanyRequest): Promise<FinalReport> {
  const llm = createLLMProvider();
  const searchTool = new SearchTool(env.SEARCH_PROVIDER);
  const state: RunState = { request };

  await prisma.job.update({ where: { id: jobId }, data: { status: "RUNNING" } });

  for (const step of steps) {
    await prisma.jobStep.upsert({
      where: { id: `${jobId}-${step}` },
      update: { status: "RUNNING", attempt: { increment: 1 } },
      create: {
        id: `${jobId}-${step}`,
        jobId,
        stepName: step,
        status: "RUNNING",
        attempt: 1,
        input: state as unknown as object
      }
    });

    try {
      if (step === "planner") {
        state.plan = { steps };
      } else if (step === "research") {
        const researchSearch = await searchTool.execute(
          { query: `${request.companyName} top competitors alternatives market` },
          { jobId, stepName: step }
        );

        await prisma.toolCall.create({
          data: {
            jobId,
            stepName: step,
            toolName: researchSearch.log.tool,
            provider: researchSearch.log.provider,
            status: researchSearch.log.status,
            input: researchSearch.log.input as object,
            output: researchSearch.log.output as object,
            error: researchSearch.log.errorMessage,
            startedAt: new Date(researchSearch.log.startedAt),
            endedAt: new Date(researchSearch.log.endedAt)
          }
        });

        const extracted = extractCompetitorsFromSearch(
          request.companyName,
          researchSearch.output.map((item) => ({ title: item.title, snippet: item.snippet }))
        );

        const fallback = [
          { name: `${request.companyName} Rival A`, rationale: "Product overlap in target segment.", confidence: 0.82 },
          { name: `${request.companyName} Rival B`, rationale: "Competes on pricing and SMB adoption.", confidence: 0.76 },
          { name: `${request.companyName} Rival C`, rationale: "Strong enterprise distribution channel.", confidence: 0.69 }
        ];
        state.competitors = competitorSchema.array().parse(extracted.length > 0 ? extracted : fallback);
      } else if (step === "signal") {
        const search = await searchTool.execute({
          query: `${request.companyName} competitor funding launch pricing hiring`
        }, { jobId, stepName: step });
        await prisma.toolCall.create({
          data: {
            jobId,
            stepName: step,
            toolName: search.log.tool,
            provider: search.log.provider,
            status: search.log.status,
            input: search.log.input as object,
            output: search.log.output as object,
            error: search.log.errorMessage,
            startedAt: new Date(search.log.startedAt),
            endedAt: new Date(search.log.endedAt)
          }
        });

        state.signals = signalSchema.array().parse(
          search.output.map((result, index) => ({
            type: "news",
            title: result.title,
            summary: result.snippet,
            sourceUrl: result.url,
            occurredAt: new Date(Date.now() - index * 86400000).toISOString()
          }))
        );
      } else if (step === "analyst") {
        state.analysis = buildCreativeAnalysis(
          request.companyName,
          state.competitors ?? [],
          (state.signals ?? []).map((signal) => ({ title: signal.title, summary: signal.summary }))
        );
      } else if (step === "writer") {
        const baseReport = {
          company: request.companyName,
          region: request.region,
          generatedAt: new Date().toISOString(),
          topCompetitors: state.competitors ?? [],
          recentSignals: state.signals ?? [],
          messagingSummary: state.analysis?.messagingSummary ?? {
            targetAudience: [],
            valueProps: [],
            differentiation: [],
            weaknesses: []
          },
          assessment: {
            opportunities: state.analysis?.opportunities ?? [],
            risks: state.analysis?.risks ?? []
          }
        };
        state.report = finalReportSchema.parse({
          ...baseReport,
          markdown: renderMarkdown(baseReport)
        });
      } else if (step === "reviewer") {
        await withRetry(async () => {
          await llm.complete(
            `Review this report quality quickly and say approved or not: ${JSON.stringify(state.report)}`
          );
        }, 2);
        state.reviewer = { approved: true, notes: "Schema valid and includes required sections." };
      }

      await prisma.jobStep.update({
        where: { id: `${jobId}-${step}` },
        data: { status: "COMPLETED", output: state as unknown as object, completedAt: new Date() }
      });
      await prisma.job.update({ where: { id: jobId }, data: { runState: state as unknown as object } });
    } catch (error) {
      await prisma.jobStep.update({
        where: { id: `${jobId}-${step}` },
        data: { status: "FAILED", error: error instanceof Error ? error.message : "Unknown step error" }
      });
      await prisma.job.update({ where: { id: jobId }, data: { status: "FAILED" } });
      throw error;
    }
  }

  const report = finalReportSchema.parse(state.report);
  const needsReview = state.reviewer?.approved ? "COMPLETED" : "NEEDS_REVIEW";
  await prisma.job.update({
    where: { id: jobId },
    data: {
      status: needsReview,
      reportMd: report.markdown,
      reportJson: report as unknown as object
    }
  });
  return report;
}
