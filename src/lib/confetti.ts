/*
 * Confete leve ao concluir uma tarefa (como a comemoração do Asana). Sem dependência:
 * um canvas temporário por cima da tela, ~1 s. Respeita "reduzir movimento".
 */

const COLORS = ['#e8a06a', '#c2632b', '#4c79c9', '#3a9a63', '#855dbf', '#d14c36', '#f5c451']

type Particle = { x: number; y: number; vx: number; vy: number; size: number; rot: number; vr: number; color: string }

let running = false

export function burstConfetti(origin?: { x: number; y: number }) {
  if (typeof window === 'undefined' || running) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const canvas = document.createElement('canvas')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = window.innerWidth * dpr
  canvas.height = window.innerHeight * dpr
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: '9999',
  })
  canvas.setAttribute('aria-hidden', 'true')
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    canvas.remove()
    return
  }
  ctx.scale(dpr, dpr)
  running = true

  const ox = origin?.x ?? window.innerWidth / 2
  const oy = origin?.y ?? window.innerHeight / 2
  const particles: Particle[] = Array.from({ length: 70 }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9
    const speed = 6 + Math.random() * 7
    return {
      x: ox,
      y: oy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    }
  })

  const start = performance.now()
  const DURATION = 1200

  function frame(now: number) {
    const t = now - start
    ctx!.clearRect(0, 0, window.innerWidth, window.innerHeight)
    ctx!.globalAlpha = Math.max(0, 1 - t / DURATION)
    for (const p of particles) {
      p.vy += 0.35
      p.vx *= 0.99
      p.x += p.vx
      p.y += p.vy
      p.rot += p.vr
      ctx!.save()
      ctx!.translate(p.x, p.y)
      ctx!.rotate(p.rot)
      ctx!.fillStyle = p.color
      ctx!.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
      ctx!.restore()
    }
    if (t < DURATION) requestAnimationFrame(frame)
    else {
      canvas.remove()
      running = false
    }
  }
  requestAnimationFrame(frame)
}
