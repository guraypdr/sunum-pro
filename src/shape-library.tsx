import { safeCssColor } from './presentation-utils'
import type { ShapeIcon, ShapeType } from './shape-options'

const shapePaths: Record<Exclude<ShapeType, 'rounded' | 'icon'>, string> = {
  rectangle: 'M 1 1 H 99 V 99 H 1 Z',
  ellipse: 'M 50 1 A 49 49 0 1 0 50 99 A 49 49 0 1 0 50 1 Z',
  triangle: 'M 50 2 L 98 98 H 2 Z',
  diamond: 'M 50 2 L 98 50 L 50 98 L 2 50 Z',
  arrow: 'M 2 28 H 58 V 5 L 98 50 L 58 95 V 72 H 2 Z',
  star: 'M 50 2 L 61 34 L 96 35 L 68 56 L 78 92 L 50 72 L 22 92 L 32 56 L 4 35 L 39 34 Z',
  heart: 'M 50 93 C 42 86 4 61 4 32 C 4 9 32 3 50 23 C 68 3 96 9 96 32 C 96 61 58 86 50 93 Z',
}

const iconPaths: Record<ShapeIcon, string> = {
  star: 'M12 2.5 15 9l7 .8-5.2 4.8 1.4 6.9L12 18l-6.2 3.5 1.4-6.9L2 9.8 9 9Z',
  heart: 'M20.5 4.9a5.5 5.5 0 0 0-7.8 0L12 5.6l-.7-.7a5.5 5.5 0 0 0-7.8 7.8L12 21l8.5-8.3a5.5 5.5 0 0 0 0-7.8Z',
  leaf: 'M20.5 3.5C10 3.5 4 7.5 4 14a6 6 0 0 0 6 6c6.5 0 10.5-6 10.5-16.5ZM3 21c3-4 6-7 12-10',
  lightbulb: 'M9 18h6M10 21h4M8 15c-.5-1.6-3-3-3-6a7 7 0 0 1 14 0c0 3-2.5 4.4-3 6Z',
  chart: 'M4 20V12M10 20V5M16 20v-9M22 20H2',
  target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-4a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm0-4a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-7a4 4 0 0 1 0 7m3 10v-2a4 4 0 0 0-3-3.9',
  calendar: 'M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2-2v4m10-4v4M3 9h18m-14 4h3m4 0h3m-10 4h3',
  book: 'M4 4h5a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H4Zm16 0h-5a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h5Z',
  check: 'M4 12.5 9.5 18 20 6',
  rocket: 'M5 15c1-5 5-10 13-12l3 3c-2 8-7 12-12 13l-4-4Zm3 1-3 1-2 4 4-2 1-3Zm6-6a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM8 10l-4 1-2 3 4 1m8 3 1 4 3-2 1-4',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM2 12h20M12 2c3 3 4 6 4 10s-1 7-4 10c-3-3-4-6-4-10s1-7 4-10Z',
}

export function ShapeGraphic({ type, icon, fill, color, transparent = false, borderWidth = 0, borderColor = '#64748b', width = 100, height = 100 }: {
  type: ShapeType
  icon?: ShapeIcon
  fill: string
  color: string
  transparent?: boolean
  borderWidth?: number
  borderColor?: string
  width?: number
  height?: number
}) {
  if (type === 'rounded') return null
  const style = { position: 'absolute' as const, inset: 0, width: '100%', height: '100%', pointerEvents: 'none' as const }
  if (type === 'icon') {
    return <svg aria-hidden="true" className="shape-graphic" viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet" style={style} fill="none" stroke={safeCssColor(color, '#172033')} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[icon ?? 'star']} /></svg>
  }
  const strokeWidth = Math.min(borderWidth * 100 / Math.min(width, height), 90)
  const inset = strokeWidth / 2
  return <svg aria-hidden="true" className="shape-graphic" viewBox="0 0 100 100" preserveAspectRatio="none" style={style}><path d={shapePaths[type]} fill={transparent ? 'none' : safeCssColor(fill, '#edf1ff')} stroke={borderWidth ? safeCssColor(borderColor, '#64748b') : 'none'} strokeWidth={strokeWidth} transform={`translate(${inset} ${inset}) scale(${1 - 2 * inset / 100})`} /></svg>
}
