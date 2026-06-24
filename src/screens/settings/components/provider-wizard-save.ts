/**
 * Save-handler helpers for the provider setup wizard.
 *
 * The wizard's `configExample` (sourced from the provider catalog) is a JSON
 * stringification of the Claude Code `~/.hermes/config.yaml` shape:
 *
 *   { auth: { profiles: { '<id>:default': { provider, apiKey } } },
 *     custom_providers: [ { name, base_url, api_key, api_mode }, ... ] }
 *
 * Native providers (anthropic, openai, google, openrouter, MiniMax) only carry
 * `auth.profiles`. OpenAI-compatible cloud providers (Nebius, AkashML) ALSO
 * carry `custom_providers` so the gateway can route requests to the correct
 * base_url.
 *
 * Persistence happens via POST `/api/config-patch`, which accepts a legacy
 * `{ config: { ... } }` body that gets `deepMerge`d into the existing
 * `config.yaml`. The merge recurses into plain objects (so sibling
 * `auth.profiles` entries are preserved) but replaces arrays (so the
 * wizard's `custom_providers` slice will overwrite any existing
 * custom_providers block — acceptable for v1 since users adding a cloud
 * provider via the wizard rarely have pre-existing custom_providers rows).
 *
 * The catalog's placeholders (e.g. `sk-nebius-your-key-here`) are
 * substituted with the user's API key before persistence so the YAML holds
 * a real credential rather than the catalog's display value.
 */

const CREDENTIAL_KEYS = ['apiKey', 'api_key', 'key', 'token'] as const

export type ParsedConfigExample = {
  /** Top-level config object parsed from the catalog's configExample JSON. */
  config: Record<string, unknown>
  /** Convenience flag — `true` when custom_providers is present. */
  hasCustomProviders: boolean
}

/**
 * Parse the wizard's `configExample` JSON string into a config object ready
 * for the legacy `{ config }` patch payload.
 *
 * Returns an empty object for missing/malformed input so callers can rely
 * on a defined `config` key.
 */
export function parseConfigExample(configExample: string): ParsedConfigExample {
  if (!configExample) return { config: {}, hasCustomProviders: false }

  let parsed: unknown
  try {
    parsed = JSON.parse(configExample)
  } catch {
    return { config: {}, hasCustomProviders: false }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { config: {}, hasCustomProviders: false }
  }

  const config = parsed as Record<string, unknown>
  return {
    config,
    hasCustomProviders: Array.isArray(config.custom_providers),
  }
}

/**
 * Substitute the user's API key into every known credential field
 * (`apiKey`, `api_key`, `key`, `token`) on the parsed configExample.
 *
 * Walks `auth.profiles` (plain objects) and `custom_providers` (array of
 * plain objects). Other shapes are left untouched so unrelated fields the
 * catalog may have added in the future stay intact. Entries with no
 * credential field are returned unchanged — we don't synthesize a key on
 * shapes that never asked for one.
 */
export function substituteApiKey(
  config: Record<string, unknown>,
  apiKey: string,
): Record<string, unknown> {
  // Deep clone so callers can keep using the original `config` after the
  // patch is computed (avoids accidental mutation through shared nested
  // references).
  const next = structuredClone(config)

  const auth = next.auth
  if (auth && typeof auth === 'object' && !Array.isArray(auth)) {
    const authRecord = auth as Record<string, unknown>
    const profiles = authRecord.profiles
    if (profiles && typeof profiles === 'object' && !Array.isArray(profiles)) {
      const nextProfiles: Record<string, unknown> = {}
      for (const [profileKey, profileValue] of Object.entries(
        profiles as Record<string, unknown>,
      )) {
        if (
          profileValue &&
          typeof profileValue === 'object' &&
          !Array.isArray(profileValue)
        ) {
          nextProfiles[profileKey] = withSubstitutedKey(
            profileValue as Record<string, unknown>,
            apiKey,
          )
        } else {
          nextProfiles[profileKey] = profileValue
        }
      }
      authRecord.profiles = nextProfiles
    }
  }

  const customProviders = next.custom_providers
  if (Array.isArray(customProviders)) {
    next.custom_providers = customProviders.map((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        return entry
      }
      return withSubstitutedKey(entry as Record<string, unknown>, apiKey)
    })
  }

  return next
}

function withSubstitutedKey(
  entry: Record<string, unknown>,
  apiKey: string,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...entry }
  for (const key of CREDENTIAL_KEYS) {
    if (key in next) {
      next[key] = apiKey
    }
  }
  return next
}