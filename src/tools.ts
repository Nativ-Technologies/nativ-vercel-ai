import { tool } from "ai";
import type { Tool } from "ai";
import { z } from "zod";
import { Nativ, NativError } from "nativ-sdk";
import type { NativOptions } from "nativ-sdk";

export type NativToolName =
  | "nativ_translate"
  | "nativ_translate_batch"
  | "nativ_search_translation_memory"
  | "nativ_add_translation_memory"
  | "nativ_get_languages"
  | "nativ_get_style_guides"
  | "nativ_get_brand_voice"
  | "nativ_get_tm_stats";

/** A tool that every version of the AI SDK from 4 on accepts. */
export type NativTool = Tool<any, any> & {
  description: string;
  inputSchema: any;
  /** The same schema, under the name AI SDK 4 uses. */
  parameters: any;
  execute: (input: any, options?: any) => Promise<any>;
};

export type NativTools = Record<NativToolName, NativTool>;

/**
 * Define one tool for every version of the AI SDK.
 *
 * Version 5 renamed `parameters` to `inputSchema`. A tool with only the old
 * name still loads in newer versions, but the model is told it takes no
 * arguments and cannot use it. Setting both keeps version 4 working as well.
 */
function nativTool<Schema extends z.ZodTypeAny>(definition: {
  description: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<unknown>;
}): NativTool {
  return tool({
    ...definition,
    parameters: definition.inputSchema,
    execute: async (input: z.infer<Schema>) => {
      try {
        return await definition.execute(input);
      } catch (error) {
        // The model only sees an error's message, so put the next step in it.
        if (error instanceof NativError && error.hint) {
          error.message = `${error.message.replace(/\.$/, "")}. ${error.hint}`;
        }
        throw error;
      }
    },
  } as never) as never;
}

/**
 * Create all Nativ localization tools for the Vercel AI SDK.
 *
 * Returns an object keyed by tool name, ready to pass to
 * `generateText({ tools })` or `streamText({ tools })`.
 */
export function createNativTools(options?: NativOptions): NativTools {
  const client = new Nativ(options);

  return {
    nativ_translate: nativTool({
      description:
        "Translate or localize (localise) one piece of text into another language in the team's " +
        "brand voice: marketing copy, headlines, product text, UI copy. The workspace's " +
        "translation memory, glossary and style guides apply automatically. Returns a draft " +
        "translation with a short rationale and any translation memory match. Uses credits. For " +
        "several related strings, use nativ_translate_batch.",
      inputSchema: z.object({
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

    nativ_translate_batch: nativTool({
      description:
        "Translate a list of related texts into one language in a single call: UI strings, i18n " +
        "and locale files, labels, ad variations. Keeps terms consistent and preserves the " +
        "order. Returns each original with its translation. Uses credits, but costs less than " +
        "separate calls. In context, say what the strings are for and which placeholders to " +
        "keep.",
      inputSchema: z.object({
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
          sharedContext: true,
        });

        return results.map((r, i) => ({
          original: texts[i],
          translatedText: r.translatedText,
        }));
      },
    }),

    nativ_search_translation_memory: nativTool({
      description:
        "Find wording the team has already translated or approved, by fuzzy match on the source " +
        "text. Use it to reuse existing translations or check terminology. Returns matches with " +
        "a 0-100 score.",
      inputSchema: z.object({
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

    nativ_add_translation_memory: nativTool({
      description:
        "Save an approved source and translation pair to translation memory, so future " +
        "translations reuse it. This changes shared workspace data. Use it once the user has " +
        "approved this exact wording.",
      inputSchema: z.object({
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

    nativ_get_languages: nativTool({
      description:
        "List the languages set up in this Nativ workspace, with codes, formality and custom " +
        "style notes. Use it to find valid target languages before translating.",
      inputSchema: z.object({}),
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

    nativ_get_style_guides: nativTool({
      description:
        "Read the workspace's style guides in full, and whether each one is switched on.",
      inputSchema: z.object({}),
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

    nativ_get_brand_voice: nativTool({
      description:
        "Read the brand voice that shapes every translation in this workspace: tone, " +
        "personality, terminology and localization rules.",
      inputSchema: z.object({}),
      execute: async () => {
        const bv = await client.getBrandVoice();
        return {
          exists: bv.exists,
          prompt: bv.prompt,
        };
      },
    }),

    nativ_get_tm_stats: nativTool({
      description:
        "Count translation memory entries: total, active and inactive, and how many came from " +
        "each source.",
      inputSchema: z.object({}),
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
