import type { Metadata, Viewport } from 'next'
import Link from 'next/link'

import { THEMES } from '@/features/appearance/catalog'
import { PRO_PRICES } from '@/features/pro/catalog'
import Details from '@/features/site/components/Details'
import Faq from '@/features/site/components/Faq'
import { QuietButton, SignupButton } from '@/features/site/components/links'
import OfflineDemo from '@/features/site/components/OfflineDemo'
import Pricing from '@/features/site/components/Pricing'
import Shot, { PhoneShot } from '@/features/site/components/Shot'
import SiteHeader, { Logo } from '@/features/site/components/SiteHeader'
import TaskViews from '@/features/site/components/TaskViews'
import ThemeShowcase from '@/features/site/components/ThemeShowcase'
import calendario from '@/features/site/images/calendario.webp'
import celularCalendario from '@/features/site/images/celular-calendario.webp'
import celularEditor from '@/features/site/images/celular-editor.webp'
import celularNota from '@/features/site/images/celular-nota.webp'
import editor from '@/features/site/images/editor.webp'
import notas from '@/features/site/images/notas.webp'
import temaAurora from '@/features/site/images/tema-aurora.webp'
import temaDark from '@/features/site/images/tema-dark.webp'
import temaForest from '@/features/site/images/tema-forest.webp'
import temaGraphite from '@/features/site/images/tema-graphite.webp'
import temaMint from '@/features/site/images/tema-mint.webp'
import temaOcean from '@/features/site/images/tema-ocean.webp'
import temaOnyx from '@/features/site/images/tema-onyx.webp'
import temaSakura from '@/features/site/images/tema-sakura.webp'
import temaSunset from '@/features/site/images/tema-sunset.webp'
import { SITE_URL } from '@/features/site/url'
import '@/features/site/site.css'

const TITLE = 'Tenohub: notas, tarefas e calendário num lugar só'
const DESCRIPTION =
  'Escreva, planeje e acompanhe o dia no mesmo app. Funciona sem internet e sincroniza sozinho. Grátis, com notas e tarefas ilimitadas.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  // O site aparece em "/" para quem não tem conta; /conheca é o mesmo conteúdo.
  alternates: { canonical: '/' },
  openGraph: { type: 'website', url: '/', siteName: 'Tenohub', locale: 'pt_BR', title: TITLE, description: DESCRIPTION },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
}

export const viewport: Viewport = { themeColor: '#ffffff', colorScheme: 'light' }

/** Capturas do app em cada tema (as do Papel são as da abertura). */
const THEME_IMAGES = {
  paper: notas,
  dark: temaDark,
  graphite: temaGraphite,
  onyx: temaOnyx,
  aurora: temaAurora,
  sunset: temaSunset,
  ocean: temaOcean,
  forest: temaForest,
  sakura: temaSakura,
  mint: temaMint,
}

const themes = THEMES.map((theme) => ({
  id: theme.id,
  name: theme.name,
  pro: theme.tier === 'pro',
  // Sem gradiente: fundo e cartão do tema, meio a meio.
  swatch: 'gradient' in theme ? theme.gradient : `linear-gradient(135deg, ${theme.swatch[0]} 50%, ${theme.swatch[1]} 50%)`,
  image: THEME_IMAGES[theme.id],
}))

/** Dados estruturados para buscadores: o que é, onde roda e quanto custa. */
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Tenohub',
  description: DESCRIPTION,
  url: SITE_URL,
  inLanguage: 'pt-BR',
  applicationCategory: 'ProductivityApplication',
  operatingSystem: 'Web, Android, iOS, Windows, macOS',
  offers: [
    { '@type': 'Offer', name: 'Grátis', price: '0', priceCurrency: 'BRL' },
    ...Object.values(PRO_PRICES).map((price) => ({
      '@type': 'Offer',
      name: `Pro ${price.label.toLowerCase()}`,
      price: (price.totalCents / 100).toFixed(2),
      priceCurrency: 'BRL',
    })),
  ],
}

/**
 * Site de apresentação e venda. Visto em "/" por quem não tem conta (reescrita no proxy,
 * ver features/site/visit.ts) e em /conheca por qualquer pessoa. Página estática.
 */
