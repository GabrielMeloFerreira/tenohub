/** Plano do usuário (compartilhado entre servidor e cliente). */
export type PlanInfo = {
  tier: 'free' | 'pro'
  /** Em teste grátis do Pro: dias que faltam. */
  trialDaysLeft: number | null
}
