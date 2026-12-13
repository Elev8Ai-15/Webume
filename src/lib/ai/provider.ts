import "server-only";
import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";

// Stay with the selected processor. Never silently send a resume to another vendor.
export function aiProvider() {
  const choice = process.env.CAREERORY_AI_PROVIDER ?? "anthropic";
  if (choice === "anthropic" && process.env.ANTHROPIC_API_KEY)
    return "Anthropic";
  if (choice === "openai" && process.env.OPENAI_API_KEY) return "OpenAI";
  return null;
}

export function modelSettings() {
  const provider = aiProvider();
  if (!provider) throw new Error("AI provider not configured");
  const override = process.env.CAREERORY_AI_MODEL?.trim();
  return {
    model:
      provider === "OpenAI"
        ? openai.responses(override || "gpt-6.2-sol")
        : anthropic(override || "claude-sonnet-5-5"),
    ...(provider === "OpenAI" && {
      providerOptions: { openai: { store: false } },
    }),
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(55000),
  };
}
