import { describe, it, expect, vi, beforeEach } from "vitest";
import { createNativTools } from "../src/tools.js";

vi.mock("nativ-sdk", async (original) => {
  const mockClient = {
    translate: vi.fn(),
    translateBatch: vi.fn(),
    searchTm: vi.fn(),
    addTmEntry: vi.fn(),
    getLanguages: vi.fn(),
    getStyleGuides: vi.fn(),
    getBrandVoice: vi.fn(),
    getTmStats: vi.fn(),
  };

  return {
    ...(await original<typeof import("nativ-sdk")>()),
    Nativ: vi.fn(() => mockClient),
    __mockClient: mockClient,
  };
});

import { InsufficientCreditsError, Nativ } from "nativ-sdk";

function getMockClient() {
  return (Nativ as unknown as ReturnType<typeof vi.fn>).mock.results[0]
    .value as any;
}

describe("createNativTools", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns an object with all expected tool keys", () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    expect(Object.keys(tools).sort()).toEqual([
      "nativ_add_translation_memory",
      "nativ_get_brand_voice",
      "nativ_get_languages",
      "nativ_get_style_guides",
      "nativ_get_tm_stats",
      "nativ_search_translation_memory",
      "nativ_translate",
      "nativ_translate_batch",
    ]);
  });

  it("each tool has a description, arguments and execute", () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    for (const [name, t] of Object.entries(tools)) {
      expect(t.description, `${name} missing description`).toBeTruthy();
      expect(t.inputSchema, `${name} missing arguments`).toBeTruthy();
      expect(t.parameters, `${name} missing arguments for AI SDK 4`).toBe(t.inputSchema);
      expect(t.execute, `${name} missing execute`).toBeTypeOf("function");
    }
  });

  it("nativ_translate calls client.translate and returns expected shape", async () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    const mock = getMockClient();
    mock.translate.mockResolvedValue({
      translatedText: "Bonjour le monde",
      rationale: "Standard greeting",
      backtranslation: undefined,
      tmMatch: { score: 85, matchType: "fuzzy", topMatches: [] },
      metadata: { wordCount: 2, cost: 0.01 },
    });

    const result = await tools.nativ_translate.execute(
      { text: "Hello world", targetLanguage: "French" },
      { toolCallId: "tc1", messages: [] },
    );

    expect(mock.translate).toHaveBeenCalledWith("Hello world", "French", {
      targetLanguageCode: undefined,
      sourceLanguage: undefined,
      sourceLanguageCode: undefined,
      context: undefined,
      glossary: undefined,
      formality: undefined,
      maxCharacters: undefined,
      backtranslate: undefined,
      includeTmInfo: true,
      includeRationale: true,
    });

    expect(result).toEqual({
      translatedText: "Bonjour le monde",
      rationale: "Standard greeting",
      backtranslation: undefined,
      tmMatch: { score: 85, matchType: "fuzzy" },
      metadata: { wordCount: 2, cost: 0.01 },
    });
  });

  it("nativ_translate_batch calls client.translateBatch", async () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    const mock = getMockClient();
    mock.translateBatch.mockResolvedValue([
      { translatedText: "Bonjour" },
      { translatedText: "Au revoir" },
    ]);

    const result = await tools.nativ_translate_batch.execute(
      { texts: ["Hello", "Goodbye"], targetLanguage: "French" },
      { toolCallId: "tc2", messages: [] },
    );

    expect(mock.translateBatch).toHaveBeenCalledWith(
      ["Hello", "Goodbye"],
      "French",
      expect.objectContaining({ sharedContext: true }),
    );
    expect(result).toEqual([
      { original: "Hello", translatedText: "Bonjour" },
      { original: "Goodbye", translatedText: "Au revoir" },
    ]);
  });

  it("tells the model what to do when a call fails", async () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    getMockClient().translate.mockRejectedValue(
      new InsufficientCreditsError("Insufficient credits", { statusCode: 402 }),
    );
    const call = tools.nativ_translate.execute({ text: "Hello", targetLanguage: "French" });
    await expect(call).rejects.toBeInstanceOf(InsufficientCreditsError);
    await expect(call).rejects.toThrow(/^Insufficient credits\. .*dashboard\.usenativ\.com/);
  });

  it("nativ_search_translation_memory calls client.searchTm", async () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    const mock = getMockClient();
    mock.searchTm.mockResolvedValue([
      {
        tmId: "1",
        score: 95,
        matchType: "exact",
        sourceText: "Hello",
        targetText: "Bonjour",
        informationSource: "manual",
      },
    ]);

    const result = await tools.nativ_search_translation_memory.execute(
      { query: "Hello" },
      { toolCallId: "tc3", messages: [] },
    );

    expect(result).toEqual([
      {
        score: 95,
        matchType: "exact",
        sourceText: "Hello",
        targetText: "Bonjour",
      },
    ]);
  });

  it("nativ_add_translation_memory calls client.addTmEntry", async () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    const mock = getMockClient();
    mock.addTmEntry.mockResolvedValue({
      id: "tm-123",
      sourceText: "Hello",
      targetText: "Hola",
      sourceLanguageCode: "en",
      targetLanguageCode: "es",
      informationSource: "manual",
      enabled: true,
      priority: 50,
    });

    const result = await tools.nativ_add_translation_memory.execute(
      {
        sourceText: "Hello",
        targetText: "Hola",
        sourceLanguageCode: "en",
        targetLanguageCode: "es",
      },
      { toolCallId: "tc4", messages: [] },
    );

    expect(result).toEqual({
      id: "tm-123",
      sourceText: "Hello",
      targetText: "Hola",
      sourceLanguageCode: "en",
      targetLanguageCode: "es",
    });
  });

  it("nativ_get_languages calls client.getLanguages", async () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    const mock = getMockClient();
    mock.getLanguages.mockResolvedValue([
      {
        id: 1,
        language: "French",
        languageCode: "fr",
        formality: "formal",
        customStyle: undefined,
      },
    ]);

    const result = await tools.nativ_get_languages.execute(
      {},
      { toolCallId: "tc5", messages: [] },
    );

    expect(result).toEqual([
      {
        language: "French",
        languageCode: "fr",
        formality: "formal",
        customStyle: undefined,
      },
    ]);
  });

  it("nativ_get_style_guides calls client.getStyleGuides", async () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    const mock = getMockClient();
    mock.getStyleGuides.mockResolvedValue([
      {
        id: "sg-1",
        title: "Marketing",
        content: "Be playful",
        isEnabled: true,
      },
    ]);

    const result = await tools.nativ_get_style_guides.execute(
      {},
      { toolCallId: "tc6", messages: [] },
    );

    expect(result).toEqual([
      { id: "sg-1", title: "Marketing", content: "Be playful", isEnabled: true },
    ]);
  });

  it("nativ_get_brand_voice calls client.getBrandVoice", async () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    const mock = getMockClient();
    mock.getBrandVoice.mockResolvedValue({
      exists: true,
      prompt: "Friendly and approachable",
    });

    const result = await tools.nativ_get_brand_voice.execute(
      {},
      { toolCallId: "tc7", messages: [] },
    );

    expect(result).toEqual({
      exists: true,
      prompt: "Friendly and approachable",
    });
  });

  it("nativ_get_tm_stats calls client.getTmStats", async () => {
    const tools = createNativTools({ apiKey: "nativ_test" });
    const mock = getMockClient();
    mock.getTmStats.mockResolvedValue({
      total: 500,
      enabled: 480,
      disabled: 20,
      bySource: { manual: { en: 300 } },
    });

    const result = await tools.nativ_get_tm_stats.execute(
      {},
      { toolCallId: "tc8", messages: [] },
    );

    expect(result).toEqual({
      total: 500,
      enabled: 480,
      disabled: 20,
      bySource: { manual: { en: 300 } },
    });
  });

  it("passes NativOptions to the client constructor", () => {
    createNativTools({
      apiKey: "nativ_custom",
      baseUrl: "https://custom.api.com",
      timeout: 5000,
    });

    expect(Nativ).toHaveBeenCalledWith({
      apiKey: "nativ_custom",
      baseUrl: "https://custom.api.com",
      timeout: 5000,
    });
  });
});
