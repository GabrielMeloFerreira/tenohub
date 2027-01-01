/** Endereço público do site (sitemap, robots e imagem de prévia), sem barra no fim. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '') || 'https://tenohub.vercel.app'
