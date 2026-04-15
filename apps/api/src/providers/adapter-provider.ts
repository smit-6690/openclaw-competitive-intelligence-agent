import type { LLMProvider } from "./llm-provider.js";

export class AdapterProvider implements LLMProvider {
  public readonly name: string;

  constructor(name = "adapter") {
    this.name = name;
  }

  async complete(prompt: string): Promise<string> {
    return `Adapter provider stub response for: ${prompt.slice(0, 80)}`;
  }
}
