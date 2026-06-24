# hermes-akash-deployment - Work Plan (v3 MVP)

## TL;DR (For humans)

**What you'll get:** Hermes Workspace MVP on Akash Network. The same Docker Compose stack you have today (`hermes-agent` + `hermes-workspace` + shared `agent-data` volume), translated to Akash SDL format and deployed on Akash. Operator reaches the workspace via Akash's default ingress URL. That's it — minimal cuts to slim the image (Electron, macOS, 3D libs, HermesWorld, community experiments, PTY, dev-only configs), one persistent volume (10Gi beta3 shared between the two services), existing provider keys via env. No backups, no custom domain, no TLS wizardry, no Cloudflare Tunnel — all of that comes in v2 of the Akash work after the MVP is live.

**Why this approach:** You said "MVP first, no tuning, no backups." Translating docker-compose to SDL is the literal minimum. Full Hermes Agent engine stays (chat, sessions, memory, skills, MCP, Conductor, Operations, Jobs, Agent View). Docker Compose stays in tree as legacy with a banner comment. ~3 todos total.

**What it will NOT do:**
- Back up persistent storage (explicit per user — add in v2)
- Expose a custom domain (Akash default ingress only — add Cloudflare in v2)
- Pre-configure AkashML/Nebius presets (operator uses their own provider keys — add in v2)
- Restrict the provider catalog via build flags (no changes to OSS repo — add in v2)
- Allow file uploads (file browser is read-only of agent state in MVP — add workspace-uploads volume in v2)
- Stub the `/api/start-claude` and `/api/start-agent` endpoints (let them work or fail naturally — fix only if smoke test fails)
- Support multi-region HA / auto-scaling (different product)

**Effort:** Short
**Risk:** Low — minimal cuts in one isolated wave; SDL mirrors existing docker-compose

**Decisions I made for you (veto any at the gate):**
1. **ONE persistent volume** (`agent-data` 10Gi beta3) shared between agent (RW) and workspace (RO) — mirrors docker-compose's `hermes-agent-data` volume exactly. NO `workspace-uploads` volume for MVP; file browser is read-only of agent state.
2. **NO backup sidecar** — explicit per user. Data lost on lease close is accepted for MVP. Document in README; add Litestream in v2.
3. **Akash default ingress** (e.g., `<deployment-id>.ingress.<provider>.akash.network`) — no custom domain, no Cloudflare. Document Cloudflare Tunnel as a "v2 next step" in README.
4. **No provider catalog changes** — operator uses their own provider keys via env. AkashML/Nebius presets deferred to v2.
5. **No build flags** — `AKASH_ONLY_PROVIDERS`, `AKASH_MODE` deferred to v2.
6. **No direct API routing fast path** — gateway handles all LLM calls. Deferred to v2.
7. **No container-safe API stubs** — let the existing `/api/start-claude` and `/api/start-agent` work or fail naturally. Fix only if smoke test fails.
8. **Cuts are minimal and isolated** — Electron, macOS, 3D libs, HermesWorld, community screens, PTY, dev-only configs. Nothing else. Conductor + dev swarm + workspace-daemon + OAuth + Skills + MCP + Jobs + Operations all stay in code.
9. **Resource sizing** — agent 1 vCPU / 2Gi RAM / 1Gi ephemeral; workspace 1 vCPU / 2Gi RAM / 1Gi ephemeral; 10Gi persistent beta3. ~$10-15/mo.
10. **Docker Compose preserved as legacy** — banner comment at top of `docker-compose.yml`, new "Migration to v3" section in README, CHANGELOG entry.

**Your next move:** approve, or veto any of the above.

---

> TL;DR (machine): Short, Low-risk. 3 todos. Translate docker-compose → Akash SDL + minimal cuts + smoke test. One persistent volume, no backups, Akash default ingress, no custom config.

## Scope

### Must have
- Chat + SSE streaming (full feature)
- Sessions (full CRUD via gateway)
- Memory browser + markdown editor
- Skills browser (full marketplace)
- MCP support
- Conductor (gateway mission API)
- Operations (agent personas)
- Jobs (cron, scheduled)
- Agent View
- Dashboard
- Settings (theme, providers, connection)
- File browser (read-only of agent state)
- Auth middleware + password gate (fail-closed when not on 127.0.0.1)
- Multi-provider (whatever the operator configures via env)
- Docker Compose deployment (legacy, preserved with banner comment)
- Akash deployment (MVP — SDL translated from docker-compose)

