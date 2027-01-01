import Image, { type StaticImageData } from 'next/image'

import { cn } from '@/lib/utils'

/** Largura do conteúdo do site (max-w-6xl menos as margens), para o `sizes` das imagens. */
export const FULL_WIDTH = '(min-width: 1152px) 1104px, 100vw'

interface ShotProps {
  src: StaticImageData
  alt: string
  sizes?: string
  className?: string
  imageClassName?: string
}

/** Captura de tela do app, com a moldura de uma janela (borda fina e sombra). */
export default function Shot({ src, alt, sizes = FULL_WIDTH, className, imageClassName }: ShotProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-black/10 bg-[#f8f5ee] shadow-[0_24px_60px_-20px_rgb(60_45_25/0.28)]',
        className
      )}
    >
      <Image src={src} alt={alt} sizes={sizes} placeholder="blur" className={cn('h-auto w-full', imageClassName)} />
    </div>
  )
}

/** Captura do app no celular, numa moldura simples de aparelho. */
export function PhoneShot({ src, alt, sizes = '280px', className }: Omit<ShotProps, 'imageClassName'>) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-[2.25rem] border-[7px] border-[#1d1b18] bg-[#f8f5ee] shadow-[0_24px_50px_-16px_rgb(60_45_25/0.4)]',
        className
      )}
    >
      <Image src={src} alt={alt} sizes={sizes} placeholder="blur" className="h-auto w-full" />
    </div>
  )
}
