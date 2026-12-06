# Words

A vocabulary trainer for learning a few hundred words fast. It follows the method from the
[shared chat](https://claude.ai/share/6439faf4-cd5f-496f-9bc0-3b317631e6a5): recall instead of rereading, producing the word in
a whole sentence, spaced repetition and special handling for words that will not stick.

## How it works

- **Your own words.** Paste a list (`word ; translation`, or just the word). Optionally the AI adds translations and a note on cognates or etymology.
- **One session a day, everything in it.** The session holds every new word and every word that is due. There are no batches and no daily limit on new words.
- **Two exercises per word, mixed.** Each word gets a recall ("I knew it" with Enter, "I didn't" with Esc) and then a whole-sentence scenario: the AI makes up a situation, you write a sentence, the AI judges it. All words are shuffled together, but a word's recall always comes before its own scenario, and the scenario is asked even after a failed recall. A new word is first shown once with its translation and note.
- **Scheduling.** When a word has had both exercises it is scheduled with [FSRS](https://github.com/open-spaced-repetition/ts-fsrs): if either failed it counts as missed, otherwise as good. If the AI is unavailable the scenario is skipped and the word is scheduled on its recall alone.
- **Ask about the story.** On a scenario, *Ask the AI* opens a side chat that knows the situation, the question and, once checked, your answer and the feedback. Use it for words in the story you don't know. Tap a word in the story to ask how to say it in the target language; answers stream in, and nothing you ask affects the scheduling. It uses the same model as the scenarios.
- **Leech handling.** After 4 missed sessions a word is flagged. Instead of more repeats you get a mnemonic or a contrast with the word you confuse it with.
- No streaks or points.

## Stack

Nuxt 4 · [shadcn-vue](https://www.shadcn-vue.com) (components added with `npx shadcn-vue@latest add`) · Postgres (Supabase) with Drizzle ORM · OpenCode API for AI.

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
| `OPENCODE_BASE_URL` | Required for AI, e.g. `https://opencode.ai/inference/openai/v1` (OpenAI-compatible `/chat/completions`). |
| `OPENCODE_MODEL` | Required for AI, e.g. `gpt-6.2-sol`. |
| `NUXT_PUBLIC_SUPABASE_URL` / `NUXT_PUBLIC_SUPABASE_KEY` | Supabase project URL and publishable key (Project settings > API). Used for login: every page except `/login` and every `/api/**` route needs a logged-in user. Disable public sign-ups in Supabase Auth and create your user in the dashboard. |
| `DATABASE_URL` | Postgres connection string, e.g. from Supabase. Required. |

The AI parts are translations, notes, mnemonics, the "what do I confuse it with" explanation and the whole-sentence scenarios.

## MCP server

A small MCP server lets an AI client add, edit and delete words. It is served by the app itself at `POST /mcp` (Streamable HTTP, stateless).

- **API key:** every user creates their own key on the Settings page (one key per user; creating a new one replaces it). The key is shown once, and only its hash is stored. Send it as `Authorization: Bearer <key>` (or `x-api-key`). The key identifies the user, so the endpoint only lists, creates and fills that user's decks. A missing or wrong key answers 401.
- **Tools:**
  - `list_decks`: ids, names and word counts.
  - `create_deck`: creates a deck (Slovenian from Czech). Only when the user asks for a new one.
  - `add_word`: adds a word to a deck. `deckId` is required: if it is missing the tool adds nothing and tells the client to ask the user which deck to use, or whether to create a new one. Without a translation the AI provides it. `enrich` is required too: if it is missing the tool adds nothing and tells the client to ask the user whether the server should generate a note (the same as the "Let the AI add a note" checkbox on the website).
  - `list_words`: the words of a deck with their ids (optionally filtered by text); use it to find the id to edit or delete.
  - `update_word`: changes the term, translation and/or note of a word (only the fields passed). `generate` (`note`, `translation` or `both`) lets the server regenerate those with the AI; a field passed explicitly is never overwritten.
  - `delete_word`: permanently deletes a word and its review history. Only when the user asks.

Example client config (Claude Code):

```bash
claude mcp add --transport http words http://localhost:3000/mcp --header "Authorization: Bearer <your API key>"
```

## Database

Postgres through Drizzle ORM and `postgres.js`. Put your Supabase connection string in `DATABASE_URL` (Project settings > Database > Connection string, replace `[YOUR-PASSWORD]`). The direct connection and the session pooler both work, and so does the transaction pooler (prepared statements are switched off for it). SSL is required for every host except localhost.

Schema: `server/db/schema.ts`. Migrations in `drizzle/` are applied automatically when the server starts. After changing the schema run `npm run db:generate` and restart.

## Production

```bash
npm run build
node .output/server/index.mjs   # run from the project root so ./drizzle is found
```