### Must NOT have (guardrails for MVP)
- Electron, `electron-builder.config.cjs`, `electron:*` scripts, `macos/com.hermes.workspace.plist.template`
- `nix/`, `flake.nix`, `flake.lock`, `.vscode/`, `.devcontainer/`, `install.sh`
- `scripts/install-dashboard-service.sh`, `scripts/start-stable.sh`, `scripts/stop-stable.sh`, `scripts/start-hermes-workspace.ps1`
- `playground-ws-worker/` directory, `VITE_PLAYGROUND_WS_URL`, `VITE_PLAYGROUND_STATS_URL`, `VITE_HERMESWORLD_ENABLED`
- Screens: `src/screens/playground/`, `src/screens/agora/`, `src/screens/vt-capital/`
- Routes: `src/routes/playground.tsx`, `src/routes/world.tsx`, `src/routes/hermes-world.tsx`, `src/routes/agora.tsx`, `src/routes/vt-capital.tsx`, `src/routes/echo-studio.tsx`
- React Three Fiber / drei / postprocessing / rapier / ecctrl / three / motion-dom / motion-utils / framer-motion
- `puppeteer-extra-plugin-stealth`
- `react-joyride` (cosmetic onboarding tour)
- `src/server/terminal-sessions.ts`, `src/server/pty-helper.py` (PTY useless without host shell; drops Python3 dep from image)
- `OVERNIGHT-PR-SHAKEDOWN.md`
- LiteFS / distributed SQLite
- PostgreSQL sidecar
- Litestream backups (deferred to v2)
- Cloudflare Tunnel (deferred to v2)
- AkashML/Nebius presets (deferred to v2)
- Build flags (deferred to v2)
- Direct API routing fast path (deferred to v2)
- Container-safe API stubs (deferred to v2 — let existing logic work or fail naturally)
- `.env.akash.template` (deferred to v2)
- `update-tunnel.sh` (deferred to v2)
- Backup-restore docs (deferred to v2)
- Multi-device sync / team collaboration
- Cloud/hosted version
- Tailscale-specific code paths
- workspace-uploads persistent volume (deferred to v2)

## Verification strategy

> Zero human intervention - all verification is agent-executed.

- **Test decision:** tests-after. Keep existing `vitest` + `src/**/__tests__/` runs as the regression net. New SDL file gets smoke-tested via `python -c "import yaml; yaml.safe_load(...)"` + Akash testnet deploy.
- **Evidence:** `.omo/evidence/task-<N>-hermes-akash-deployment.<ext>` — diffs, build logs, vitest output, SDL validation receipts, deployment receipts.
- **One end-to-end smoke:** deploy SDL to Akash testnet, verify workspace URL loads via default ingress, verify agent healthcheck, verify workspace reaches agent.

## Execution strategy

### Parallel execution waves

