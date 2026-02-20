import { tool } from "ai";
import { z } from "zod";
import { Nativ } from "nativ-sdk";
import type { NativOptions } from "nativ-sdk";

/**
 * Create all Nativ localization tools for the Vercel AI SDK.
 *
 * Returns an object keyed by tool name, ready to pass to
 * `generateText({ tools })` or `streamText({ tools })`.
 */
export function createNativTools(options?: NativOptions) {
  const client = new Nativ(options);

  return {
    nativ_translate: tool({
      description:
        "Translate text into a target language using Nativ's AI localization engine. " +
        "Automatically applies the team's translation memory, brand voice, and style guides. " +
        "Returns the translated text along with TM match info and rationale.",
      parameters: z.object({
        text: z.string().describe("The text to translate"),
        targetLanguage: z
          .string()
          .describe('Target language name, e.g. "French", "German", "Japanese"'),
        targetLanguageCode: z
          .string()
          .optional()
          .describe('Optional ISO code, e.g. "fr", "de", "ja"'),
        sourceLanguage: z
          .string()
          .optional()
          .describe("Source language name (defaults to English)"),
        sourceLanguageCode: z
          .string()
          .optional()
          .describe('Source language code (defaults to "en")'),
        context: z
          .string()
          .optional()
          .describe("Optional context to guide translation quality"),
        glossary: z
          .string()
          .optional()
          .describe("Optional inline glossary as CSV"),
        formality: z
          .enum(["very_informal", "informal", "neutral", "formal", "very_formal"])
          .optional()
          .describe("Tone override"),
        maxCharacters: z
          .number()
          .optional()
          .describe("Strict character limit for the output"),
        backtranslate: z
          .boolean()
          .optional()
          .describe("If true, also returns a back-translation to verify intent"),
      }),
      execute: async ({
        text,
        targetLanguage,
        targetLanguageCode,
        sourceLanguage,
        sourceLanguageCode,
        context,
        glossary,
        formality,
        maxCharacters,
        backtranslate,
      }) => {
        const result = await client.translate(text, targetLanguage, {
          targetLanguageCode,
          sourceLanguage,
          sourceLanguageCode,
          context,
          glossary,
          formality,
          maxCharacters,
          backtranslate,
          includeTmInfo: true,
          includeRationale: true,
        });

        return {
          translatedText: result.translatedText,
          rationale: result.rationale,
          backtranslation: result.backtranslation,
          tmMatch: result.tmMatch
            ? {
                score: result.tmMatch.score,
                matchType: result.tmMatch.matchType,
              }
            : undefined,
          metadata: result.metadata,
        };
      },
    }),

    nativ_translate_batch: tool({
      description:
        "Translate multiple texts to the same target language in one call. " +
        "Useful for localizing lists of UI strings, menu items, or i18n files.",
      parameters: z.object({
        texts: z.array(z.string()).describe("List of texts to translate"),
        targetLanguage: z
          .string()
          .describe('Target language name, e.g. "French"'),
        targetLanguageCode: z
          .string()
          .optional()
          .describe("Optional ISO language code"),
        sourceLanguage: z.string().optional().describe("Source language name"),
        sourceLanguageCode: z.string().optional().describe("Source language code"),
        context: z.string().optional().describe("Context for all translations"),
        formality: z
          .enum(["very_informal", "informal", "neutral", "formal", "very_formal"])
          .optional()
          .describe("Tone override for all translations"),
      }),
      execute: async ({
        texts,
        targetLanguage,
        targetLanguageCode,
        sourceLanguage,
        sourceLanguageCode,
        context,
        formality,
      }) => {
        const results = await client.translateBatch(texts, targetLanguage, {
          targetLanguageCode,
          sourceLanguage,
          sourceLanguageCode,
          context,
          formality,
        });

        return results.map((r, i) => ({
          original: texts[i],
          translatedText: r.translatedText,
        }));
      },
    }),

    nativ_search_translation_memory: tool({
      description:
        "Search the translation memory for existing translations. " +
        "Use this to check if translations already exist before creating new ones, " +
        "or to find reference translations for consistency.",
      parameters: z.object({
        query: z.string().describe("Text to search for"),
        sourceLanguageCode: z
          .string()
          .optional()
          .describe('Source language code (default "en")'),
        targetLanguageCode: z
          .string()
          .optional()
          .describe("Target language code to filter results"),
        minScore: z
          .number()
          .optional()
          .describe("Minimum fuzzy match score (0-100)"),
        limit: z
          .number()
          .optional()
          .describe("Maximum number of results (default 10)"),
      }),
      execute: async ({
        query,
        sourceLanguageCode,
        targetLanguageCode,
        minScore,
        limit,
      }) => {
        const matches = await client.searchTm(query, {
          sourceLanguageCode,
          targetLanguageCode,
          minScore,
          limit,
        });

        return matches.map((m) => ({
          score: m.score,
          matchType: m.matchType,
          sourceText: m.sourceText,
          targetText: m.targetText,
        }));
      },
    }),

    nativ_add_translation_memory: tool({
      description:
        "Add an entry to the translation memory so it is reused in future translations.",
      parameters: z.object({
        sourceText: z.string().describe("The original text"),
        targetText: z.string().describe("The approved translation"),
        sourceLanguageCode: z.string().describe('Source language code, e.g. "en"'),
        targetLanguageCode: z
          .string()
          .describe('Target language code, e.g. "fr"'),
        name: z
          .string()
          .optional()
          .describe("Optional label for this entry"),
      }),
      execute: async ({
        sourceText,
        targetText,
        sourceLanguageCode,
        targetLanguageCode,
        name,
      }) => {
        const entry = await client.addTmEntry(
          sourceText,
          targetText,
          sourceLanguageCode,
          targetLanguageCode,
          { name },
        );

        return {
          id: entry.id,
          sourceText: entry.sourceText,
          targetText: entry.targetText,
          sourceLanguageCode: entry.sourceLanguageCode,
          targetLanguageCode: entry.targetLanguageCode,
        };
      },
    }),

    nativ_get_languages: tool({
      description:
        "Get all languages configured in the Nativ workspace, " +
        "including formality settings and custom style directives.",
      parameters: z.object({}),
      execute: async () => {
        const languages = await client.getLanguages();
        return languages.map((l) => ({
          language: l.language,
          languageCode: l.languageCode,
          formality: l.formality,
          customStyle: l.customStyle,
        }));
      },
    }),

    nativ_get_style_guides: tool({
      description:
        "Get all style guides configured for the workspace. " +
        "Returns the titles, content, and enabled status of each guide.",
      parameters: z.object({}),
      execute: async () => {
        const guides = await client.getStyleGuides();
        return guides.map((g) => ({
          id: g.id,
          title: g.title,
          content: g.content,
          isEnabled: g.isEnabled,
        }));
      },
    }),

    nativ_get_brand_voice: tool({
      description:
        "Get the brand voice prompt — the core localization personality " +
        "that shapes all translations.",
      parameters: z.object({}),
      execute: async () => {
        const bv = await client.getBrandVoice();
        return {
          exists: bv.exists,
          prompt: bv.prompt,
        };
      },
    }),

    nativ_get_tm_stats: tool({
      description:
        "Get translation memory statistics: total entries, " +
        "enabled/disabled counts, and breakdown by source type.",
      parameters: z.object({}),
      execute: async () => {
        const stats = await client.getTmStats();
        return {
          total: stats.total,
          enabled: stats.enabled,
          disabled: stats.disabled,
          bySource: stats.bySource,
        };
      },
    }),
  };
}
