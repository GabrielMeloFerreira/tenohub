import { Plus } from 'lucide-react'

import { FREE_AUTOMATION_LIMIT } from '@/features/tasks/automations'

const QUESTIONS = [
  {
    q: 'O plano grátis tem limite de notas?',
    a: 'Não. Notas, pastas, tags e tarefas são ilimitadas nos dois planos. O Pro libera temas com gradiente, cor de destaque personalizada e automações sem limite.',
  },
  {
    q: 'Funciona mesmo sem internet?',
    a: 'Sim. Depois do primeiro acesso, suas notas e tarefas ficam no aparelho. Você abre, escreve e organiza sem conexão, e o que mudou é enviado quando ela volta.',
  },
  {
    q: 'Preciso instalar alguma coisa?',
    a: 'Não, ele abre no navegador. Se preferir, instale pelo próprio navegador no Android, no iPhone ou no computador: ele ganha ícone e abre em tela cheia.',
  },
  {
    q: 'E se eu editar a mesma nota em dois aparelhos?',
    a: 'Normalmente eles só sincronizam. Se os dois mudarem a mesma nota ao mesmo tempo, o Tenohub guarda uma cópia com a sua versão, para você comparar e escolher.',
  },
  {
    q: 'Quem consegue ver minhas notas?',
    a: 'Elas só abrem com o seu login. Uma nota só aparece para outras pessoas se você criar um link de leitura para ela, e dá para desligar esse link a qualquer momento.',
  },
  {
    q: 'O que acontece se eu parar de pagar o Pro?',
    a: `Suas notas e tarefas continuam como estão. Você volta ao plano grátis: os temas do Pro e a cor personalizada saem, e novas automações respeitam o limite de ${FREE_AUTOMATION_LIMIT} ativas.`,
  },
  {
    q: 'Consigo levar meus dados embora?',
    a: 'Sim. Exporte uma nota em Markdown ou PDF, ou baixe tudo num .zip com as imagens, as tarefas e os eventos em planilha. Você também pode excluir a conta e os dados pelo app.',
  },
] as const

export default function Faq() {
  return (
    <div className="border-b border-border">
      {QUESTIONS.map(({ q, a }) => (
        <details key={q} className="group border-t border-border">
          <summary className="flex min-h-16 list-none items-center justify-between gap-6 py-4 text-lg font-medium tracking-tight [&::-webkit-details-marker]:hidden">
            {q}
            <Plus
              size={20}
              aria-hidden
              className="shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45"
            />
          </summary>
          <p className="max-w-[62ch] pb-6 text-base leading-relaxed text-muted-foreground">{a}</p>
        </details>
      ))}
    </div>
  )
}
