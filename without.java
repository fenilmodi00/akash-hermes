Here is a comprehensive summary of all modifications, removals, and integrations made to the original repository to optimize it for a lightweight container deployment on the **Akash Network**:

---

## 🚫 Features & Files Removed (Pruning for Lightweight Deployment)
To make the codebase as small and efficient as possible for containerization, all local-host installation files, desktop app wrapping logic, and unused screens were removed:

1. **Desktop App Wrapper Logic**:
   * Removed Electron integration (`electron/main.cjs`, `electron/preload.cjs`, `electron/prod-server.cjs`, `electron/server-bundle.cjs`, `electron-builder.config.cjs`).
   * Removed macOS plist templates (`macos/com.hermes.workspace.plist.template`).
2. **Local Environment & Build Systems**:
   * Removed Nix OS development setup files (`flake.nix`, `flake.lock`, `nix/` directory).
   * Removed VSCode settings and dev-container configurations (`.vscode/`, `.devcontainer/`).
3. **Local Setup & Process Management Scripts**:
   * Removed local installation helper (`install.sh`).
   * Removed systemd service installer (`scripts/install-dashboard-service.sh`).
   * Removed local system process controllers (`scripts/start-stable.sh`, `scripts/stop-stable.sh`, `scripts/start-hermes-workspace.ps1`).
   * Removed `src/server/claude-agent.ts` (host shell-spawning tool launcher).
4. **Unused Pages & RPG Assets**:
   * Removed **HermesWorld** (multiplayer RPG environment) pages and 3D assets (`src/screens/playground/`, `src/routes/playground.tsx`, `src/routes/world.tsx`, `playground-ws-worker/`).
   * Removed **Agora** avatar and audio chat screens (`src/screens/agora/`, `src/routes/agora.tsx`).
   * Removed **VT Capital** finance dashboards (`src/screens/vt-capital/`, `src/routes/vt-capital.tsx`).
   * Removed **Echo Studio** audio-transcription page (`src/routes/echo-studio.tsx`).
   * Removed obsolete marketing/landing/early-access routes (`src/routes/early-access.tsx`, `src/routes/reserve.tsx`).

---

## 🛠️ Features Integrated & Modified

### 1. Provider Restrictions (AkashML & Nebius Only)
* **Onboarding & Settings screens**: Constrained memory and inference provider choices. The onboarding workflow and settings panels now only present **AkashML** and **Nebius** (completely hiding OpenAI, Gemini, Anthropic, Mistral, Ollama, etc.).
* **Updated Files**: 
  * [providers-screen.tsx](file:///home/nasri/hermes-workspace/src/screens/settings/providers-screen.tsx)
  * [provider-select-step.tsx](file:///home/nasri/hermes-workspace/src/components/onboarding/provider-select-step.tsx)
  * [provider-catalog.ts](file:///home/nasri/hermes-workspace/src/lib/provider-catalog.ts)

### 2. Preset Models Catalog
* Hardcoded preset models directly into the returned list of the `/api/models` endpoint so that they are immediately visible and selectable on the chat interface without requiring active discovery:
  * **AkashML presets**: `DeepSeek R1` and `DeepSeek V3`
  * **Nebius presets**: `Llama 3.1 8B`, `Llama 3.1 70B`, `Cosmos 3 Super Reasoner`, `GLM 5.2`, and `Nemotron 3 Nano Omni`
* **Updated Files**:
  * [models.ts](file:///home/nasri/hermes-workspace/src/routes/api/models.ts)

### 3. Direct API Inference Routing (Gateway Bypass)
* The gateway container does not natively run external models. The streaming route handler now intercepts any request targets starting with `akashml/` or `nebius/`, forces portable session mode, and routes the API calls directly to their providers.
* API keys (`AKASHML_API_KEY` or `NEBIUS_API_KEY`) are dynamically resolved from the server's environment variables or read from the config file (`~/.hermes/.env`).
* **Updated Files**:
  * [send-stream.ts](file:///home/nasri/hermes-workspace/src/routes/api/send-stream.ts)
  * [openai-compat-api.ts](file:///home/nasri/hermes-workspace/src/server/openai-compat-api.ts)

### 4. Container-Safe API Stubs
* When starting, the client attempts to hit `/api/start-claude` and `/api/start-agent` to launch background daemons. In a container setup, this is handled by s6-overlay / Docker entrypoints. We added stubs returning `already_running` to prevent router handler validation crashes.
* **Updated Files**:
  * [start-agent.ts](file:///home/nasri/hermes-workspace/src/routes/api/start-agent.ts)
  * [start-claude.ts](file:///home/nasri/hermes-workspace/src/routes/api/start-claude.ts)

### 5. Docker & Orchestration
* Created a deployment configuration [akash-deploy.yaml](file:///home/nasri/hermes-workspace/docker/akash-deploy.yaml) tailored for deploying the workspace and agent on the Akash Network.
* Modified [docker-compose.yml](file:///home/nasri/hermes-workspace/docker-compose.yml) to expose the dashboard port `9119` alongside the gateway port `8642` so that host-run dev servers can successfully communicate with containerized backend services.