import { chromium } from "playwright";
import type { ToolCallLog } from "@openclaw/shared";
import type { ToolAdapter, ToolContext } from "./types.js";

interface BrowserInput {
  url: string;
}

interface BrowserOutput {
  url: string;
  title: string;
  excerpt: string;
}

export class BrowserTool implements ToolAdapter<BrowserInput, BrowserOutput> {
  name = "browser";
  provider = "playwright";

  async execute(input: BrowserInput, _ctx: ToolContext) {
    const startedAt = new Date();
    let browserTitle = "";
    try {
      const browser = await chromium.launch({ headless: true });
      const page = await browser.newPage();
      await page.goto(input.url, { waitUntil: "domcontentloaded" });
      browserTitle = await page.title();
      const bodyText = await page.locator("body").innerText();
      await browser.close();

      const output = {
        url: input.url,
        title: browserTitle,
        excerpt: bodyText.slice(0, 300)
      };

      const log: ToolCallLog = {
        tool: this.name,
        provider: this.provider,
        input,
        output,
        startedAt: startedAt.toISOString(),
        endedAt: new Date().toISOString(),
        status: "success"
      };
      return {
        output,
        log
      };
    } catch (error) {
      const log: ToolCallLog = {
        tool: this.name,
        provider: this.provider,
        input,
        output: {},
        startedAt: startedAt.toISOString(),
        endedAt: new Date().toISOString(),
        status: "error",
        errorMessage: error instanceof Error ? error.message : "Unknown browser error"
      };
      return {
        output: {
          url: input.url,
          title: browserTitle || "Unavailable",
          excerpt: "Browser extraction failed."
        },
        log
      };
    }
  }
}
