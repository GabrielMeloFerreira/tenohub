/*
 * Aplica as migrations (src/server/db/migrations) no banco de DIRECT_URL.
 *
 *   npm run db:migrate
 *
 * Substitui o `drizzle-kit migrate`, que em qualquer erro (conexão, senha, SQL) sai sem
 * mostrar o motivo, e também não mostra os avisos (RAISE NOTICE/WARNING) das migrations.
 * Usa a mesma tabela de controle (drizzle.__drizzle_migrations): os dois são compatíveis.
 */
import { config } from 'dotenv'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'

config({ path: '.env.local', quiet: true })

const url = process.env.DIRECT_URL
if (!url) {
  console.error('✗ DIRECT_URL não definida no .env.local. Ver .env.example.')
  process.exit(1)
}

function hostOf(value: string): string {
  try {
    return new URL(value).host
  } catch {
    return '(URL inválida)'
  }
}

/** Dica em português para os erros mais comuns com o Supabase. */
function hint(error: { code?: string; message?: string }, host: string): string | null {
  const code = error.code ?? ''
  const message = error.message ?? ''
  const directSupabase = /^db\..+\.supabase\.co/.test(host)
  if (['ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'ETIMEDOUT', 'CONNECT_TIMEOUT'].includes(code) || /timeout/i.test(message)) {
    return directSupabase
      ? 'A conexão direta do Supabase (db.xxxx.supabase.co) só funciona por IPv6, e muitas redes não têm. ' +
          'No painel: Project Settings › Database › Connection string › "Session pooler" (porta 5432) e use essa URL no DIRECT_URL.'
      : 'Não foi possível chegar ao servidor: confira o endereço e a porta da URL, a internet e se algum firewall bloqueia a porta.'
  }
  if (code === '28P01' || /password authentication failed/i.test(message)) {
    return 'Senha errada. Ela é a do banco (Project Settings › Database › Reset database password), não a da sua conta do Supabase. Caracteres especiais na senha precisam ir codificados na URL (ex.: @ vira %40).'
  }
  if (/tenant.*not found/i.test(message)) {
    return (
      'O pooler não achou o seu projeto neste endereço. Copie a URL exata do "Session pooler" (botão Connect no topo do painel): ' +
      'o começo do host (aws-0 ou aws-1) e a região precisam ser os do projeto, e o usuário é "postgres.<id do projeto>". ' +
      'Se o site já funciona, o host do DATABASE_URL é o mesmo (só muda a porta, 6543 → 5432). Confira também se o projeto não está pausado.'
    )
  }
  if (code === 'ECONNREFUSED') return 'Conexão recusada: confira a porta (5432) e o endereço.'
  return null
}

async function main(databaseUrl: string) {
  const host = hostOf(databaseUrl)
  const sql = postgres(databaseUrl, {
    max: 1,
    connect_timeout: 20,
    // Avisos das migrations (ex.: Storage sem permissão na 0007) aparecem aqui; os
    // "already exists, skipping" da tabela de controle do Drizzle são só ruído.
    onnotice: (n) => {
      if (!/already exists, skipping/.test(n.message)) console.log(`  [${n.severity}] ${n.message}`)
    },
  })
  try {
    console.log(`Conectando em ${host}…`)
    await sql`select 1`
    console.log('Aplicando migrations…')
    await migrate(drizzle(sql), { migrationsFolder: 'src/server/db/migrations' })
    const [{ count }] = await sql<{ count: number }[]>`select count(*)::int as count from drizzle.__drizzle_migrations`
    console.log(`✓ Pronto: ${count} migrations aplicadas neste banco.`)
  } catch (e) {
    // Erro de SQL vem embrulhado ("Failed query: <migration inteira>"): mostra a causa.
    const wrapped = e as { cause?: unknown; query?: string }
    const error = (wrapped.cause ?? e) as { code?: string; message?: string; detail?: string }
    console.error(`\n✗ Falhou: ${error.message ?? String(e)}${error.code ? ` (${error.code})` : ''}`)
    if (error.detail) console.error(`  Detalhe: ${error.detail}`)
    if (wrapped.cause && wrapped.query) {
      const firstLine = wrapped.query.split('\n').find((l) => l.trim() && !l.startsWith('--')) ?? ''
      console.error(`  Na migration que começa com: ${firstLine.trim().slice(0, 120)}`)
    }
    const tip = hint(error, host)
    if (tip) console.error(`\n→ ${tip}`)
    process.exitCode = 1
  } finally {
    await sql.end({ timeout: 5 })
  }
}

void main(url)