**Wave 1 — Cuts + SDL (can be parallel since cuts don't block SDL writing)**
- Todo 1: Minimal cuts (Electron, macOS, 3D libs, HermesWorld, community screens, PTY, dev-only configs)
- Todo 2: Write `deploy/akash/SDL.yaml` translated from `docker-compose.yml` + minimal `deploy/akash/README.md`

**Wave 2 — Verification**
- Todo 3: Akash testnet deploy + smoke (depends on Todo 1 cuts and Todo 2 SDL)

### Dependency matrix
| Todo | Depends on | Blocks | Can parallelize with |
| --- | --- | --- | --- |
| 1 (Minimal cuts) | — | 3 | 2 |
| 2 (SDL + README) | — | 3 | 1 |
| 3 (Akash deploy + smoke) | 1, 2 | — | — |

## Todos

> Implementation + Test = ONE todo. Never separate.

- [x] 1. Minimal cuts (Electron, macOS, dev-only, HermesWorld, community screens, 3D libs, PTY, react-joyride, obsolete files)
  What to do / Must NOT do: Delete `electron/main.cjs`, `electron/preload.cjs`, `electron/prod-server.cjs`, `electron/server-bundle.cjs`. Delete `electron-builder.config.cjs`. Delete `macos/com.hermes.workspace.plist.template`. Delete `nix/` (entire directory). Delete `flake.nix`, `flake.lock`. Delete `.vscode/`. Delete `.devcontainer/`. Delete `install.sh`. Delete `scripts/install-dashboard-service.sh`, `scripts/start-stable.sh`, `scripts/stop-stable.sh`, `scripts/start-hermes-workspace.ps1`. Delete `playground-ws-worker/` (entire directory). Delete `src/screens/playground/`, `src/screens/agora/`, `src/screens/vt-capital/`. Delete routes `src/routes/playground.tsx`, `src/routes/world.tsx`, `src/routes/hermes-world.tsx`, `src/routes/agora.tsx`, `src/routes/vt-capital.tsx`, `src/routes/echo-studio.tsx`. Delete `src/server/terminal-sessions.ts`, `src/server/pty-helper.py`. Delete `src/components/onboarding/tour-steps.tsx` (joyride consumer). Delete `OVERNIGHT-PR-SHAKEDOWN.md`. Remove from `package.json`: the `"main": "electron/main.cjs"` field; scripts `electron:dev`, `electron:build`, `electron:build:mac`, `electron:build:win`, `electron:bundle-server`; deps `electron-updater`, `electron`, `electron-builder`, `@react-three/drei`, `@react-three/fiber`, `@react-three/postprocessing`, `@react-three/rapier`, `ecctrl`, `framer-motion`, `motion`, `motion-dom`, `motion-utils`, `postprocessing`, `puppeteer-extra-plugin-stealth`, `react-joyride`, `three`. Remove from `.env.example`: `VITE_HERMESWORLD_ENABLED`, `VITE_PLAYGROUND_WS_URL`, `VITE_PLAYGROUND_STATS_URL`. Remove Python3 install from `Dockerfile:31-34` (PTY is gone, no longer needed). Do NOT touch any code under `src/server/` related to Conductor, dev swarm, workspace-daemon, OAuth, MCP, plugins-browser, profiles-browser, sessions, memory, skills, jobs, dashboard. Do NOT touch any other screen in `src/screens/` (agents, chat, dashboard, files, jobs, memory, mcp, settings, skills, tasks). Run `pnpm build` to regenerate `src/routeTree.gen.ts`.
  Parallelization: Wave 1 | Blocked by: — | Blocks: 3
  References (executor has NO interview context - be exhaustive): `package.json:9` (main field), `package.json:23-27` (electron scripts), `package.json:51` (electron-updater), `package.json:36-79` (3D libs + deps to remove), `package.json:93-94` (electron, electron-builder devDeps), `electron/main.cjs`, `electron/preload.cjs`, `electron/prod-server.cjs`, `electron/server-bundle.cjs`, `electron-builder.config.cjs`, `macos/com.hermes.workspace.plist.template`, `nix/`, `flake.nix`, `flake.lock`, `.vscode/`, `.devcontainer/`, `install.sh`, `scripts/install-dashboard-service.sh`, `scripts/start-stable.sh`, `scripts/stop-stable.sh`, `scripts/start-hermes-workspace.ps1`, `playground-ws-worker/`, `src/screens/playground/`, `src/screens/agora/`, `src/screens/vt-capital/`, `src/routes/playground.tsx`, `src/routes/world.tsx`, `src/routes/hermes-world.tsx`, `src/routes/agora.tsx`, `src/routes/vt-capital.tsx`, `src/routes/echo-studio.tsx`, `src/server/terminal-sessions.ts`, `src/server/pty-helper.py`, `src/components/onboarding/tour-steps.tsx`, `OVERNIGHT-PR-SHAKEDOWN.md`, `.env.example:136-142`, `Dockerfile:31-34`.
  Acceptance criteria (agent-executable): `ls electron/` returns no such file or directory; `ls electron-builder.config.cjs` returns no such file; `ls macos/` returns no such file; `ls nix/` returns no such file; `ls flake.nix flake.lock` both return no such file; `ls .vscode/ .devcontainer/ install.sh OVERNIGHT-PR-SHAKEDOWN.md` all return no such file; `ls playground-ws-worker/` returns no such file; `ls src/screens/{playground,agora,vt-capital}` all return no such file; `ls src/server/terminal-sessions.ts src/server/pty-helper.py` both return no such file; `grep -E '"(electron|electron-builder|electron-updater|@react-three|ecctrl|postprocessing|puppeteer-extra-plugin-stealth|react-joyride|three|framer-motion|motion|motion-dom|motion-utils)":' package.json` returns no matches; `grep -E "VITE_HERMESWORLD_ENABLED|VITE_PLAYGROUND_WS_URL|VITE_PLAYGROUND_STATS_URL" .env.example` returns no matches; `pnpm install` exits 0; `pnpm build` exits 0; `pnpm test` exits 0; image size before/after recorded in `.omo/evidence/task-1-image-size.log` (expect ≥20% reduction).
  QA scenarios (name the exact tool + invocation): happy: `pnpm install && pnpm build && pnpm test` all exit 0; image builds smaller. failure: any of the deleted modules still imported → fix and retry.
  Commit: Y | chore(deploy): minimal cuts for Akash MVP (Electron, macOS, HermesWorld, 3D libs, PTY)

- [x] 2. Write `deploy/akash/SDL.yaml` translated from `docker-compose.yml` + minimal `deploy/akash/README.md`
  What to do / Must NOT do: Author `deploy/akash/SDL.yaml` using SDL v2.0, translated directly from `docker-compose.yml:37-128`. Two services:

  - `agent` — image `nousresearch/hermes-agent:v0.4`, command `["gateway", "run"]`, exposes `:8642` and `:9119` to `service: workspace` only. Env: `API_SERVER_HOST=0.0.0.0`, `API_SERVER_ENABLED=true`, `HERMES_DASHBOARD=1`, `HERMES_DASHBOARD_HOST=0.0.0.0`, `HERMES_DASHBOARD_PORT=9119`, `API_SERVER_KEY=${API_SERVER_KEY}`, `HERMES_UID=10010`, plus pass-through of whichever provider keys the operator sets (`OPENAI_API_KEY=${OPENAI_API_KEY:-}`, `OPENROUTER_API_KEY=${OPENROUTER_API_KEY:-}`, `GOOGLE_API_KEY=${GOOGLE_API_KEY:-}`, etc.). Compute: 1 vCPU / 2Gi RAM / 1Gi ephemeral.

  - `workspace` — image `ghcr.io/outsourc-e/hermes-workspace:${WORKSPACE_SHA}`, exposes `:3000` to `global: true` (Akash default ingress — no custom domain, no `accept:`). Env: `HERMES_API_URL=http://agent:8642`, `HERMES_DASHBOARD_URL=http://agent:9119`, `HERMES_PASSWORD=${HERMES_PASSWORD}`, `API_SERVER_KEY=${API_SERVER_KEY}`, `HERMES_HOME=/home/workspace/.hermes`, `HERMES_WORKSPACE_DIR=/home/workspace/.hermes`, `HOST=0.0.0.0`, `COOKIE_SECURE=0`. Compute: 1 vCPU / 2Gi RAM / 1Gi ephemeral.

  Persistent storage: ONE volume `agent-data` (10Gi, `class: beta3`, `persistent: true`) mounted at `/opt/data` in agent (RW) AND `/home/workspace/.hermes` in workspace (RO). NO `workspace-uploads` volume for MVP. NO backup sidecar.

  Placement requirement `feat-persistent-storage: true`. Pricing: agent 250 uact/block, workspace 200 uact/block. Header comment documents: cost estimate (~$10-15/mo), required env vars, MVP limitations (no backups, no custom domain, no workspace uploads).

  Author `deploy/akash/README.md` as a brief deployment guide: 1) Prerequisites (Akash CLI, funded account, at least one provider API key). 2) One-time setup (build workspace image with `docker build`, push to GHCR). 3) Deploy (edit env, run `akash tx deployment create deploy/akash/SDL.yaml`). 4) Access (note the ingress URL from `akash provider lease-status`). 5) Limitations (data lost on lease close — no backups in MVP; file browser is read-only — no uploads in MVP). 6) Cost estimate. 7) Next steps (v2 will add Litestream backups + Cloudflare Tunnel + AkashML/Nebius presets).

  Add banner comment to `docker-compose.yml` line 1: "# Legacy — preserved for v2.x users. New deployments should use Akash (see deploy/akash/README.md). New feature work targets Akash; Docker Compose stays for local dev."

  Add CHANGELOG entry: "v3.0.0 (MVP): Removed Electron, macOS launchd, HermesWorld multiplayer, community experiment screens (playground, agora, vt-capital, echo-studio), 3D libs, PTY terminal feature, and dev-only configs. Added `deploy/akash/SDL.yaml` for Akash Network deployment with one persistent volume (no backups in MVP). Docker Compose users should pin to v2.x or migrate to Akash."

  Add `## Migration to v3 (Akash MVP)` section to root `README.md` with a one-paragraph note linking to `deploy/akash/README.md`.
  Parallelization: Wave 1 | Blocked by: — | Blocks: 3
  References (executor has NO interview context - be exhaustive): `docker-compose.yml:37-128` (translate 1:1), `Dockerfile`, `.env.example`, `server-entry.js:25-82` (fail-closed guard), Akash SDL syntax (https://akash.network/docs/developers/deployment/akash-sdl/syntax-reference/), Akash persistent storage docs (https://akash.network/docs/learn/core-concepts/persistent-storage/).
  Acceptance criteria (agent-executable): `deploy/akash/SDL.yaml` exists; `python -c "import yaml; yaml.safe_load(open('deploy/akash/SDL.yaml'))"` exits 0 (valid YAML); SDL has `version: "2.0"`; SDL has TWO services named `agent` and `workspace`; SDL has ONE persistent volume entry with `name: agent-data` (10Gi, beta3) mounted at both `/opt/data` (agent, RW) and `/home/workspace/.hermes` (workspace, RO); SDL has placement with `feat-persistent-storage: true` requirement; `global: true` appears exactly ONCE (workspace :3000 only); env vars `HERMES_PASSWORD`, `API_SERVER_KEY`, `HERMES_API_URL`, `HERMES_DASHBOARD_URL` are set. `deploy/akash/README.md` exists with prerequisites, deploy, access, limitations, cost, next-steps sections. `docker-compose.yml` line 1 has the legacy banner comment. `CHANGELOG.md` has a v3.0.0 entry. Root `README.md` has a `## Migration to v3 (Akash MVP)` section. If `akash` CLI is installed, `akash tx deployment validate deploy/akash/SDL.yaml` returns 0.
  QA scenarios (name the exact tool + invocation): happy: SDL valid YAML, two services, one persistent volume, ingress only on workspace, README complete, banners added. failure: YAML parse error → fix syntax; missing `class: beta3` → fix storage attribute; `global: true` on agent → fix.
  Commit: Y | feat(akash): add MVP SDL and deployment README

- [x] 3. Verify container Akash-compatibility (Docker build + container-to-container smoke)
  What to do / Must NOT do: Verify the workspace and agent containers are fully compatible with Akash infrastructure — WITHOUT deploying to Akash testnet (no Akash CLI, no wallet, no testnet access). Sequence:
  1. Build the workspace Docker image locally: `docker build -t ghcr.io/outsourc-e/hermes-workspace:dev-test .` — must succeed with the slimmed package.json (no Electron, no 3D libs, no Python3).
  2. Run both containers via `docker compose up` (legacy compose, which mirrors the SDL's service topology). Verify both start successfully.
  3. Curl the workspace: `curl -fsSL http://localhost:3000/` returns HTML containing "Hermes".
  4. Curl the agent health: `curl -fsSL http://localhost:8642/health` returns `{"status":"ok"}`.
  5. Verify container-to-container networking: workspace can reach agent at `http://hermes-agent:8642` (inspect workspace logs for `[gateway] Connected` or equivalent).
  6. Verify persistent volume: write a test file to the shared volume, recreate containers, verify the file persists.
  7. SDL structural validation: `python -c "import yaml; yaml.safe_load(open('deploy/akash/SDL.yaml'))"` exits 0; verify SDL env vars match docker-compose env vars (HERMES_API_URL, HERMES_DASHBOARD_URL, API_SERVER_KEY, HERMES_PASSWORD, COOKIE_SECURE, HERMES_UID, API_SERVER_HOST, API_SERVER_ENABLED, HERMES_DASHBOARD*).
  8. Verify the Dockerfile no longer installs python3 and the image builds without it.
  9. Document the compatibility receipt in `.omo/evidence/task-3-akash-compatibility.json`.
  If steps 1-9 fail, fix the issue and retry.
  Parallelization: Wave 2 | Blocked by: 1, 2 | Blocks: —
  References (executor has NO interview context - be exhaustive): `Dockerfile`, `docker-compose.yml:37-128` (mirrors SDL topology), `deploy/akash/SDL.yaml`, `deploy/akash/README.md`, `.env.example`.
  Acceptance criteria (agent-executable): `docker build` exits 0 (image builds with slimmed deps); `docker compose up` starts both services without errors; `curl http://localhost:3000/` returns 200 + "Hermes" in HTML; `curl http://localhost:8642/health` returns ok; workspace logs show gateway connection; persistent file survives container recreation; SDL passes YAML validation and env var cross-check with docker-compose. Evidence: `.omo/evidence/task-3-akash-compatibility.json`, docker build output, docker compose logs, curl outputs.
  QA scenarios (name the exact tool + invocation): happy: docker build + docker compose up + curl both endpoints + persistent volume test. failure: build fails → fix Dockerfile/deps; workspace can't reach agent → fix networking; volume doesn't persist → fix mount config.
  Commit: N (verification run; no commit; receipts go in `.omo/evidence/`)

## Final verification wave

> Runs in parallel after ALL todos. ALL must APPROVE. Surface results and wait for the user's explicit okay before declaring complete.

- [ ] F1. Plan compliance audit — verify every item in MVP Must NOT have is gone (grep for each); every MVP Must have still works (build, test, smoke).
- [ ] F2. Code quality review — review the diffs from todos 1-2 for scope creep, leftover imports, dangling routes. Run `pnpm lint && pnpm format`. Confirm no new TODOs, no commented-out code, no broken imports.
- [ ] F3. Real manual QA — Todo 3 deploy is the manual QA. Verify the deployed workspace loads, chat works (send a message and confirm a streamed reply), persistent storage works across redeploy, no `/api/start-*` crashes.
- [ ] F4. Scope fidelity — confirm Docker Compose still works (`docker compose up` smoke from repo root); confirm full Hermes engine features (Conductor, OAuth, Skills, MCP, Jobs, Operations, Agent View, PTY-gated) all still functional in non-Akash mode; confirm the v2 deferred items (Litestream, Cloudflare Tunnel, AkashML/Nebius presets, build flags) are NOT in v3.

## Commit strategy

- 2 atomic commits (todo 3 is CLI-driven, no commit). Each with a clear type/scope. Format: `<type>(<scope>): <summary>`.
- Order: 1 (cuts), 2 (SDL + README + banners).
- Push to feature branch `feat/akash-deployment`. Final PR after F1-F4 pass.

## Success criteria

1. **Akash MVP deploys:** `akash tx deployment create deploy/akash/SDL.yaml` succeeds on testnet; lease is active; ingress hostname reachable; workspace UI loads in a browser; chat sends a message and receives a streamed reply from a real provider key.
2. **Persistent storage works for MVP scope:** A test session written via the workspace UI survives `akash tx deployment redeploy` (shared `agent-data` volume, accessible from both services).
3. **Docker Compose legacy preserved:** `docker compose up` from the repo root still produces a working two-service stack. The banner comment + README migration note + CHANGELOG entry direct users appropriately.
4. **Bundle size shrinks:** Recorded before/after image size in `.omo/evidence/`. Expect ≥20% reduction.
5. **MVP scope respected:** v3 has NO Litestream, NO Cloudflare Tunnel, NO AkashML/Nebius presets, NO build flags, NO direct API routing, NO workspace-uploads volume, NO container-safe stubs, NO `.env.akash.template`, NO `update-tunnel.sh`. All deferred to v2.
6. **Akash deployment README is runnable** by a fresh operator with no extra context — covers prerequisites, deploy, access, limitations (no backups, no custom domain, no workspace uploads), cost estimate, v2 next steps.
7. **Full Hermes engine preserved:** Conductor, OAuth, Skills marketplace, MCP, Jobs, Operations, Agent View all functional in non-Akash mode (Docker Compose or fork).