/*
 * Sons de foco gerados na hora pelo navegador (Web Audio): nada de arquivo de áudio,
 * funciona offline e não tem direitos autorais. Cada som é ruído filtrado e modulado.
 */

export const FOCUS_SOUNDS = [
  { id: 'brown', name: 'Ruído marrom', emoji: '🟤', tier: 'free' },
  { id: 'rain', name: 'Chuva', emoji: '🌧️', tier: 'pro' },
  { id: 'waves', name: 'Ondas do mar', emoji: '🌊', tier: 'pro' },
  { id: 'fire', name: 'Lareira', emoji: '🔥', tier: 'pro' },
  { id: 'wind', name: 'Vento', emoji: '🍃', tier: 'pro' },
  { id: 'white', name: 'Ruído branco', emoji: '⚪', tier: 'pro' },
] as const

export type FocusSoundId = (typeof FOCUS_SOUNDS)[number]['id']

type Player = { stop: () => void; setVolume: (v: number) => void }

function noiseBuffer(ctx: AudioContext, color: 'white' | 'pink' | 'brown', seconds = 4) {
  const length = ctx.sampleRate * seconds
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      if (color === 'white') data[i] = white * 0.5
      else if (color === 'pink') {
        // Filtro de Paul Kellet.
        b0 = 0.99886 * b0 + white * 0.0555179
        b1 = 0.99332 * b1 + white * 0.0750759
        b2 = 0.969 * b2 + white * 0.153852
        b3 = 0.8665 * b3 + white * 0.3104856
        b4 = 0.55 * b4 + white * 0.5329522
        b5 = -0.7616 * b5 - white * 0.016898
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
        b6 = white * 0.115926
      } else {
        last = (last + 0.02 * white) / 1.02
        data[i] = last * 3.5
      }
    }
  }
  return buffer
}

function loop(ctx: AudioContext, buffer: AudioBuffer) {
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true
  src.start()
  return src
}

function lfo(ctx: AudioContext, freq: number, depth: number, target: AudioParam) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = freq
  gain.gain.value = depth
  osc.connect(gain).connect(target)
  osc.start()
  return osc
}

/** Começa a tocar um som. Devolve como parar e mudar o volume (0–1). */
export function playFocusSound(ctx: AudioContext, id: FocusSoundId, volume: number): Player {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  master.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1.2)
  const nodes: AudioScheduledSourceNode[] = []
  const timers: number[] = []

  const filtered = (color: 'white' | 'pink' | 'brown', type: BiquadFilterType, freq: number, q = 0.7) => {
    const src = loop(ctx, noiseBuffer(ctx, color))
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    src.connect(filter)
    nodes.push(src)
    return filter
  }

  /** Estalos curtos em horários aleatórios (gotas, brasas). */
  const bursts = (everyMs: [number, number], freq: number, length: number, level: number) => {
    const buffer = noiseBuffer(ctx, 'white', 0.2)
    const tick = () => {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = freq * (0.7 + Math.random() * 0.6)
      filter.Q.value = 3
      const gain = ctx.createGain()
      const t = ctx.currentTime
      gain.gain.setValueAtTime(level * (0.4 + Math.random() * 0.6), t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + length)
      src.connect(filter).connect(gain).connect(master)
      src.start(t)
      src.stop(t + length + 0.05)
      timers.push(window.setTimeout(tick, everyMs[0] + Math.random() * (everyMs[1] - everyMs[0])))
    }
    tick()
  }

  if (id === 'brown') filtered('brown', 'lowpass', 900).connect(master)
  if (id === 'white') filtered('white', 'lowpass', 9000).connect(master)
  if (id === 'rain') {
    const hiss = filtered('pink', 'highpass', 500)
    const soft = ctx.createBiquadFilter()
    soft.type = 'lowpass'
    soft.frequency.value = 7000
    hiss.connect(soft).connect(master)
    bursts([30, 140], 3500, 0.03, 0.35)
  }
  if (id === 'waves') {
    const sea = filtered('brown', 'lowpass', 700)
    const swell = ctx.createGain()
    swell.gain.value = 0.55
    sea.connect(swell).connect(master)
    nodes.push(lfo(ctx, 0.09, 0.45, swell.gain))
    nodes.push(lfo(ctx, 0.09, 450, (sea as BiquadFilterNode).frequency))
  }
  if (id === 'fire') {
    filtered('brown', 'lowpass', 500).connect(master)
    bursts([60, 420], 2500, 0.015, 0.6)
  }
  if (id === 'wind') {
    const air = filtered('pink', 'bandpass', 500, 1.2)
    const gust = ctx.createGain()
    gust.gain.value = 0.7
    air.connect(gust).connect(master)
    nodes.push(lfo(ctx, 0.05, 300, (air as BiquadFilterNode).frequency))
    nodes.push(lfo(ctx, 0.13, 0.3, gust.gain))
  }

  return {
    setVolume: (v) => master.gain.linearRampToValueAtTime(v, ctx.currentTime + 0.2),
    stop: () => {
      timers.forEach(clearTimeout)
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime)
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6)
      window.setTimeout(() => {
        nodes.forEach((n) => {
          try {
            n.stop()
          } catch {
            // já parado
          }
        })
        master.disconnect()
      }, 700)
    },
  }
}
