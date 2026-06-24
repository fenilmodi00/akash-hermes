---
slug: hermes-akash-deployment
status: drafting
intent: clear
user-forks-resolved: [1B, 2A, 3A, MVP-mode, no-backups, no-tuning]
pending-action: write .omo/plans/hermes-akash-deployment.md (v3 MVP) → present brief → wait for user explicit okay
approach: v3 MVP — translate the existing docker-compose.yml to Akash SDL with minimal cuts and minimal additions. No Litestream backups (per user). No Cloudflare Tunnel (use Akash default ingress). No custom provider config. No build flags. Just: minimal cuts to slim the image + SDL with one persistent volume + deploy + verify. Docker Compose preserved as legacy. ~3 todos.
---

# Draft: hermes-akash-deployment (v3 MVP)

## User forks resolved (CLEAR path)

| # | Fork | Choice | Why |
| --- | --- | --- | --- |
| 1 | Product scope | **1B** — Chat + sessions + memory + skills via gateway; AkashML/Nebius as default presets | Full Hermes engine; AkashML/Nebius presets added later |
| 2 | Open source vs closed | **2A** — Stay open source under MIT | No provider catalog changes |
| 3 | Docker Compose | **3A** — Keep `docker-compose.yml` working for local dev | Less aggressive cuts; banner comment |
| 4 | MVP-first approach | **YES** — ship minimum viable product first | All "tuning" deferred to v2 of the Akash work |
| 5 | Backups | **NO** — explicit per user | No Litestream, no B2, no restore docs |
| 6 | Custom domain / TLS | **NO** for MVP — use Akash default ingress | Cloudflare Tunnel deferred to v2 |
| 7 | Custom provider config | **NO** for MVP — use existing provider keys | `custom_providers` injection deferred to v2 |

## Components (topology ledger — MVP scope)

| id | outcome | status | evidence |
| --- | --- | --- | --- |
| C1 | Minimal cuts (Electron, macOS, 3D libs, PTY, HermesWorld, community screens, dev-only configs) | active | `electron/`, `macos/`, `nix/`, `playground-ws-worker/`, screens list |
| C2 | SDL translated from `docker-compose.yml` | active | `docker-compose.yml:37-128`, `deploy/akash/SDL.yaml` (new) |
| C3 | ONE persistent volume (`agent-data` 10Gi beta3) | active | docker-compose volume `hermes-agent-data` |
| C4 | Akash default ingress (no Cloudflare) | active | SDL `global: true` on workspace :3000 |
| C5 | Minimal deployment README | active | `deploy/akash/README.md` (new) |
| C6 | Docker Compose preserved as legacy | active | `docker-compose.yml` with banner comment |

## Open assumptions (announced defaults — CLEAR path, MVP-mode)

| assumption | default adopted | rationale | reversible? |
| --- | --- | --- | --- |
| State backend | Keep SQLite on ONE persistent volume, no backups | MVP — user explicitly deferred backups | reversible (add Litestream + B2 in v2) |
| Persistent storage topology | ONE volume: `agent-data` (10Gi beta3) mounted at `/opt/data` in agent (RW) AND `/home/workspace/.hermes` in workspace (RO). No `workspace-uploads` volume — file uploads skipped for MVP | Simplest possible; mirrors docker-compose single shared volume pattern | reversible (add workspace-uploads + backup sidecar in v2) |
| Image registry | GHCR pinned to commit SHA | Same as docker-compose build | reversible |
| Domain + TLS | Akash default ingress (no custom domain, no Cloudflare) | MVP — user deferred TLS | reversible (add Cloudflare Tunnel in v2) |
| Resource sizing | agent: 1 vCPU / 2Gi RAM / 1Gi ephemeral; workspace: 1 vCPU / 2Gi RAM / 1Gi ephemeral; 10Gi persistent beta3 | Same as v2 | reversible |
| Single SDL with two services | YES — match docker-compose exactly | Simplest possible | reversible (add backup sidecar in v2) |
| Auth | `HERMES_PASSWORD` (workspace) + `API_SERVER_KEY` (gateway); fail-closed guard kept | Existing pattern | reversible |
| Provider keys | Whatever the operator provides in env (OpenAI, OpenRouter, Gemini, custom OpenAI-compatible) | No change from upstream; existing .env.example works | reversible (add AkashML/Nebius presets in v2) |
| Cuts scope | Minimal: Electron + macOS + 3D libs + HermesWorld + community screens + PTY + dev-only configs. Conductor + dev swarm + workspace-daemon + OAuth + Skills marketplace + MCP + Jobs + Operations STAY in code | User wants full Hermes engine, MVP just needs a deployable container | reversible (re-add if needed) |
| Docker Compose | KEEP with banner comment | User picked 3A | reversible |

## Findings (cited - path:lines)

### Existing docker-compose to translate

- `docker-compose.yml:37-128` — two services, one shared volume, env-driven config. The MVP SDL mirrors this 1:1 with Akash SDL syntax.
- `Dockerfile` — multi-stage Node.js 22 build. Drop Python3 from runtime stage since PTY is gone.
- `.env.example` — comprehensive env var list. MVP uses this directly.
- `docker-compose.dev.yml` — build overlay for local dev. Unchanged.
- `server-entry.js:25-82` — fail-closed guard for non-loopback bind. SDL must set `HOST=0.0.0.0` + `HERMES_PASSWORD`.

### Cuts rationale

