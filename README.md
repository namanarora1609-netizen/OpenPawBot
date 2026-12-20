# 🐾 OpenPawBot

**The open-source Grok Bot alternative: your own team of AI bots, in a chat app.**

OpenPawBot is an independent, open-source project inspired by [OpenMausBot](https://github.com/milind-soni/OpenMausBot) (itself an open Grok Bot / Meta Muse / OpenAI dots alternative). Same shape, rebuilt small and clean: a Telegram-style chat app where every contact in the sidebar is a real AI agent with its own personality, its own model and its own memory of its thread. Talk to them like contacts, group them into channels, watch them stream, and approve what matters.

Not affiliated with xAI, Meta, OpenAI, Manus or Milind Soni.

## Features

- 🤖 **Bots as contacts** — create bots with a name, emoji avatar, personality and model. Pin, mark unread, edit, delete, like a messaging app.
- 🧠 **Pick a brain per bot** — a model picker on every chat (Gemini 2.5 Flash / Flash Lite / Pro / 2.0 Flash). Switch mid-conversation.
- #️⃣ **Channels for every context** — group several bots in a channel with shared instructions. In **Auto** mode a tiny fast model reads each message and routes it to the best bot in a few hundred milliseconds; `@BotName` mentions always win.
- ⚡ **Streaming replies** — one SSE event stream from a small harness server, tokens land as they're generated.
- 🙋 **Bots ask before they act** — bots can call `ask_user` (question card) or `run_command` (Allow/Deny card). The permission broker never executes a command without an explicit Allow **and** the operator-level shell switch turned on in Settings.
- 🗂 **Manage chats like chats** — clear history, export any transcript as Markdown, search the sidebar.
- 🔒 **Local-first & bring your own key** — bots, channels and transcripts live in `~/.openpawbot` on your machine. Your Gemini key lives there too (env var or Settings). Nothing is hardcoded, no proxy, no telemetry.

## Quick start

Requirements: **Node 18+** (Node 20/22 recommended). A free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) — the free tier is enough.

```bash
git clone https://github.com/namanarora1609-netizen/OpenPawBot && cd OpenPawBot
npm install

cp .env.example .env      # then paste your GEMINI_API_KEY into .env
npm run build             # builds the chat UI once
npm start                 # harness server on http://localhost:8799
```

Open **http://localhost:8799** — you'll find three starter bots (Boss 🐭, Scout 🔍, Scribe ✍️) and an **HQ** channel waiting. Or paste the key in **⚙️ Settings** instead of `.env`; it's stored locally either way.

### Development mode (hot reload UI)

```bash
npm run dev:server   # terminal 1: harness on :8799
npm run dev:web      # terminal 2: Vite dev server on :5199 (proxies /api)
```

## Deploy

Any Node host works. The app is one process: the harness server serves both the API and the built UI.

**Render / Railway (easiest free-ish tiers)**

1. Push this repo to GitHub.
2. New Web Service → connect the repo.
3. Build command `npm install && npm run build`, start command `npm start`.
4. Add environment variable `GEMINI_API_KEY` in the dashboard. Deploy.

**Docker**

```bash
docker build -t openpawbot .
docker run -p 8799:8799 -e GEMINI_API_KEY=yourkey -v openpawbot-data:/root/.openpawbot openpawbot
```

**A budget VPS (Ubuntu)**

```bash
git clone <your-repo> && cd OpenPawBot && npm install && npm run build
GEMINI_API_KEY=yourkey PORT=8799 npx pm2 start server/index.js --name openpawbot
# then put Caddy or nginx in front for HTTPS
```

On a public host, put the server behind HTTPS and add your own auth (basic auth in Caddy/nginx) before sharing the URL — the app itself has no login by design, like the original's local-first stance.

## Environment variables

| Variable | What it does | Required |
|---|---|---|
| `GEMINI_API_KEY` | Google Gemini key (free tier works). Can also be set in Settings. | Yes (for replies) |
| `PORT` | Harness port, default `8799` | No |
| `OPENPAWBOT_DATA_DIR` | Where transcripts/settings live, default `~/.openpawbot` | No |

The key is **never hardcoded** and the API never returns it — the UI only sees a "configured" flag.

## Architecture

Two layers, like the original but in one small codebase:

```
web/  React + Vite chat UI  ──HTTP commands──▶  server/  Express harness (:8799)
   ▲                                              │  event bus → one SSE stream (/api/events)
   └────────────── single SSE stream ◀────────────┤  turn engine (streaming + tool loop)
                                                  │  permission broker (ask_user / run_command)
                                                  │  channel router (auto responder picker)
                                                  └─ JSON store in ~/.openpawbot (local-first)
```

- `server/agents.js` — the turn engine: message → Gemini stream → tool calls → approval cards → resume.
- `server/gemini.js` — thin REST client with SSE parsing, no SDK.
- `server/index.js` — HTTP API, SSE fan-out, static serving.
- `web/src/` — the chat shell: sidebar, streaming messages, model picker, cards.

## OpenMausBot vs OpenPawBot

| | OpenMausBot (original) | OpenPawBot (this repo) |
|---|---|---|
| Shape | Team of AI bots in a chat app | Same shape |
| Agents | Claude / Codex CLIs, Grok Build | Gemini API (free tier works), any Gemini model per bot |
| Apps | Electron desktop (mac/Win/Ubuntu) | Web app — runs in any phone or laptop browser |
| Compute | Cloud computer per bot (Boat), local VM, host control | Not included (roadmap) |
| Approvals | Permission broker with inline cards | ✅ ask_user + run_command cards, operator-level shell switch |
| Channels | Contexts with rosters, auto routing | ✅ channels, auto router on Flash Lite, @mentions |
| Connected apps | Composio marketplace (500+ apps) | Not included (roadmap) |
| Voice / TTS | ElevenLabs, Fish Audio, calls | Not included (roadmap) |
| Teams import/share, MCP, CLI, triggers | Yes | Not included (roadmap) |
| Storage | `~/.openmausbot`, local-first | `~/.openpawbot`, local-first |
| Codebase | Large TypeScript monorepo | ~1,200 lines, easy to read and hack on |
| License | Apache 2.0 | MIT |

## Roadmap ideas

- Memory per bot (persisted summaries) and long-term shared memory
- OpenAI-compatible provider option (OpenRouter free models, Groq, etc.)
- Scheduled triggers ("every morning, brief me") and webhooks
- A "computer" tool behind a Docker sandbox per bot

## License

MIT — see [LICENSE](LICENSE).
