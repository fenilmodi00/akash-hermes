# Deploy Hermes Workspace on Akash (v3 MVP)

Akash Network is the primary deployment target for Hermes Workspace v3. This guide walks through the one-time setup, the SDL deploy, accessing the lease, and the MVP limitations.

> **Heads up:** v3 is intentionally minimal — one happy-path deployment, no backups, no custom domain, no provider presets. See [Limitations](#limitations) and [Next steps](#next-steps).

## Prerequisites

- **Akash CLI** — `akash` installed and on `$PATH`. See the [official install docs](https://akash.network/docs/operators/wallet/install-akash-cli) if you don't have it yet.
- **Funded Akash account** — your key must hold enough AKT to cover the deployment deposit + the lease's per-block pricing. Run `akash query bank balances <address>` to check.
- **Key name in your keyring** — the key you create with `akash keys add <name>`. Used in every `akash tx ... --from <name>` call below.
- **At least one LLM provider key** — `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `GOOGLE_API_KEY`, or whichever provider you actually use. Hermes Agent reads whichever matches the provider configured at setup time.
- **A reachable container registry** — the workspace image is built locally and pushed to GHCR (or another registry Akash providers will pull from).

## One-time setup

### 1. Build and push the workspace image

The workspace image is not published as `latest` for Akash deployments — you pin to a specific SHA so Akash providers can verify what they're running.

```bash
# From the repo root, build for amd64 (Akash providers are x86_64) and arm64
docker buildx build \
  --platform linux/amd64 \
  -t ghcr.io/<your-gh-org>/hermes-workspace:<sha> \
  --push \
  .

# Log the SHA — you'll need it for WORKSPACE_SHA below
echo "<sha>"
```

> Replace `<your-gh-org>` with your GitHub org (or username) and `<sha>` with the commit SHA you're deploying. The image must be `public` on GHCR or the lease will fail to pull it.

### 2. Set the required env vars

Export these in your shell before running the deploy transaction. They are interpolated into the SDL at submit time:

```bash
export API_SERVER_KEY="$(openssl rand -hex 32)"     # shared gateway auth
export HERMES_PASSWORD="$(openssl rand -hex 32)"    # workspace session secret
export WORKSPACE_SHA="<sha>"                        # the image tag you just pushed
export OPENAI_API_KEY="sk-..."                      # or OPENROUTER_API_KEY / GOOGLE_API_KEY
```

If you skip `OPENAI_API_KEY` (or any provider key) but still want hermes-agent to start, that's fine — chat just won't work until a provider is reachable. The agent falls back to whatever provider is configured in `~/.hermes/config.yaml` inside the persistent volume.

## Deploy

### 1. Submit the SDL

```bash
akash tx deployment create deploy/akash/SDL.yaml \
  --from <key-name> \
  --chain-id <chain-id> \
  --node <node-rpc> \
  --gas auto --gas-adjustment 1.3 -y
```

Use the testnet (`--chain-id akashnet-2` for mainnet is standard; `--chain-id sandbox-2` for testnet). See the [Akash network endpoints docs](https://akash.network/docs/operators/node/akash-node-endpoints) for current RPC URLs.

The CLI prints the deployment `dseq` (deployment sequence) — copy it.

### 2. Wait for bids

```bash
akash query market bid list --owner <your-address> --node <node-rpc>
```

Pick a bid (look at `price` — lower is cheaper; check the provider's audit status if you care). Note the provider address and the `gseq`/`oseq` from the bid.

### 3. Create the lease

```bash
akash tx market lease create \
  --dseq <dseq> --gseq 1 --oseq 1 \
  --provider <provider-address> \
  --from <key-name> \
  --chain-id <chain-id> \
  --node <node-rpc> \
  --gas auto --gas-adjustment 1.3 -y
```

### 4. Upload env vars and send the manifest

Akash doesn't interpolate env vars from your shell automatically — you pass them to the lease via the manifest. The cleanest path is to put env in a file and reference it:

```bash
cat > /tmp/akash-env.yaml <<EOF
- name: API_SERVER_KEY
  value: ${API_SERVER_KEY}
- name: HERMES_PASSWORD
  value: ${HERMES_PASSWORD}
- name: OPENAI_API_KEY
  value: ${OPENAI_API_KEY}
- name: WORKSPACE_SHA
  value: ${WORKSPACE_SHA}
EOF

akash tx deployment send-manifest deploy/akash/SDL.yaml \
  --dseq <dseq> \
  --from <key-name> \
  --chain-id <chain-id> \
  --node <node-rpc> \
  --gas auto --gas-adjustment 1.3 -y
```

> The `akash-env.yaml` snippet above is informational only — `akash tx deployment send-manifest` reads the SDL file directly. For provider-specific secrets, the canonical path is `provider-lease-exec` after the lease is live, or a CI-side manifest patcher. v3 keeps this simple: set env in the SDL via `${VAR}` references and supply them in your shell before `send-manifest`.

## Access

Once the lease is live (manifest accepted + containers started), get the ingress URL:

```bash
akash provider lease-status \
  --node <node-rpc> \
  --dseq <dseq> --gseq 1 --oseq 1 --provider <provider-address>
```

Look for the `services.workspace.uris[0]` field — that's the public Akash ingress hostname (e.g. `https://<random>.provider.akash.network`). Open it in a browser.

The workspace renders at the root path. Login is gated by `HERMES_PASSWORD` (the session cookie secret). On first visit you'll go through onboarding — pick the provider matching whichever key you set, then start chatting.

The agent gateway (:8642) and dashboard (:9119) are **not** publicly exposed — only the workspace can reach them via Akash's internal DNS (`http://agent:8642`, `http://agent:9119`). This is by design for the MVP: no extra auth surface to lock down.

## Limitations

- **No backups.** Closing the lease deletes the `agent-data` volume. There is no Litestream sidecar, no S3 upload, no off-lease copy. If you want to preserve state, `akash provider lease-shell --exec "/bin/sh"` before closing and `tar` `/opt/data` out.
- **No custom domain.** The workspace is published via Akash's default ingress. You cannot point your own hostname at it in v3 — Cloudflare Tunnel + custom DNS is deferred to v2.
- **No workspace uploads volume.** The legacy `hermes-workspace-files` volume is intentionally NOT mounted. The file browser is a read-only view of agent state. Upload/transfer/serve-user-content is out of scope for the MVP.
- **No provider presets.** The SDL targets Akash providers with `feat-persistent-storage: true` — there's no curated list of AkashML, Nebius, or specific hosts. Pick the cheapest bid that satisfies the placement attributes.
- **No build flags.** The workspace image is built once with all features; you can't trim features for an Akash-only deploy.
- **One global port.** Only the workspace's :3000 is globally exposed. The agent and dashboard are workspace-only.

## Cost estimate

At typical AKT prices (~$2-4/AKT) and the SDL's pricing block:

- `agent`: 250 uakt/block
- `workspace`: 200 uakt/block
- Total: ~450 uakt/block → ~1.18M uakt/day → ~$2-5/day at $3/AKT → **~$60-150/month** at current prices.

If that's higher than your self-hosted Docker bill, the MVP sizing is conservative (2 vCPU / 4Gi RAM total). The SDL is hand-editable — drop CPU to 0.5 units and RAM to 512Mi on each profile if you want to chase the $10-15/month floor the README's banner comment mentions. That target assumes AKT at the low end and aggressive bidding. **Treat the $10-15 as a planning lower bound, not a guarantee.**

The 10Gi persistent volume adds a one-time fee on lease creation (not per-block), typically ~$1-3 at current prices.

## Next steps

These are deferred to **v2** of the Akash deployment, not the v3 MVP:

- **Litestream backups** — continuous S3-compatible backup of the `agent-data` volume. Lease close stops the lease, not your data.
- **Cloudflare Tunnel** — publish the workspace behind a custom hostname with HTTPS. Lets you put it on `workspace.yourdomain.com` instead of the Akash default ingress.
- **AkashML / Nebius provider presets** — curated `attributes:` lists targeting specific hosts with verified NVMe + GPU availability.
- **Build flags** — `--features=akash` to trim the workspace image to just what the Akash deployment needs (no file uploads UI, no PTY hint surfaces, etc.).
- **Direct API routing** — publish the agent gateway (:8642) globally for API-only deployments (no UI), gated by `API_SERVER_KEY`.

If you need any of these now, pin to v2.x of the workspace and run via Docker Compose. The Docker path stays supported.