- `electron/` — desktop wrapper, dead code in server container
- `macos/` — macOS-only launchd plist
- `nix/`, `.vscode/`, `.devcontainer/` — dev-only configs
- `install.sh`, `scripts/install-dashboard-service.sh`, `scripts/start-stable.sh`, `scripts/stop-stable.sh`, `scripts/start-hermes-workspace.ps1` — host install scripts
- `playground-ws-worker/` — separate Cloudflare Worker
- `src/screens/playground/`, `src/routes/playground.tsx`, `src/routes/world.tsx`, `src/routes/hermes-world.tsx`, `src/routes/echo-studio.tsx`, `src/screens/agora/`, `src/routes/agora.tsx`, `src/screens/vt-capital/`, `src/routes/vt-capital.tsx` — community experiments
- 3D libs (`@react-three/*`, `three`, `postprocessing`, `ecctrl`, `motion*`, `framer-motion`) — used by Electron splash + community screens
- `react-joyride` — cosmetic
- `puppeteer-extra-plugin-stealth` — Electron-only
- `src/server/terminal-sessions.ts`, `src/server/pty-helper.py` — PTY useless in container, drop Python3 dep
- `OVERNIGHT-PR-SHAKEDOWN.md` — obsolete

### Keep rationale

- Conductor (`src/server/conductor-*`, `src/server/swarm-missions.ts`, etc.) — full Hermes mission dispatch
- Dev swarm (swarm.yaml, swarm-* server modules) — code stays; UI may be unreachable in MVP (no conductor missions) but code path preserved
- Workspace daemon (`src/server/workspace-state-dir.ts`) — optional orchestration
- OAuth device-code (`src/routes/api/oauth-*`) — works in containers
- Skills marketplace (`src/screens/skills/`, `src/server/plugins-browser.ts`, `src/server/profiles-browser.ts`) — full 2,000+ skills browsing
- MCP (`src/server/mcp-hub/`, `src/routes/api/mcp-*`) — Model Context Protocol
- Jobs (`src/server/tasks-store.ts`) — cron, scheduled
- Operations (`src/screens/agents/operations-screen.tsx`) — agent personas
- Agent View (`src/components/agent-view/`) — live agent panel
- All other Hermes Agent features

## Decisions (with rationale)

1. **MVP is 3 todos, not 11.** Translate docker-compose to SDL + minimal cuts + smoke test. Everything else deferred.
2. **One persistent volume, not two.** Matches docker-compose. SQLite single-writer (agent), workspace reads.
3. **No backup sidecar.** Explicit per user. Data lost on lease close is accepted for MVP. Document in README.
4. **No workspace-uploads volume.** File browser can read agent state (RO) but cannot write user uploads for MVP. Document the limitation.
5. **No Cloudflare Tunnel.** Use Akash default ingress. Operator can add custom domain later via Cloudflare Tunnel (document as "next step" in README).
6. **No custom provider config.** Operator provides their own provider keys via env. AkashML/Nebius presets deferred to v2.
7. **No build flags.** Provider catalog unchanged from upstream.
8. **No container-safe API stubs.** Existing spawn logic in `/api/start-claude` and `/api/start-agent` will either work (s6-overlay handles it) or fail gracefully (catch the error in the smoke test). Fix only if it breaks.
9. **No direct API routing fast path.** Gateway handles all LLM calls. Direct routing deferred.
10. **Cuts are surgical.** Electron, macOS, 3D libs, HermesWorld, community screens, PTY, dev-only configs. Nothing else.

## Scope IN (MVP)

- Chat + SSE streaming (full feature)
- Sessions (full CRUD via gateway)
- Memory browser + markdown editor
- Skills browser (full marketplace)
- MCP support
- Conductor (gateway mission API)
- Operations
- Jobs (cron, scheduled)
- Agent View
- Dashboard
- Settings (providers, connection, theme)
- File browser (read-only of agent state)
- Auth middleware + password gate
- Multi-provider (whatever the operator configures)
- Docker Compose deployment (legacy, preserved)
- Akash deployment (MVP — minimal SDL, default ingress, no backups)

## Scope OUT (MVP — deferred to v2)

- Workspace uploads (file browser is read-only for MVP)
- Litestream backups
- Cloudflare Tunnel + custom domain
- AkashML/Nebius preset providers
- Build flags (`AKASH_ONLY_PROVIDERS`, `AKASH_MODE`)
- Container-safe API stubs
- Direct API routing fast path
- Backup-restore docs
- `.env.akash.template`
- `update-tunnel.sh` script
- Three-service SDL (no backup sidecar in MVP)
- Multi-region HA
- Auto-scaling

## Scope OUT (Must NOT have — across all versions)

- Electron desktop app
- macOS launchd plist
- Nix / VSCode / devcontainer
- HermesWorld multiplayer hub
- agora / vt-capital / echo-studio community experiments
- 3D libs (only used by removed screens)
- react-joyride
- puppeteer-extra-plugin-stealth
- OVERNIGHT-PR-SHAKEDOWN.md
- LiteFS / distributed SQLite
- PostgreSQL sidecar
- Multi-device sync / team collaboration (separate product)
- Cloud/hosted version (separate product)
- Tailscale-specific code paths

## Approval gate
status: awaiting-approval
pending-action: write .omo/plans/hermes-akash-deployment.md (v3 MVP) → present brief → wait for user explicit okay
approach: v3 MVP. 3 todos: (1) minimal cuts to slim the image; (2) write deploy/akash/SDL.yaml translated from docker-compose.yml with ONE persistent volume (no backup sidecar); (3) deploy to Akash testnet + smoke verify. No Litestream, no Cloudflare Tunnel, no custom provider config, no build flags. Docker Compose preserved. Plan at .omo/plans/hermes-akash-deployment.md.