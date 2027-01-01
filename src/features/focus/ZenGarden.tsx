'use client'

import { useCallback, useEffect, useRef } from 'react'
import { Eraser } from 'lucide-react'

/*
 * Jardim zen para a pausa: arraste para passar o ancinho na areia; toque para pôr uma
 * pedra (com os círculos em volta). Sem pontos nem pressa. Desenhado num canvas.
 */

const SAND = ['#eadfc8', '#e2d4b8']
const GROOVE = 'rgba(120, 96, 60, 0.28)'
const RIDGE = 'rgba(255, 252, 244, 0.55)'
const TINES = 5
const SPACING = 7

export default function ZenGarden() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const moved = useRef(false)

  const paintSand = useCallback(() => {
    const canvas = canvasRef.current
    const g = canvas?.getContext('2d')
    if (!canvas || !g) return
    const { width, height } = canvas
    const grad = g.createLinearGradient(0, 0, width, height)
    grad.addColorStop(0, SAND[0])
    grad.addColorStop(1, SAND[1])
    g.fillStyle = grad
    g.fillRect(0, 0, width, height)
    // Grãos.
    for (let i = 0; i < (width * height) / 90; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(120,96,60,0.08)'
      g.fillRect(Math.random() * width, Math.random() * height, 1.2, 1.2)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      canvas.getContext('2d')?.setTransform(1, 0, 0, 1, 0, 0)
      paintSand()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [paintSand])

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = e.currentTarget
    const rect = canvas.getBoundingClientRect()
    return { x: ((e.clientX - rect.left) / rect.width) * canvas.width, y: ((e.clientY - rect.top) / rect.height) * canvas.height }
  }

  function rake(from: { x: number; y: number }, to: { x: number; y: number }) {
    const g = canvasRef.current?.getContext('2d')
    if (!g) return
    const dx = to.x - from.x
    const dy = to.y - from.y
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    g.lineCap = 'round'
    for (let t = 0; t < TINES; t++) {
      const off = (t - (TINES - 1) / 2) * SPACING * dpr
      for (const [color, shift, width] of [
        [RIDGE, 1.6, 2.2],
        [GROOVE, 0, 2.4],
      ] as const) {
        g.strokeStyle = color
        g.lineWidth = width * dpr
        g.beginPath()
        g.moveTo(from.x + nx * (off + shift * dpr), from.y + ny * (off + shift * dpr))
        g.lineTo(to.x + nx * (off + shift * dpr), to.y + ny * (off + shift * dpr))
        g.stroke()
      }
    }
  }

  function stone(at: { x: number; y: number }) {
    const g = canvasRef.current?.getContext('2d')
    if (!g) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const r = (14 + Math.random() * 12) * dpr
    // Círculos na areia em volta.
    for (let i = 1; i <= 4; i++) {
      const ring = r + i * SPACING * 1.4 * dpr
      g.lineWidth = 2.2 * dpr
      g.strokeStyle = RIDGE
      g.beginPath()
      g.ellipse(at.x - 1.2 * dpr, at.y - 1.2 * dpr, ring * 1.15, ring, 0, 0, Math.PI * 2)
      g.stroke()
      g.strokeStyle = GROOVE
      g.beginPath()
      g.ellipse(at.x, at.y, ring * 1.15, ring, 0, 0, Math.PI * 2)
      g.stroke()
    }
    // Pedra com sombra.
    g.fillStyle = 'rgba(60, 45, 30, 0.25)'
    g.beginPath()
    g.ellipse(at.x + 3 * dpr, at.y + 4 * dpr, r * 1.15, r * 0.85, 0.2, 0, Math.PI * 2)
    g.fill()
    const grad = g.createRadialGradient(at.x - r * 0.4, at.y - r * 0.4, r * 0.1, at.x, at.y, r * 1.2)
    grad.addColorStop(0, '#9a948c')
    grad.addColorStop(1, '#4f4a45')
    g.fillStyle = grad
    g.beginPath()
    g.ellipse(at.x, at.y, r * 1.1, r * 0.8, 0.2, 0, Math.PI * 2)
    g.fill()
  }

  return (
    <div className="relative h-full overflow-hidden rounded-xl">
      <canvas
        ref={canvasRef}
        className="size-full touch-none cursor-crosshair"
        aria-label="Jardim zen: arraste para desenhar na areia, toque para pôr uma pedra"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          last.current = point(e)
          moved.current = false
        }}
        onPointerMove={(e) => {
          if (!last.current) return
          const p = point(e)
          if (Math.hypot(p.x - last.current.x, p.y - last.current.y) < 3) return
          rake(last.current, p)
          last.current = p
          moved.current = true
        }}
        onPointerUp={(e) => {
          if (last.current && !moved.current) stone(point(e))
          last.current = null
        }}
      />
      <p className="pointer-events-none absolute top-2 left-3 text-[11px] text-stone-600/80">
        Arraste para passar o ancinho · toque para pôr uma pedra
      </p>
      <button
        type="button"
        onClick={paintSand}
        className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-white/70 px-2 py-1 text-xs text-stone-700 backdrop-blur hover:bg-white"
      >
        <Eraser size={12} /> Alisar a areia
      </button>
    </div>
  )
}
