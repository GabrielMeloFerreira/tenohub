import type { MetadataRoute } from 'next'

import { SITE_URL } from '@/features/site/url'

/** Notas compartilhadas (/s/) ficam de fora desta lista: o `noindex` delas precisa ser lido. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/auth/'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
