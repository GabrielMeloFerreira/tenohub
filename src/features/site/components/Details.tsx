import Image, { type StaticImageData } from 'next/image'

import { cn } from '@/lib/utils'
import busca from '../images/busca.webp'
import celularLista from '../images/celular-lista.webp'
import compartilhar from '../images/compartilhar.webp'
import pausa from '../images/pausa.webp'
import { PhoneShot } from './Shot'

/** Recursos menores, cada um com um recorte de tela do app. */
export default function Details() {
  return (
    <div className="grid gap-4 md:grid-cols-6">
      <Tile
        className="md:col-span-4"
        title="Ache qualquer coisa com Ctrl K"
        text="A busca ignora acentos e maiúsculas, funciona offline e também cria notas e tarefas."
      >
        <Crop src={busca} alt="Busca por “cardapio” encontrando a nota Cardápio de verão" sizes="(min-width: 768px) 560px, 90vw" className="max-w-[560px]" />
      </Tile>
      <Tile
        className="md:col-span-2"
        title="Instale no celular"
        text="Ícone na tela inicial e tela cheia, no Android e no iPhone."
      >
        <PhoneShot src={celularLista} alt="Lista de notas no celular" sizes="230px" className="mx-auto w-[230px] rounded-b-none border-b-0" />
      </Tile>
      <Tile
        className="md:col-span-3"
        title="25 minutos de foco, 5 de pausa"
        text="Um cronômetro por tarefa. Na pausa, estoure bolhas ou siga a respiração guiada."
      >
        <Crop src={pausa} alt="Pausa de 5 minutos com o minigame de estourar bolhas" sizes="(min-width: 768px) 360px, 80vw" className="max-w-[360px]" />
      </Tile>
      <Tile
        className="md:col-span-3"
        title="Compartilhe por link"
        text="Quem recebe lê sem criar conta. Você desliga o link quando quiser."
        center
      >
        <Crop src={compartilhar} alt="Janela de compartilhar com o link da nota e o botão Copiar" sizes="320px" className="max-w-[320px] rounded-b-2xl border-b" />
      </Tile>
    </div>
  )
}

function Tile({
  title,
  text,
  center = false,
  className,
  children,
}: {
  title: string
  text: string
  /** Recorte inteiro no meio do espaço, em vez de saindo por baixo do cartão. */
  center?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={cn('flex flex-col overflow-hidden rounded-3xl bg-muted px-6 pt-8 sm:px-9 sm:pt-10', className)}>
      <h3 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h3>
      <p className="mt-2 max-w-[44ch] text-base leading-relaxed text-muted-foreground">{text}</p>
      <div className={cn('mt-auto flex max-h-[370px] items-start pt-9 md:h-[370px]', center && 'items-center py-10')}>{children}</div>
    </section>
  )
}

function Crop({ src, alt, sizes, className }: { src: StaticImageData; alt: string; sizes: string; className?: string }) {
  return (
    <div
      className={cn(
        'mx-auto w-full overflow-hidden rounded-t-2xl border border-b-0 border-black/10 bg-white shadow-[0_20px_50px_-20px_rgb(60_45_25/0.3)]',
        className
      )}
    >
      <Image src={src} alt={alt} sizes={sizes} className="h-auto w-full" />
    </div>
  )
}
