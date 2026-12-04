# Sparkfile

A private workbench for AI project ideas. Browse a numbered project archive, capture an idea in a single text box, and find inspiration on Show HN.

## Run locally

Requires Node.js 22.13 or newer.

```sh
npm ci
npm run dev
```

Open the loopback URL Vite prints. Local development uses a single notebook in the ignored `.local/sparkfile.sqlite`. Hosted notebooks are stored in D1 and scoped to the authenticated Sites user. The starter entry describes this repository's product. The personal archive, captured ideas and planning history live in the database.

## Browse and capture

The overview groups the private archive into portfolio areas. Projects can be searched by title, concept, or archive number and filtered by collection. Progress displays reported milestones. Themes links recurring ambitions to projects and related areas. Filtered and paginated views have shareable in-site locations subject to the same access controls.

Use **New idea** to write in one box. A short first line becomes the title when notes follow. A prose paragraph gets a title derived from its opening, and the full text is preserved. New entries appear in **Notebook**. Editing an existing entry also lets you adjust its stage.

## Plan with ChatGPT or Claude

Open an idea in **Plan studio**, choose Clarify, Critique, or Plan, and add a focus or a follow-up. Copy the contextual brief into the selected chat. Paste its response into the studio to keep it for the next round.

Publishing on Sites also exposes a private Sparkfile plugin for ChatGPT. When connected, ChatGPT can read an idea and its planning history and save feedback directly. Returning to the studio refreshes the history.

For in-site Claude responses, select **Claude → Get feedback inside Sparkfile**. Use a session-only Anthropic API key, or configure the server-side `ANTHROPIC_API_KEY` secret in Sites. API usage belongs to that Anthropic account. An optional `CLAUDE_MODEL` binding overrides the default model. A session key is forwarded only to Anthropic and is never persisted. Local development can read the same two variables from the process environment.

## Show HN

Browse the top Show HN projects from the past week or the latest submissions. Every story links to the original Hacker News discussion. **Start an idea** retains that source. The feed uses the HN Search API, caches successful responses for five minutes, and labels the saved snapshot when the service is unavailable.

## Build and verify

```sh
npm test
npm run build
```

The build produces a self-contained Worker at `dist/server/index.js`, the Sites manifest, and D1 migrations. The production Worker relies on Sites to authenticate requests and inject the verified identity header. Keep the local development server on loopback. Generate schema migrations with `npx drizzle-kit generate` after editing `db/schema.js`.
