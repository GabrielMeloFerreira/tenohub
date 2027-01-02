import { afterEach, describe, expect, it, vi } from 'vitest'

import { GET } from './route'

describe('assetlinks.json (app Android)', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('sem configuração: 404', () => {
    expect(GET().status).toBe(404)
  })

  it('com pacote e impressão digital válidos: o JSON que o Android espera', async () => {
    const fp = Array.from({ length: 32 }, () => 'ab').join(':')
    vi.stubEnv('ANDROID_PACKAGE_NAME', 'com.tenohub.app')
    vi.stubEnv('ANDROID_SHA256_FINGERPRINTS', `${fp}, invalida`)
    const body = await GET().json()
    expect(body[0].target).toEqual({ namespace: 'android_app', package_name: 'com.tenohub.app', sha256_cert_fingerprints: [fp.toUpperCase()] })
  })
})
