export const CANVAS_WIDTH = 1280
export const CANVAS_HEIGHT = 720

export type Geometry = {
  x: number
  y: number
  width: number
  height: number
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character)
}

export function safeCssColor(value: string, fallback: string): string {
  if (/^#[0-9a-f]{3,8}$/i.test(value)) return value
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(value)) return value
  return fallback
}

export function safeCssBackground(value: string, fallback = '#ffffff'): string {
  if (/^#[0-9a-f]{3,8}$/i.test(value)) return value
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(value)) return value
  if (/^(linear-gradient|radial-gradient)\((?:[^()<>"'`;]|(?:\([^()]*\)))+\)$/i.test(value)) return value
  return fallback
}

export function constrainGeometry(current: Geometry, patch: Partial<Geometry>): Geometry {
  const { x, y, width, height } = current
  const original = { x, y, width, height }
  const candidate = { ...original, ...patch }
  if (!Object.values(candidate).every((value) => Number.isFinite(value))) return original

  const nextWidth = Math.round(clamp(candidate.width, patch.width === undefined ? Math.min(40, width) : 40, CANVAS_WIDTH))
  const nextHeight = Math.round(clamp(candidate.height, patch.height === undefined ? Math.min(32, height) : 32, CANVAS_HEIGHT))
  const nextX = Math.round(clamp(candidate.x, 0, CANVAS_WIDTH - nextWidth))
  const nextY = Math.round(clamp(candidate.y, 0, CANVAS_HEIGHT - nextHeight))

  return { x: nextX, y: nextY, width: nextWidth, height: nextHeight }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}
