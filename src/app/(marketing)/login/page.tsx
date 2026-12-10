import AuthForm from '@/features/auth/components/AuthForm'
import type { NoticeData } from '@/features/auth/components/form'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; reset?: string; error?: string }>
}) {
  const sp = await searchParams

  const notice: NoticeData | null =
    sp.registered === 'confirm'
      ? {
          type: 'success',
          text: 'Conta criada! Enviamos um link para o seu e-mail: confirme o endereço e depois faça login.',
        }
      : sp.registered
        ? { type: 'success', text: 'Conta criada com sucesso! Faça login para continuar.' }
        : sp.reset
          ? { type: 'success', text: 'Senha alterada com sucesso! Faça login com a nova senha.' }
          : sp.error
            ? { type: 'error', text: 'Não foi possível autenticar. Tente novamente.' }
            : null

  return <AuthForm mode="login" notice={notice} />
}
