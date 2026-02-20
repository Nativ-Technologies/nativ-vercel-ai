/**
 * Nativ tools for the Vercel AI SDK.
 *
 * @example
 * ```ts
 * import { generateText } from "ai";
 * import { openai } from "@ai-sdk/openai";
 * import { createNativTools } from "nativ-vercel-ai";
 *
 * const nativTools = createNativTools(); // reads NATIV_API_KEY from env
 *
 * const { text } = await generateText({
 *   model: openai("gpt-4o"),
 *   tools: nativTools,
 *   prompt: 'Translate "Welcome back!" to French and Japanese',
 * });
 * ```
 *
 * @packageDocumentation
 */

export { createNativTools } from "./tools.js";
export { VERSION } from "./version.js";
