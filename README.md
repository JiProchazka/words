# Words

A vocabulary trainer for learning a few hundred words fast. It follows the method from the
[shared chat](https://claude.ai/share/6439faf4-cd5f-496f-9bc0-3b317631e6a5): recall instead of rereading, small batches,
a difficulty ladder, spaced repetition and special handling for words that will not stick.

## How it works

- **Your own words.** Paste a list (`word ; translation`, or just the word). Optionally the AI adds translations, a note on cognates and example sentences built from easy vocabulary.
- **Small batches with a ladder.** About 7 new words at a time. Each climbs through recognition, cued recall, gap-fill in a sentence, typed production and a whole-sentence scenario judged by the AI. A word only moves up when it passes the harder format, and a similar-looking word is kept out of the same batch.
- **A fresh sentence every review.** Gap-fill rotates through a word's sentences, least recently used first.
- **Deadline-aware scheduling.** Set "300 words by the 20th" and the daily load is worked out, with an honest warning when it is not realistic. After the ladder, [FSRS](https://github.com/open-spaced-repetition/ts-fsrs) schedules the reviews.
- **Leech handling.** After 4 failures a word is flagged. Instead of more repeats you get a mnemonic, a contrast with the word you confuse it with, or a sentence of your own.
- No streaks or points.

## Stack

Nuxt 4 · [shadcn-vue](https://www.shadcn-vue.com) (components added with `npx shadcn-vue@latest add`) · SQLite with Drizzle ORM · OpenCode API for AI.

## Setup

```bash
npm install
cp .env.example .env   # already present if you used the generated project
npm run dev
```

Settings live in `.env`:

| Variable | Meaning |
| --- | --- |
| `OPENCODE_API_KEY` | Your OpenCode API key. Without it the AI features are off and everything else still works. |
| `OPENCODE_BASE_URL` | Default `https://opencode.ai/inference/openai/v1` (OpenAI-compatible `/chat/completions`). |
| `OPENCODE_MODEL` | Default `kimi-k2.6`. |
| `DATABASE_PATH` | SQLite file, default `.data/words.db`. |

The AI parts are translations, sentences, mnemonics, the "what do I confuse it with" explanation and the whole-sentence scenarios.

## Database

Schema: `server/db/schema.ts`. After changing it run `npm run db:generate`; migrations in `drizzle/` are applied automatically when the server starts.

## Production

```bash
npm run build
node .output/server/index.mjs   # run from the project root so ./drizzle is found
```