export default function SitePage() {
  return (
    <div data-site className="bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <SiteHeader />

      <main>
        <section className="mx-auto max-w-6xl px-5 pt-14 text-center sm:px-6 sm:pt-20">
          <h1 className="mx-auto max-w-5xl text-[2.75rem] leading-[1.04] font-semibold tracking-[-0.04em] sm:text-6xl lg:text-[4.75rem]">
            Notas, tarefas e calendário num lugar só.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            Escreva, planeje e acompanhe o dia no mesmo app. Ele continua funcionando sem internet e sincroniza sozinho
            quando a conexão volta.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <SignupButton />
            <QuietButton href="#precos">Ver preços</QuietButton>
          </div>
          <p className="mt-5 text-sm text-balance! text-muted-foreground">Notas e tarefas ilimitadas no plano grátis. Não pede cartão.</p>

          {/* Computador: janela com o celular na frente. Celular: só o aparelho, legível. */}
          <div className="relative mt-16 hidden animate-rise pb-14 md:block">
            <Shot src={notas} alt="O Tenohub no computador: pastas à esquerda, lista de notas e a nota Cardápio de verão aberta" />
            <PhoneShot
              src={celularNota}
              alt="A mesma nota aberta no celular"
              sizes="220px"
              className="absolute right-[-1.25rem] bottom-0 w-[19%] max-w-[220px]"
            />
          </div>
          <div className="mt-12 flex h-[470px] justify-center overflow-hidden rounded-3xl bg-muted pt-10 md:hidden">
            <PhoneShot src={celularNota} alt="A nota Cardápio de verão aberta no Tenohub, no celular" sizes="280px" className="h-fit w-[270px]" />
          </div>
        </section>

        <Section id="notas">
          <Heading
            title="Texto, foto e checklist na mesma página."
            text="Divida em colunas, destaque o que importa e arraste qualquer bloco para outro lugar. Fotos grandes são reduzidas antes de enviar."
          />
          <div className="mt-12 overflow-hidden rounded-3xl bg-muted px-4 pt-8 sm:px-12 sm:pt-14">
            {/* -mb: a janela sai por baixo do cartão. */}
            <Shot
              src={editor}
              alt="Editor do Tenohub com uma foto ao lado de uma lista, um destaque e um checklist"
              sizes="(min-width: 1024px) 960px, 90vw"
              className="mx-auto -mb-16 hidden max-w-[960px] sm:block"
            />
            <div className="flex h-[440px] justify-center sm:hidden">
              <PhoneShot src={celularEditor} alt="Lista, destaque e checklist de uma nota no celular" sizes="280px" className="h-fit w-[270px]" />
            </div>
          </div>
          <dl className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3">
            <Fact term="Pastas, tags e favoritas">
              E filtros que se combinam: por período, com lembrete, com imagens, com checklist.
            </Fact>
            <Fact term="Tarefas que nascem da nota">
              Crie uma tarefa sem sair do texto. Ela guarda o caminho de volta para a nota.
            </Fact>
            <Fact term="Lembretes">Escolha o dia e a hora numa nota ou tarefa e receba uma notificação.</Fact>
          </dl>
        </Section>

        <Section id="tarefas">
          <Heading
            title="As mesmas tarefas, vistas de três jeitos."
            text="Troque de visualização quando quiser. Automações simples movem cartões e marcam prioridade por você."
          />
          <div className="mt-10">
            <TaskViews />
          </div>
        </Section>

        <Section id="offline">
          <OfflineDemo />
        </Section>

        <Section id="calendario">
          <Heading
            title="Prazos e compromissos no mesmo mês."
            text="As tarefas aparecem no dia do prazo. Os eventos têm hora, local e lembrete, e não viram pendência atrasada. Arraste para outro dia para remarcar."
          />
          <Shot
            src={calendario}
            alt="Calendário de janeiro com tarefas e eventos, e a lista do que vem a seguir"
            className="mt-12 hidden sm:block"
          />
          <Shot
            src={celularCalendario}
            alt="Calendário de janeiro no celular, com os próximos compromissos embaixo"
            sizes="100vw"
            className="mt-10 sm:hidden"
          />
        </Section>

        <Section>
          <h2 className="max-w-3xl text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">Detalhes que você usa todo dia.</h2>
          <div className="mt-12">
            <Details />
          </div>
        </Section>

        <Section id="temas">
          <Heading
            title="Escolha a cor do seu Tenohub."
            text="Toque num tema para ver o app com ele. O tema fica salvo na conta e acompanha você em outro aparelho."
          />
          <div className="mt-12">
            <ThemeShowcase themes={themes} initial="ocean" />
          </div>
        </Section>

        <Section id="precos">
          <h2 className="mx-auto max-w-3xl text-center text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">
            Grátis para usar. Pro para deixar com a sua cara.
          </h2>
          <div className="mt-10">
            <Pricing />
          </div>
        </Section>

        <Section id="perguntas">
          <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <h2 className="text-4xl font-semibold tracking-[-0.03em]">Perguntas frequentes</h2>
            <Faq />
          </div>
        </Section>

        <section className="mx-auto max-w-6xl px-5 py-28 text-center sm:px-6 sm:py-40">
          <h2 className="mx-auto max-w-3xl text-4xl font-semibold tracking-[-0.035em] sm:text-6xl">
            Comece pela nota que está na sua cabeça.
          </h2>
          <SignupButton className="mt-9" />
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <Logo />
          <nav aria-label="Rodapé" className="flex flex-wrap gap-x-7 text-sm text-muted-foreground">
            <a href="#temas" className="py-3 hover:text-foreground">
              Temas
            </a>
            <a href="#precos" className="py-3 hover:text-foreground">
              Preços
            </a>
            <a href="#perguntas" className="py-3 hover:text-foreground">
              Perguntas
            </a>
            <Link href="/login" className="py-3 hover:text-foreground">
              Entrar
            </Link>
            <Link href="/signup" className="py-3 hover:text-foreground">
              Criar conta
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}

function Section({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-6xl px-5 pt-28 sm:px-6 sm:pt-40">
      {children}
    </section>
  )
}

/** Título à esquerda e explicação à direita, alinhada pela base. */
function Heading({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-end md:gap-12">
      <h2 className="text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{title}</h2>
      <p className="text-lg leading-relaxed text-muted-foreground">{text}</p>
    </div>
  )
}

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-base font-semibold">{term}</dt>
      <dd className="mt-1.5 text-base leading-relaxed text-muted-foreground">{children}</dd>
    </div>
  )
}
