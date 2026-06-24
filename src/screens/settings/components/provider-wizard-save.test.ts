import { describe, expect, it } from 'vitest'

import {
  parseConfigExample,
  substituteApiKey,
} from './provider-wizard-save'

describe('parseConfigExample', () => {
  it('returns an empty config for empty input', () => {
    expect(parseConfigExample('')).toEqual({
      config: {},
      hasCustomProviders: false,
    })
  })

  it('returns an empty config for malformed JSON', () => {
    expect(parseConfigExample('{ not json')).toEqual({
      config: {},
      hasCustomProviders: false,
    })
  })

  it('returns an empty config for non-object top-level JSON', () => {
    expect(parseConfigExample('null')).toEqual({
      config: {},
      hasCustomProviders: false,
    })
    expect(parseConfigExample('"string"')).toEqual({
      config: {},
      hasCustomProviders: false,
    })
    expect(parseConfigExample('[1,2,3]')).toEqual({
      config: {},
      hasCustomProviders: false,
    })
  })

  it('parses a native provider example (auth.profiles only)', () => {
    const configExample = JSON.stringify({
      auth: {
        profiles: {
          'anthropic:default': {
            provider: 'anthropic',
            apiKey: 'sk-your-key-here',
          },
        },
      },
    })

    const { config, hasCustomProviders } = parseConfigExample(configExample)
    expect(hasCustomProviders).toBe(false)
    expect(config).toEqual({
      auth: {
        profiles: {
          'anthropic:default': {
            provider: 'anthropic',
            apiKey: 'sk-your-key-here',
          },
        },
      },
    })
  })

  it('parses an OpenAI-compat cloud provider example (auth + custom_providers)', () => {
    const configExample = JSON.stringify({
      auth: {
        profiles: {
          'nebius:default': {
            provider: 'nebius',
            apiKey: 'sk-nebius-your-key-here',
          },
        },
      },
      custom_providers: [
        {
          name: 'nebius',
          base_url: 'https://api.tokenfactory.nebius.com/v1',
          api_key: 'sk-nebius-your-key-here',
          api_mode: 'chat_completions',
        },
      ],
    })

    const { config, hasCustomProviders } = parseConfigExample(configExample)
    expect(hasCustomProviders).toBe(true)
    expect(config).toEqual({
      auth: {
        profiles: {
          'nebius:default': {
            provider: 'nebius',
            apiKey: 'sk-nebius-your-key-here',
          },
        },
      },
      custom_providers: [
        {
          name: 'nebius',
          base_url: 'https://api.tokenfactory.nebius.com/v1',
          api_key: 'sk-nebius-your-key-here',
          api_mode: 'chat_completions',
        },
      ],
    })
  })
})

