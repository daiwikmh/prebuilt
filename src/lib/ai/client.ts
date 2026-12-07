import OpenAI from "openai";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmReply {
  content: string;
  reasoning?: string;
}

export interface LlmClient {
  chat(messages: ChatMessage[]): Promise<LlmReply>;
}

export class LlmNotConfigured extends Error {}

export function createLlmClient(env: NodeJS.ProcessEnv = process.env): LlmClient {
  const apiKey = env.LLM_API_KEY;
  if (!apiKey) throw new LlmNotConfigured("LLM_API_KEY is not configured");
  const model = env.LLM_MODEL || "openai/gpt-oss-20b";
  const openai = new OpenAI({
    apiKey,
    baseURL: env.LLM_BASE_URL || "https://integrate.api.nvidia.com/v1",
    timeout: 50_000,
    maxRetries: 0,
  });
  return {
    async chat(messages) {
      const response = await openai.chat.completions.create({
        model,
        messages,
        temperature: 0.2,
        response_format: { type: "json_object" },
      });
      const message = response.choices[0]?.message as
        | { content?: string | null; reasoning_content?: string | null }
        | undefined;
      return {
        content: message?.content ?? "",
        reasoning: message?.reasoning_content ?? undefined,
      };
    },
  };
}
