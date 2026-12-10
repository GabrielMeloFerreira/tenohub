'use server'

import { fail, parseInput, type ActionResult } from '@/lib/action-result'
import { requireUser } from '@/server/auth'
import { getPlan } from '@/server/plan'
import { checkoutSchema, type CheckoutInput } from '../catalog'

/**
 * Inicia a assinatura do Pro.
 *
 * Ainda não há gateway de pagamento: a action valida o pedido e responde que o pagamento
 * não está disponível, sem cobrar nada. Quando o gateway entrar, é aqui que se cria a
 * cobrança (com o preço de PRO_PRICES[cycle], nunca um valor vindo do cliente) e se
 * devolve o que o cliente precisa para concluir (URL do checkout, QR Code do Pix...).
 * A linha em `subscriptions` deve ser gravada pelo webhook do gateway, não por esta action.
 */
export async function startCheckout(input: CheckoutInput): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(checkoutSchema, input)
  if (!parsed.success) return parsed.failure

  // Quem está no teste grátis pode assinar; quem já paga, não.
  const plan = await getPlan(user.id)
  if (plan.tier === 'pro' && plan.trialDaysLeft === null) {
    return fail('conflict', 'Você já é assinante do Pro.')
  }

  return fail('unavailable', 'O pagamento ainda não está disponível. Nenhuma cobrança foi feita.')
}
