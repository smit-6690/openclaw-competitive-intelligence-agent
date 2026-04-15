import type { ToolAdapter, ToolContext } from "./types.js";
import type { ToolCallLog } from "@openclaw/shared";
import { env } from "../config/env.js";

interface SearchInput {
  query: string;
}

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export class SearchTool implements ToolAdapter<SearchInput, SearchResult[]> {
  name = "search";
  provider: string;

  constructor(provider: "tavily" | "serpapi") {
    this.provider = provider;
  }

  private cleanText(text: string): string {
    return text
      .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
      .replace(/\[[^\]]+\]\([^)]+\)/g, " ")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/[#*`>_]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 420);
  }

  private async searchTavily(query: string): Promise<SearchResult[]> {
    if (!env.TAVILY_API_KEY) {
      return [];
    }

    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        api_key: env.TAVILY_API_KEY,
        query,
        search_depth: "basic",
        max_results: 5
      })
    });

    if (!response.ok) {
      throw new Error(`Tavily request failed with status ${response.status}`);
    }

    const data = (await response.json()) as {
      results?: Array<{ title?: string; url?: string; content?: string }>;
    };

    return (data.results ?? [])
      .filter((item) => item.title && item.url)
      .map((item) => ({
        title: this.cleanText(item.title as string),
        url: item.url as string,
        snippet: this.cleanText(item.content ?? "")
      }))
      .filter((item) => item.title.length > 0);
  }

  private async searchSerpApi(query: string): Promise<SearchResult[]> {
    if (!env.SERPAPI_API_KEY) {
      return [];
    }

    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("q", query);
    url.searchParams.set("api_key", env.SERPAPI_API_KEY);
    url.searchParams.set("num", "5");

    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error(`SerpAPI request failed with status ${response.status}`);
    }

    const data = (await response.json()) as {
      organic_results?: Array<{ title?: string; link?: string; snippet?: string }>;
    };

    return (data.organic_results ?? [])
      .filter((item) => item.title && item.link)
      .map((item) => ({
        title: this.cleanText(item.title as string),
        url: item.link as string,
        snippet: this.cleanText(item.snippet ?? "")
      }))
      .filter((item) => item.title.length > 0);
  }

  async execute(input: SearchInput, _ctx: ToolContext) {
    const startedAt = new Date();
    let output: SearchResult[] = [];
    let status: ToolCallLog["status"] = "success";
    let errorMessage: string | undefined;

    try {
      output =
        this.provider === "serpapi"
          ? await this.searchSerpApi(input.query)
          : await this.searchTavily(input.query);
    } catch (error) {
      status = "error";
      errorMessage = error instanceof Error ? error.message : "Unknown search error";
    }

    if (output.length === 0) {
      if (this.provider === "tavily" && !env.TAVILY_API_KEY) {
        status = "error";
        errorMessage = "TAVILY_API_KEY is missing. Using fallback search result.";
      } else if (this.provider === "serpapi" && !env.SERPAPI_API_KEY) {
        status = "error";
        errorMessage = "SERPAPI_API_KEY is missing. Using fallback search result.";
      }

      // Keep free mode functional even without external API keys.
      output = [
        {
          title: `${input.query} - public signal`,
          url: "https://example.com/signal",
          snippet: "Fallback search result. Add Tavily/SerpAPI key for live web data."
        }
      ];
    }

    const endedAt = new Date();
    const log: ToolCallLog = {
      tool: this.name,
      provider: this.provider,
      input,
      output,
      startedAt: startedAt.toISOString(),
      endedAt: endedAt.toISOString(),
      status,
      errorMessage
    };
    return {
      output,
      log
    };
  }
}
