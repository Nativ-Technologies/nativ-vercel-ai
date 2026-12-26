/**
 * Nativ tools for the Vercel AI SDK.
 *
 * @example
 * ```ts
 * import { generateText, stepCountIs } from "ai";
 * import { createNativTools } from "nativ-vercel-ai";
 *
 * const { text } = await generateText({
 *   model, // any model that can call tools
 *   tools: createNativTools(), // reads NATIV_API_KEY from the environment
 *   stopWhen: stepCountIs(5),
 *   prompt: 'Translate "Welcome back!" into French and Japanese.',
 * });
 * ```
 *
 * @packageDocumentation
 */

export { createNativTools } from "./tools.js";
export type { NativTool, NativToolName, NativTools } from "./tools.js";
export { VERSION } from "./version.js";
