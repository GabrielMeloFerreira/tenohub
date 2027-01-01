import { describe, expect, it } from 'vitest'

import { showsSite } from './visit'

const visit = (path: string, cookies: string[] = []) => showsSite(new URL(path, 'https://tenohub.test'), cookies)

describe('showsSite (quem vê o site em "/")', () => {
  it('visita nova vê o site, inclusive vindo de campanha', () => {
    expect(visit('/')).toBe(true)
    expect(visit('/?utm_source=instagram')).toBe(true)
    // Tema, login com Google iniciado e abandonado: não são sessão.
    expect(visit('/', ['tema', 'sb-abc-auth-token-code-verifier'])).toBe(true)
  })

  it.each(['/?app=1', '/?tela=tarefas', '/?acao=nova-nota', '/?nota=1', '/?tarefa=1', '/?checkout=sucesso', '/?code=abc'])(
    'link do app vai para o login: %s',
    (path) => expect(visit(path)).toBe(false)
  )

  it('sessão vencida vai para o login, não para o site', () => {
    expect(visit('/', ['sb-abc-auth-token'])).toBe(false)
    expect(visit('/', ['sb-abc-auth-token.0', 'sb-abc-auth-token.1'])).toBe(false)
  })

  it('só vale para "/"', () => {
    expect(visit('/qualquer')).toBe(false)
  })
})
