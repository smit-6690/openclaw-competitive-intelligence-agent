import OpenAI from "openai";
import { env } from "../config/env.js";
import type { LLMProvider } from "./llm-provider.js";

export class OpenAIProvider implements LLMProvider {
  public readonly name = "openai";
  private readonly client: OpenAI;

  constructor() {
    if (!env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is required when LLM_PROVIDER=openai");
    }
    this.client = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  }

  async complete(prompt: string, systemPrompt?: string): Promise<string> {
    const response = await this.client.responses.create({
      model: env.OPENAI_MODEL,
      input: [
        ...(systemPrompt ? [{ role: "system" as const, content: systemPrompt }] : []),
        { role: "user" as const, content: prompt }
      ]
    });

    return response.output_text;
  }
}
