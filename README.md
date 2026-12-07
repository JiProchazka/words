# Words

A vocabulary trainer for learning a few hundred words fast. It is built on a few ideas: recall instead of rereading, producing the word in
a whole sentence, spaced repetition and special handling for words that will not stick.

You run it yourself, on your own computer, with your own free database. This page walks you through that, step by step. No programming is needed: you install two programs, create one free account and copy a few values into a file. Plan about 30 minutes.

The app is free to use under the [MIT license](LICENSE) and comes as is, without warranty of any kind.

> **Good to know before you start.** The app's buttons and texts are in English. Which language you learn, and which language the translations and explanations are written in, is up to you: you enter both on the Settings page.

## How it works

- **Your own languages.** On the Settings page you name the language you speak and the languages you learn, each with your level (A1 to C2). Nothing is built in: any language works.
- **Your own words.** Paste a list (`word ; translation`, or just the word). Optionally the AI adds translations and a note on cognates or etymology.
- **One session a day, everything in it.** The session holds every new word and every word that is due. There are no batches and no daily limit on new words.
- **Two exercises per word, mixed.** Each word gets a recall ("I knew it" with Enter, "I didn't" with Esc) and then a whole-sentence scenario: the AI makes up a situation, you write a sentence, the AI judges it. All words are shuffled together, but a word's recall always comes before its own scenario, and the scenario is asked even after a failed recall. A new word is first shown once with its translation and note.
- **Scheduling.** When a word has had both exercises it is scheduled with [FSRS](https://github.com/open-spaced-repetition/ts-fsrs): if either failed it counts as missed, otherwise as good. If the AI is unavailable the scenario is skipped and the word is scheduled on its recall alone.
- **I don't know.** Stuck on a scenario? *I don't know* in the empty answer box asks the AI to show one way to say it and explain how the sentence is built. It counts as a missed scenario.
- **Ask about the story.** On a scenario, *Ask the AI* opens a side chat that knows the situation, the question and, once checked, your answer and the feedback. Use it for words in the story you don't know. Tap a word in the story to ask how to say it in the target language; answers stream in, and nothing you ask affects the scheduling. It uses the same model as the scenarios.
- **Leech handling.** After 4 missed sessions a word is flagged. Instead of more repeats you get a mnemonic or a contrast with the word you confuse it with.
- No streaks or points.

## Run it on your computer

### What you will need

| What | Why | Cost |
| --- | --- | --- |
| [Node.js](https://nodejs.org) | The program that runs the app. | Free |
| A [Supabase](https://supabase.com) account | Stores your words and handles your login. | Free plan is enough |
| An AI API key (optional) | Writes translations, notes and the sentence exercises. | Paid per use, usually cents |

Without the AI key the app still works: you type the translations yourself, and in a session you skip the sentence exercise (it shows a message with a *Practise another way* button) and practise with the recall cards.

You will type a few commands into a **terminal**, a window where you give the computer written instructions:

- **Mac:** open the app called *Terminal* (press `Cmd` + `Space`, type "Terminal", press Enter).
- **Windows:** open *PowerShell* (press the Windows key, type "PowerShell", press Enter).

To run a command, type or paste it and press Enter. Run them one at a time.

### Step 1: Install Node.js and pnpm

1. Go to [nodejs.org](https://nodejs.org), download the version marked **LTS** and install it like any other program.
2. Close the terminal and open it again, then check that it worked:

   ```bash
   node --version
   ```

   You should see a version number such as `v24.13.0`.
3. Install pnpm, the tool that downloads everything the app is built from:

   ```bash
   npm install -g pnpm
   ```

   On a Mac, if it says "permission denied", run `sudo npm install -g pnpm` instead and type your Mac password when asked (nothing appears while you type; that is normal).

### Step 2: Get the app

The simple way, without any extra program:

1. Open [github.com/JiProchazka/words](https://github.com/JiProchazka/words).
2. Click the green **Code** button, then **Download ZIP**.
3. Unpack the ZIP and move the folder somewhere you will find it again, for example into *Documents*. Rename it to `words`.

If you already use Git, clone it instead:

```bash
git clone https://github.com/JiProchazka/words.git
```

Now point the terminal at that folder. Type `cd` and a space, drag the folder from Finder or File Explorer into the terminal window, and press Enter. It will look something like this:

```bash
cd Documents/words
```

Every command from here on is run inside this folder.

Then download what the app needs. This takes a minute or two:

```bash
pnpm install
```

### Step 3: Create your Supabase project

1. Sign up at [supabase.com](https://supabase.com) and click **New project**.
2. Give it a name (for example "words") and choose a region close to you.
3. It asks for a **database password**. Make up a long one using **only letters and numbers**, and write it down: you need it in Step 5. (Symbols such as `@`, `#` or `/` break the address the app uses to reach the database.)
4. Click **Create new project** and wait a minute or two until it is ready.

The names of buttons and menus in Supabase change from time to time. If something below is not exactly where this page says, look for the closest match.

### Step 4: Create your login

The app has no sign-up page on purpose, so that strangers cannot create accounts. You create your own account in Supabase:

1. In your Supabase project, open **Authentication** in the left menu, then **Users**.
2. Click **Add user**, then **Create new user**.
3. Enter your email and a password for the app (this is not the database password from Step 3), keep **Auto Confirm User** ticked, and create the user.

Then close the door behind you: under **Authentication**, open **Sign In / Providers** and switch off **Allow new users to sign up**.

To let a friend use your copy later, add a user for them the same way. Everyone sees only their own words.

### Step 5: Tell the app about your project

The app reads its settings from a file called `.env` in the app's folder. Create it by copying the example that comes with the app, then open it in a text editor:

**Mac**

```bash
cp .env.example .env
open -e .env
```

**Windows**

```powershell
copy .env.example .env
notepad .env
```

Fill in three lines. All three values come from your Supabase project: click **Connect** at the top of the project page.

| Line in `.env` | What to put there |
| --- | --- |
| `NUXT_PUBLIC_SUPABASE_URL=` | The **Project URL**. It looks like `https://abcdefghijkl.supabase.co`. |
| `NUXT_PUBLIC_SUPABASE_KEY=` | The **publishable key**. It starts with `sb_publishable_`. (You can also find both of these under Project Settings, **API Keys**.) |
| `DATABASE_URL=` | The **Session pooler** connection string. It starts with `postgres`. Replace `[YOUR-PASSWORD]`, brackets included, with the database password from Step 3. |

Put each value right after the `=`, with no spaces and no quotes. When you are done, the three lines look like this (with your own values):

```
NUXT_PUBLIC_SUPABASE_URL=https://abcdefghijkl.supabase.co
NUXT_PUBLIC_SUPABASE_KEY=sb_publishable_AbCdEf123456
DATABASE_URL=postgresql://postgres.abcdefghijkl:MyLongPassword123@aws-0-eu-central-1.pooler.supabase.com:5432/postgres
```

Choose the **Session pooler** string, not "Direct connection": the direct one does not work on many home internet connections.

Save the file and close the editor.

> **Keep `.env` to yourself.** The `DATABASE_URL` line is the key to all your data. Do not send the file to anyone and do not upload it anywhere. If Supabase shows you a key called *secret* or *service_role*, do not put it in this file at all: the app does not need it.

### Step 6: Switch on the AI

The AI writes translations and notes for your words, invents the sentence exercises and judges your answers, and answers questions in the side chat. It works with any service that offers an "OpenAI-compatible" API. You pay that service for what you use.

Open `.env` again and fill in these three lines with the values your AI service gives you:

| Line in `.env` | What to put there |
| --- | --- |
| `OPENCODE_API_KEY=` | Your API key from the AI service. |
| `OPENCODE_BASE_URL=` | The service's address. It is pre-filled for OpenCode; for OpenAI it would be `https://api.openai.com/v1`. |
| `OPENCODE_MODEL=` | The name of the model to use, exactly as the service lists it. |

All three must be filled in, or the AI stays off. You can skip this step now and come back to it later.

### Step 7: Start the app

```bash
pnpm dev
```

The first start takes a little longer, because the app sets up its tables in your database. When the terminal shows an address, open it in your browser:

**http://localhost:3000**

Log in with the email and password from Step 4.

Before your first deck, open **Settings** (click your name in the top right corner) and fill in the **Languages** card:

1. **My language:** the language you speak, for example "Czech". Translations and the AI's explanations are written in it.
2. **Languages I learn:** add each language you want to learn, for example "Slovenian", and pick your level.

Then go back to the start page, create a deck, add a few words, and start today's session.

You can rename a language or change your level at any time. Deleting a language also deletes all its decks and their words; the app shows you exactly what will be lost and asks you to type the language's name before it does that.

"localhost" means your own computer. The app is running only for you and nobody on the internet can reach it.

### Every day after that

- **Start:** open the terminal, go to the folder (`cd Documents/words`), run `pnpm dev`, and open http://localhost:3000.
- **Stop:** click into the terminal and press `Ctrl` + `C`, or simply close the terminal window. Your words are safe in Supabase.
- The app runs only while that terminal window is open.

A free Supabase project is paused when it has not been used for a while. If the app suddenly cannot reach the database after a break, open your project on supabase.com and restore it there.

### If something goes wrong

| What you see | What to do |
| --- | --- |
| `command not found: node` or `pnpm` | Close the terminal and open it again. If it still fails, repeat Step 1. |
| "The database is not configured" | The `DATABASE_URL` line in `.env` is empty, or the file is not named exactly `.env`, or it is not in the app's folder. After fixing it, stop the app and start it again. |
| `[db] Migrations failed` in the terminal | The app could not reach the database. Check that you used the **Session pooler** string, that `[YOUR-PASSWORD]` was replaced (no brackets left), and that the password has only letters and numbers. You can set a new one in Supabase under Database settings. |
| "Invalid login credentials" | The email or password is not the one from Step 4. You can set a new password for the user in Supabase under Authentication, Users. |
| You log in and land on the login page again | Check the two `NUXT_PUBLIC_SUPABASE_` lines in `.env`. If they are right, try Chrome or Firefox. |
| "AI is not configured" | One of the three `OPENCODE_` lines is empty. See Step 6. |
| The page does not open | Look at the address the terminal printed after `pnpm dev`. If port 3000 was taken, it uses another one, such as http://localhost:3001. |

Changes to `.env` only take effect after you stop the app and start it again.

### Getting a newer version

If you downloaded the ZIP: download it again, unpack it, and copy your `.env` file from the old folder into the new one. If you used Git, run `git pull`. Either way, finish with:

```bash
pnpm install
pnpm dev
```

Your words live in Supabase, not in the folder, so nothing is lost.

---

# For developers

Everything below is for people who want to change the code or host the app.

## Stack

Nuxt 4 · [shadcn-vue](https://www.shadcn-vue.com) (components added with `pnpm dlx shadcn-vue@latest add`) · Postgres (Supabase) with Drizzle ORM · Supabase Auth · an OpenAI-compatible API for AI (OpenCode by default), through the AI SDK.

## Layout

| Path | What is in it |
| --- | --- |
| `app/pages`, `app/components` | The UI. Components are grouped by feature (`deck`, `word`, `learn`, `chat`, `settings`, `auth`, `common`); `app/components/ui` is the vendored shadcn-vue registry. |
| `app/composables`, `app/utils` | Shared UI behaviour (`useAction`, `useCardKeys`) and small helpers (errors, formatting). |
| `server/api` | The JSON API. Handlers are thin: validate the input, call a helper from `server/utils`, return a DTO. |
| `server/utils` | Data access scoped to the owner (`decks.ts`, `words.ts`), the AI client and prompts (`ai.ts`, `aiTasks.ts`), auth, validation, rate limiting, the MCP tools. |
| `server/middleware/auth.ts` | The one place that decides who is logged in. |
| `server/db/schema.ts`, `drizzle/` | The schema and its migrations. |
| `shared/` | Types and pure functions used by both sides. |

## Development

```bash
pnpm install
cp .env.example .env   # then fill it in
pnpm dev
```

`pnpm lint` and `pnpm typecheck` check the code.

| Variable | Meaning |
| --- | --- |
| `OPENCODE_API_KEY` | API key for the AI endpoint. Without it the AI features are off and everything else still works. |
| `OPENCODE_BASE_URL` | Required for AI: the base URL of an OpenAI-compatible API (`/chat/completions`), e.g. `https://opencode.ai/inference/openai/v1`. |
| `OPENCODE_MODEL` | Required for AI: the model id. |
| `NUXT_PUBLIC_SUPABASE_URL` / `NUXT_PUBLIC_SUPABASE_KEY` | Supabase project URL and publishable key. Used for login: every page except `/login` and every `/api/**` route needs a logged-in user. |
| `DATABASE_URL` | Postgres connection string. Required. Server only: it is a full-access credential. |

`.env` is ignored by git. Keep it that way: it holds the database password and the AI key.

## MCP server

A small MCP server lets an AI client add, edit and delete words. It is served by the app itself at `POST /mcp` (Streamable HTTP, stateless).

- **API key:** every user creates their own key on the Settings page (one key per user; creating a new one replaces it). The key is shown once, and only its hash is stored. Send it as `Authorization: Bearer <key>` (or `x-api-key`). The key identifies the user, so the endpoint only lists, creates and fills that user's decks. A missing or wrong key answers 401.
- **Tools:**
  - `list_decks`: ids, names and word counts.
  - `create_deck`: creates a deck for one of the languages the user learns (`language`, by name). Only when the user asks for a new one. If the user learns several languages and none was given, the tool creates nothing and tells the client to ask.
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

Schema: `server/db/schema.ts`. Migrations in `drizzle/` are applied automatically when the server starts. After changing the schema run `pnpm db:generate` and restart.

Migration `0003` and `0005` reference Supabase's `auth.users` table, so the database has to be a Supabase one (or have a compatible `auth.users`).

## Production

```bash
pnpm build
node .output/server/index.mjs   # run from the project root so ./drizzle is found
```

Serve it over HTTPS: the session cookie is marked `Secure`, and the app sends HSTS.

## Security

The app is meant for a small, invited group of users: disable public sign-ups in Supabase Auth and create the accounts yourself.

- **Who you are.** `server/middleware/auth.ts` verifies the Supabase session on every `/api/**` request and puts the user id on the request. A handler that the middleware did not cover has no user and answers 401.
- **What you may touch.** Every deck belongs to a user and every word to a deck. All reads and writes go through helpers in `server/utils/decks.ts` and `server/utils/words.ts` that put the owner into the SQL itself, so someone else's row behaves exactly like a missing one (404).
- **The database is not exposed.** Row level security is on for every table and there are no policies, so the publishable Supabase key that ships to the browser can read and write nothing. Only the server, with `DATABASE_URL`, reaches the data.
- **Cross-site requests.** State-changing API calls are refused unless they come from the app's own origin (`Sec-Fetch-Site`), on top of the `SameSite=Lax` session cookie.
- **MCP keys.** 192 random bits, shown once, stored only as a SHA-256 hash, one per user, replaceable at any time.
- **AI.** Input sizes are capped and every user has a per-minute limit on AI calls (kept in memory, so per server instance). What the model returns is validated like any other input, and the chat renders it as plain markdown: no raw HTML, no images. Provider error details go to the server log, not to the user.
- **Headers.** `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS and a CSP that forbids framing, plugins and foreign form targets. There is no script CSP: if you expose the app widely, add one with nonces (for example with `nuxt-security`).

Found a security problem? Please report it privately to the repository owner (GitHub: Security > Report a vulnerability) instead of opening a public issue.

## License

[MIT](LICENSE). Free to use, change and share. It comes as is, without warranty of any kind.
