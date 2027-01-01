/*
 * GET /.well-known/assetlinks.json (reescrito para cá no next.config) — prova para o
 * Android que o app da Play Store (TWA) é deste site, para abrir em tela cheia sem a
 * barra do navegador. Configure ANDROID_PACKAGE_NAME e ANDROID_SHA256_FINGERPRINTS
 * (impressões SHA-256 do certificado de assinatura, separadas por vírgula). Ver README.
 */
export const dynamic = 'force-dynamic'

export function GET() {
  const pkg = process.env.ANDROID_PACKAGE_NAME?.trim()
  const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? '')
    .split(',')
    .map((f) => f.trim().toUpperCase())
    .filter((f) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(f))
  if (!pkg || fingerprints.length === 0) return new Response('Not found', { status: 404 })

  return Response.json(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: fingerprints },
      },
    ],
    { headers: { 'cache-control': 'public, max-age=3600' } }
  )
}