describe('substituteApiKey', () => {
  it('substitutes the user key into the auth.profiles entry', () => {
    const config = {
      auth: {
        profiles: {
          'anthropic:default': {
            provider: 'anthropic',
            apiKey: 'sk-your-key-here',
          },
        },
      },
    }
    const result = substituteApiKey(
      config as Record<string, unknown>,
      'sk-real-key',
    )
    expect(
      (result.auth as Record<string, Record<string, Record<string, unknown>>>)
        .profiles['anthropic:default'].apiKey,
    ).toBe('sk-real-key')
  })

  it('substitutes inline api_key on custom_providers entries (catalog pattern)', () => {
    const config = {
      custom_providers: [
        {
          name: 'nebius',
          base_url: 'https://api.tokenfactory.nebius.com/v1',
          api_key: 'sk-nebius-your-key-here',
          api_mode: 'chat_completions',
        },
      ],
    }
    const result = substituteApiKey(
      config as Record<string, unknown>,
      'sk-real-key',
    )
    const entries = result.custom_providers as Array<Record<string, unknown>>
    expect(entries[0]).toEqual({
      name: 'nebius',
      base_url: 'https://api.tokenfactory.nebius.com/v1',
      api_key: 'sk-real-key',
      api_mode: 'chat_completions',
    })
  })

  it('substitutes BOTH auth.profiles.apiKey and custom_providers.api_key in one pass', () => {
    const config = {
      auth: {
        profiles: {
          'nebius:default': {
            provider: 'nebius',
            apiKey: 'sk-nebius-your-key-here',
          },
        },
      },
      custom_providers: [
        {
          name: 'nebius',
          base_url: 'https://api.tokenfactory.nebius.com/v1',
          api_key: 'sk-nebius-your-key-here',
        },
      ],
    }
    const result = substituteApiKey(
      config as Record<string, unknown>,
      'sk-real-key',
    )

    const profile = (
      result.auth as Record<string, Record<string, Record<string, unknown>>>
    ).profiles['nebius:default']
    expect(profile.apiKey).toBe('sk-real-key')

    const entries = result.custom_providers as Array<Record<string, unknown>>
    expect(entries[0].api_key).toBe('sk-real-key')
  })

  it('preserves non-credential fields (name, base_url, api_mode)', () => {
    const config = {
      custom_providers: [
        {
          name: 'akashml',
          base_url: 'https://api.akashml.com/v1',
          api_key: 'placeholder',
          api_mode: 'chat_completions',
        },
      ],
    }
    const result = substituteApiKey(
      config as Record<string, unknown>,
      'sk-real',
    )
    const entry = (result.custom_providers as Array<Record<string, unknown>>)[0]
    expect(entry.name).toBe('akashml')
    expect(entry.base_url).toBe('https://api.akashml.com/v1')
    expect(entry.api_mode).toBe('chat_completions')
  })

  it('replaces every known credential key when multiple are present', () => {
    const config = {
      auth: {
        profiles: {
          p: {
            apiKey: 'placeholder',
            api_key: 'placeholder',
            key: 'placeholder',
            token: 'placeholder',
          },
        },
      },
    }
    const result = substituteApiKey(
      config as Record<string, unknown>,
      'real',
    )
    const entry = (
      (result.auth as Record<string, Record<string, Record<string, unknown>>>)
        .profiles.p
    )
    expect(entry.apiKey).toBe('real')
    expect(entry.api_key).toBe('real')
    expect(entry.key).toBe('real')
    expect(entry.token).toBe('real')
  })

  it('leaves entries with no credential field untouched (no synthesis)', () => {
    const config = {
      auth: { profiles: { p: { provider: 'anthropic' } } },
    }
    const result = substituteApiKey(
      config as Record<string, unknown>,
      'real',
    )
    const entry = (
      (result.auth as Record<string, Record<string, Record<string, unknown>>>)
        .profiles.p
    )
    // No credential key was present, so nothing is injected and the entry
    // passes through verbatim.
    expect(entry).toEqual({ provider: 'anthropic' })
  })

  it('handles missing auth and missing custom_providers gracefully', () => {
    expect(substituteApiKey({}, 'real')).toEqual({})
  })

  it('does not mutate the input config', () => {
    const config = {
      auth: {
        profiles: {
          'anthropic:default': {
            provider: 'anthropic',
            apiKey: 'placeholder',
          },
        },
      },
    }
    const snapshot = JSON.stringify(config)
    substituteApiKey(config as Record<string, unknown>, 'real')
    expect(JSON.stringify(config)).toBe(snapshot)
  })

  it('handles custom_providers entries that are not plain objects', () => {
    const config = {
      custom_providers: [
        { name: 'ok', base_url: 'https://x.test/v1' },
        null,
        'not-an-object',
        ['nested-array'],
      ],
    }
    const result = substituteApiKey(
      config as Record<string, unknown>,
      'real',
    )
    const entries = result.custom_providers as Array<unknown>
    expect(entries).toHaveLength(4)
    // 'ok' has no credential field, so it passes through unchanged.
    expect(entries[0]).toEqual({ name: 'ok', base_url: 'https://x.test/v1' })
    expect(entries[1]).toBeNull()
    expect(entries[2]).toBe('not-an-object')
    expect(entries[3]).toEqual(['nested-array'])
  })
})