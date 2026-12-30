# nativ-vercel-ai

AI localization and translation tools for the [Vercel AI SDK](https://ai-sdk.dev). They let any AI agent translate text and app strings with [Nativ](https://www.usenativ.com), using your team's own brand voice, glossary, style guides and translation memory.

[![npm](https://img.shields.io/npm/v/nativ-vercel-ai)](https://www.npmjs.com/package/nativ-vercel-ai)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Works with AI SDK 4, 5, 6 and 7, and with every model provider the SDK supports.

## Install

```bash
npm install nativ-vercel-ai ai zod
```

Create an API key in the [Nativ dashboard](https://dashboard.usenativ.com/settings?tab=api-keys), under Settings, API Keys. Put it in `NATIV_API_KEY`.

## Quick start

```ts
import { generateText, stepCountIs } from "ai";
import { openai } from "@ai-sdk/openai";
import { createNativTools } from "nativ-vercel-ai";

const { text } = await generateText({
  model: openai("your-model"), // any model that can call tools
  tools: createNativTools(), // reads NATIV_API_KEY
  stopWhen: stepCountIs(5),
  prompt: 'Translate "Welcome back!" into French, German and Japanese.',
});

console.log(text);
```

On AI SDK 4, use `maxSteps: 5` in place of `stopWhen`.

## Tools

| Tool | What it does | Changes your workspace |
|------|-------------|---|
| `nativ_translate` | Translate one text, with the reason for the wording and any translation memory match | No |
| `nativ_translate_batch` | Translate related strings together, such as an i18n file | No |
| `nativ_search_translation_memory` | Find wording your team already approved | No |
| `nativ_add_translation_memory` | Save an approved translation | Yes |
| `nativ_get_languages` | List your languages and their formality | No |
| `nativ_get_style_guides` | Read your style guides | No |
| `nativ_get_brand_voice` | Read your brand voice | No |
| `nativ_get_tm_stats` | Count translation memory entries | No |

Translating uses Nativ credits. `nativ_translate_batch` sends up to 500 texts in one paid request. Together they cost as much as one text: 10 credits a word for the first 100 words, then 1 a word, and at least 100.

When a call fails, the model gets a message that says what went wrong and what to do next, for example that the workspace is out of credits.

### Use only some of them

```ts
const { nativ_translate, nativ_get_languages } = createNativTools();

const { text } = await generateText({
  model,
  tools: { nativ_translate, nativ_get_languages },
  stopWhen: stepCountIs(5),
  prompt: 'Say "Thank you" in Korean, for a receipt.',
});
```

## Next.js route handler

```ts
// app/api/chat/route.ts
import { convertToModelMessages, stepCountIs, streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import { createNativTools } from "nativ-vercel-ai";

export async function POST(request: Request) {
  const { messages } = await request.json();

  const result = streamText({
    model: openai("your-model"),
    tools: createNativTools(),
    stopWhen: stepCountIs(10),
    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}
```

## Options

```ts
const tools = createNativTools({
  apiKey: "nativ_...", // default: NATIV_API_KEY
  timeout: 120_000, // milliseconds. Default: 2 minutes
});
```

## Images, dubbing and subtitles

This package covers text. For the rest, connect your agent to the [Nativ MCP server](https://www.usenativ.com/integrations/mcp/) or call the [Node.js SDK](https://www.npmjs.com/package/nativ-sdk) from your own tools.

## Upgrading from 0.1

- Version 0.1 only works with AI SDK 4. With newer versions the model was not told about any tool arguments, so it could not translate. Version 0.2 fixes that.
- Batches go to Nativ in one request for every 500 texts. Version 0.1 paid for each text separately.

Tool names and arguments are the same.

## Related packages

| Package | Description |
|---------|-------------|
| [nativ-sdk](https://www.npmjs.com/package/nativ-sdk) | Node.js and TypeScript SDK |
| [nativ](https://pypi.org/project/nativ/) | Python SDK |
| [langchain-nativ](https://pypi.org/project/langchain-nativ/) | LangChain tools |
| [nativ-mcp](https://www.npmjs.com/package/nativ-mcp) | MCP server for Claude, ChatGPT, Grok Build and other AI apps |

## License

MIT — see [LICENSE](LICENSE).
