import Image from 'next/image'

import { cn } from '@/lib/utils'
import cronogramaCelular from '../images/celular-tarefas-cronograma.webp'
import listaCelular from '../images/celular-tarefas-lista.webp'
import quadroCelular from '../images/celular-tarefas-quadro.webp'
import cronograma from '../images/tarefas-cronograma.webp'
import lista from '../images/tarefas-lista.webp'
import quadro from '../images/tarefas-quadro.webp'
import { FULL_WIDTH } from './Shot'

/*
 * Cada visualização é um rádio nativo (teclado e leitor de tela de graça) e a troca é só
 * CSS, com :has(): funciona antes de o JavaScript carregar. As classes ficam por extenso
 * porque o Tailwind lê o arquivo como texto.
 */
const VIEWS = [
  {
    id: 'vista-lista',
    label: 'Lista',
    text: 'Prazo, prioridade, checklist e tempo de foco lado a lado, agrupados por etapa ou por prazo.',
    alt: 'Tarefas em lista, agrupadas em A fazer, Em andamento e Esperando resposta',
    image: lista,
    phone: listaCelular,
    show: 'group-has-[#vista-lista:checked]:visible group-has-[#vista-lista:checked]:opacity-100',
    display: 'group-has-[#vista-lista:checked]:block',
  },
  {
    id: 'vista-quadro',
    label: 'Quadro',
    text: 'Colunas com o nome e a cor que você escolher. Arraste o cartão para mudar de etapa.',
    alt: 'Tarefas em quadro, com cartões em quatro colunas',
    image: quadro,
    phone: quadroCelular,
    show: 'group-has-[#vista-quadro:checked]:visible group-has-[#vista-quadro:checked]:opacity-100',
    display: 'group-has-[#vista-quadro:checked]:block',
  },
  {
    id: 'vista-cronograma',
    label: 'Cronograma',
    text: 'Cada tarefa vira uma barra no tempo. Puxe as pontas para mudar as datas.',
    alt: 'Tarefas em cronograma, com barras ao longo de janeiro',
    image: cronograma,
    phone: cronogramaCelular,
    show: 'group-has-[#vista-cronograma:checked]:visible group-has-[#vista-cronograma:checked]:opacity-100',
    display: 'group-has-[#vista-cronograma:checked]:block',
  },
] as const

export default function TaskViews() {
  return (
    <div className="group">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:gap-8">
        <fieldset className="flex w-full shrink-0 rounded-full bg-muted p-1 md:w-auto">
          <legend className="sr-only">Visualização das tarefas</legend>
          {VIEWS.map((view, i) => (
            <label key={view.id} className="flex-1 cursor-pointer md:flex-none">
              <input type="radio" id={view.id} name="vista" defaultChecked={i === 0} className="peer sr-only" />
              <span className="flex min-h-10 items-center justify-center rounded-full px-5 text-sm font-medium text-muted-foreground transition-colors peer-checked:bg-background peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring hover:text-foreground">
                {view.label}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="min-h-12 text-[15px] leading-relaxed text-muted-foreground md:min-h-0">
          {VIEWS.map((view) => (
            <p key={view.id} className={cn('hidden', view.display)}>
              {view.text}
            </p>
          ))}
        </div>
      </div>

      <div className="relative mt-8 aspect-[780/1176] overflow-hidden rounded-xl border border-black/10 bg-[#f8f5ee] shadow-[0_24px_60px_-20px_rgb(60_45_25/0.28)] sm:aspect-[16/10]">
        {VIEWS.map((view) => (
          <div
            key={view.id}
            className={cn('invisible absolute inset-0 opacity-0 transition-[opacity,visibility] duration-300', view.show)}
          >
            <Image src={view.phone} alt={view.alt} fill sizes="100vw" className="object-cover sm:hidden" />
            <Image src={view.image} alt={view.alt} fill sizes={FULL_WIDTH} className="hidden object-cover sm:block" />
          </div>
        ))}
      </div>
    </div>
  )
}
