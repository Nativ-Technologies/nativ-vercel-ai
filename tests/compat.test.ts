import { describe, expect, it, vi } from "vitest";
import { generateText } from "ai";
import * as aiTest from "ai/test";

const translate = vi.fn();
vi.mock("nativ-sdk", async (original) => ({
  ...(await original<typeof import("nativ-sdk")>()),
  Nativ: vi.fn(function () { return { translate }; }),
}));

import { createNativTools } from "../src/tools.js";

/**
 * What the model is really told, through the installed AI SDK. A tool whose
 * arguments get lost still looks fine from the outside, so check the request.
 */
describe("with the installed AI SDK", () => {
  const mocks = aiTest as Record<string, any>;
  const Model = mocks.MockLanguageModelV4 ?? mocks.MockLanguageModelV3 ?? mocks.MockLanguageModelV2 ?? mocks.MockLanguageModelV1;

  it("tells the model every tool's arguments", async () => {
    let request: any;
    const model = new Model({
      doGenerate: async (options: any) => {
        request = options;
        return {
          text: "ok", rawCall: { rawPrompt: null, rawSettings: {} },
          content: [{ type: "text", text: "ok" }],
          finishReason: Model === mocks.MockLanguageModelV1 || Model === mocks.MockLanguageModelV2 ? "stop" : { unified: "stop", raw: "stop" },
          usage: { promptTokens: 1, completionTokens: 1, inputTokens: { total: 1 }, outputTokens: { total: 1 } },
          warnings: [],
        };
      },
    });
    await generateText({ model, tools: createNativTools({ apiKey: "nativ_test" }) as any, prompt: "Translate hello" });
    const tools: any[] = request.tools ?? request.mode?.tools;
    expect(tools).toHaveLength(8);
    const schema = (name: string) => {
      const found = tools.find((entry) => entry.name === name);
      return found.inputSchema ?? found.parameters;
    };
    expect(Object.keys(schema("nativ_translate").properties)).toContain("targetLanguage");
    expect(schema("nativ_translate").required).toEqual(["text", "targetLanguage"]);
    expect(schema("nativ_translate_batch").required).toEqual(["texts", "targetLanguage"]);
    expect(schema("nativ_add_translation_memory").required).toHaveLength(4);
    for (const entry of tools) expect(entry.description.length).toBeGreaterThan(60);
  });
});
