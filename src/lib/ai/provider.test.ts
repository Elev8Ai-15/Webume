import { expect, it, vi, afterEach } from "vitest";
vi.mock("server-only", () => ({}));
import { aiProvider } from "./provider";
import { parseResumeWithAI } from "./parse-resume";
import { example } from "@/app/example/sample";
import { tailorResumeWithAI } from "./tailor-resume";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("never falls through to a different processor when a key is missing", () => {
  vi.stubEnv("CAREERORY_AI_PROVIDER", "openai");
  vi.stubEnv("OPENAI_API_KEY", "");
  vi.stubEnv("ANTHROPIC_API_KEY", "unit-test");
  expect(aiProvider()).toBeNull();
});

for (const provider of ["anthropic", "openai"]) {
  it(`serializes a PDF and parses a structured response with the ${provider} adapter`, async () => {
    vi.stubEnv("CAREERORY_AI_PROVIDER", provider);
    vi.stubEnv("ANTHROPIC_API_KEY", "placeholder");
    vi.stubEnv("OPENAI_API_KEY", "placeholder");
    vi.stubEnv("CAREERORY_AI_MODEL", "");
    const calls: string[] = [];
    const content = JSON.stringify(example);
    vi.stubGlobal("fetch", async (_url: unknown, init: RequestInit) => {
      calls.push(String(init.body));
      const input = JSON.parse(String(init.body));
      return Response.json(
        provider === "openai"
          ? {
              id: "resp_1",
              object: "response",
              status: "completed",
              created_at: 12345,
              model: input.model,
              output: [
                {
                  type: "message",
                  id: "msg_1",
                  role: "assistant",
                  status: "completed",
                  content: [
                    { type: "output_text", text: content, annotations: [] },
                  ],
                },
              ],
              usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
            }
          : {
              type: "message",
              role: "assistant",
              id: "msg_1",
              model: input.model,
              stop_reason: "end_turn",
              stop_sequence: null,
              content: [{ type: "text", text: content }],
              usage: { input_tokens: 1, output_tokens: 1 },
            },
      );
    });
    const result = await parseResumeWithAI({
      pdf: new TextEncoder().encode("%PDF-1.7"),
    });
    expect(result.experience[0].company).toBe("Bayline Market");
    expect(calls).toHaveLength(1);
    const body = JSON.parse(calls[0]);
    expect(calls[0]).toContain("application/pdf");
    if (provider === "openai") {
      expect(body.store).toBe(false);
      expect(body.text.format.type).toBe("json_schema");
      expect(body.text.format.schema.required.sort()).toEqual(
        Object.keys(body.text.format.schema.properties).sort(),
      );
    } else expect(body.output_config?.format?.type).toBe("json_schema");
  });
}
it("keeps personal contact fields out of tailoring requests and avoids retries", async () => {
  vi.stubEnv("CAREERORY_AI_PROVIDER", "anthropic");
  vi.stubEnv("ANTHROPIC_API_KEY", "placeholder");
  const post = vi.fn(async (_url: unknown, init: RequestInit) =>
    Response.json({ error: { message: String(init.method) } }, { status: 503 }),
  );
  vi.stubGlobal("fetch", post);
  await expect(
    tailorResumeWithAI(
      {
        ...example,
        basics: { ...example.basics, email: "private@example.test" },
      },
      "Manager",
      "Market",
      "Retail management experience required",
    ),
  ).rejects.toThrow();
  expect(post).toHaveBeenCalledTimes(1);
  expect(String(post.mock.calls[0][1].body)).not.toContain(
    "private@example.test",
  );
});
