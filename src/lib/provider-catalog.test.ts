import { describe, expect, it } from 'vitest'

import {
  PROVIDER_CATALOG,
  buildConfigExample,
  getProviderInfo,
} from './provider-catalog'

describe('provider catalog — Nebius and AkashML', () => {
  it('exposes Nebius as a catalog entry', () => {
    const nebius = getProviderInfo('nebius')
    expect(nebius).not.toBeNull()
    expect(nebius?.name).toBe('Nebius')
    expect(nebius?.authTypes).toContain('api-key')
  })

  it('exposes AkashML as a catalog entry', () => {
    const akashml = getProviderInfo('akashml')
    expect(akashml).not.toBeNull()
    expect(akashml?.name).toBe('AkashML')
    expect(akashml?.authTypes).toContain('api-key')
  })

  it('keeps the seven legacy providers intact', () => {
    const ids = PROVIDER_CATALOG.map((provider) => provider.id)
    expect(ids).toEqual(
      expect.arrayContaining([
        'anthropic',
        'openai',
        'google',
        'openrouter',
        'minimax',
        'ollama',
        'atomic-chat',
      ]),
    )
  })

  it('appends Nebius and AkashML after the legacy entries', () => {
    const ids = PROVIDER_CATALOG.map((provider) => provider.id)
    const nebiusIndex = ids.indexOf('nebius')
    const akashmlIndex = ids.indexOf('akashml')
    const atomicChatIndex = ids.indexOf('atomic-chat')

    expect(nebiusIndex).toBeGreaterThan(atomicChatIndex)
    expect(akashmlIndex).toBeGreaterThan(nebiusIndex)
  })
})

describe('provider catalog — custom_providers config payload', () => {
  function parseConfigExample(providerId: string): {
    auth?: { profiles?: Record<string, { provider?: string; apiKey?: string }> }
    custom_providers?: Array<{ name?: string; base_url?: string; api_mode?: string }>
  } {
    const provider = getProviderInfo(providerId)
    expect(provider).not.toBeNull()
    const parsed = JSON.parse(provider!.configExample) as unknown
    expect(typeof parsed).toBe('object')
    return parsed as {
      auth?: { profiles?: Record<string, { provider?: string; apiKey?: string }> }
      custom_providers?: Array<{ name?: string; base_url?: string; api_mode?: string }>
    }
  }

  it('Nebius configExample contains both auth profile and custom_providers', () => {
    const parsed = parseConfigExample('nebius')
    expect(parsed.auth?.profiles?.['nebius:default']?.provider).toBe('nebius')
    expect(parsed.auth?.profiles?.['nebius:default']?.apiKey).toBeTruthy()

    const custom = parsed.custom_providers?.[0]
    expect(custom?.name).toBe('nebius')
    expect(custom?.base_url).toBe('https://api.tokenfactory.nebius.com/v1')
    expect(custom?.api_mode).toBe('chat_completions')
  })

  it('AkashML configExample contains both auth profile and custom_providers', () => {
    const parsed = parseConfigExample('akashml')
    expect(parsed.auth?.profiles?.['akashml:default']?.provider).toBe('akashml')
    expect(parsed.auth?.profiles?.['akashml:default']?.apiKey).toBeTruthy()

    const custom = parsed.custom_providers?.[0]
    expect(custom?.name).toBe('akashml')
    expect(custom?.base_url).toBe('https://api.akashml.com/v1')
    expect(custom?.api_mode).toBe('chat_completions')
  })

  it('buildConfigExample returns the full custom_providers payload for api-key', () => {
    const nebius = getProviderInfo('nebius')!
    const rendered = JSON.parse(buildConfigExample(nebius, 'api-key')) as {
      auth?: { profiles?: Record<string, { provider?: string }> }
      custom_providers?: Array<{ base_url?: string }>
    }
    expect(rendered.auth?.profiles?.['nebius:default']?.provider).toBe('nebius')
    expect(rendered.custom_providers?.[0]?.base_url).toBe(
      'https://api.tokenfactory.nebius.com/v1',
    )

    const akashml = getProviderInfo('akashml')!
    const renderedAkash = JSON.parse(buildConfigExample(akashml, 'api-key')) as {
      auth?: { profiles?: Record<string, { provider?: string }> }
      custom_providers?: Array<{ base_url?: string }>
    }
    expect(renderedAkash.auth?.profiles?.['akashml:default']?.provider).toBe('akashml')
    expect(renderedAkash.custom_providers?.[0]?.base_url).toBe(
      'https://api.akashml.com/v1',
    )
  })
})