import { Toast } from '@base-ui/react/toast'

/*
 * Gerenciador global de toasts (base-ui). Global para poder avisar de fora da árvore
 * React — por exemplo, nos callbacks das mutations do TanStack Query.
 */
export const toastManager = Toast.createToastManager()

type ToastKind = 'info' | 'success' | 'error'

export function toast(
  title: string,
  options: {
    description?: string
    type?: ToastKind
    timeout?: number
    /** Botão de ação no aviso (ex.: "Desfazer"). */
    action?: { label: string; onClick: () => void }
  } = {}
) {
  const { description, type = 'info', timeout, action } = options
  return toastManager.add({
    title,
    description,
    type,
    timeout: timeout ?? (type === 'error' ? 8000 : action ? 6000 : 4000),
    priority: type === 'error' ? 'high' : 'low',
    actionProps: action ? { children: action.label, onClick: action.onClick } : undefined,
  })
}
