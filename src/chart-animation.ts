import { listAnimations } from './animations/registry'
import type { ChartType } from './presentation-types'
import { safeCssColor } from './presentation-utils'

export function listChartAnimations(type: ChartType) {
  const variant = type === 'bar' ? 'horizontal-bar' : type === 'donut' ? 'pie' : type
  return listAnimations('chart', variant)
}

export function chartPalette(color: string) {
  return [safeCssColor(color, '#5b5ce2'), '#22b8a7', '#ff9f43', '#8e6df5', '#ef6a83', '#4ba3e3', '#f6c85f']
}

export function chartBarProgress(animation: string, progress: number, index: number, count: number) {
  const sequential = ['chart-rise-sequence', 'chart-column-wave', 'chart-column-reverse', 'chart-hbar-sequence', 'chart-hbar-wave', 'chart-hbar-reverse']
  if (!sequential.includes(animation)) return progress
  const reverse = animation === 'chart-column-reverse' || animation === 'chart-hbar-reverse'
  const wave = animation === 'chart-column-wave' || animation === 'chart-hbar-wave'
  const order = reverse ? count - 1 - index : index
  return Math.max(0, Math.min(1, progress * (count + 1) - order * (wave ? 0.55 : 1)))
}

export function pieGradient(values: number[], color: string, progress: number, animation: string) {
  const total = values.reduce((sum, value) => sum + Math.max(0, value), 0)
  if (total === 0) return 'conic-gradient(transparent 0deg 360deg)'
  const palette = chartPalette(color)
  const p = Math.max(0, Math.min(1, progress))
  const stops: string[] = []
  let start = 0
  values.forEach((value, index) => {
    const end = start + Math.max(0, value) / total * 360
    let visibleStart = start
    let visibleEnd = end
    if (animation === 'chart-pie-reverse') visibleStart = Math.max(start, Math.min(end, (1 - p) * 360))
    else if (animation === 'chart-pie-grow') visibleEnd = start + (end - start) * p
    else visibleEnd = Math.max(start, Math.min(end, p * 360))
    if (visibleStart > start) stops.push(`transparent ${start}deg ${visibleStart}deg`)
    if (visibleEnd > visibleStart) stops.push(`${palette[index % palette.length]} ${visibleStart}deg ${visibleEnd}deg`)
    if (visibleEnd < end) stops.push(`transparent ${visibleEnd}deg ${end}deg`)
    start = end
  })
  return `conic-gradient(${stops.join(', ')})`
}
