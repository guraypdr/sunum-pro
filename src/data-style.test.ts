import { describe, expect, it } from 'vitest'
import { isDataStyle } from './data-style'

describe('presentation appearance validation', () => {
  it('accepts existing presentations and valid appearance settings', () => {
    expect(isDataStyle({})).toBe(true)
    expect(isDataStyle({ titleAlign: 'center', titleFont: 'Georgia', pieSize: 85, transparent: true })).toBe(true)
  })

  it('rejects invalid numbers and unsafe styling values', () => {
    expect(isDataStyle({ pieSize: Infinity })).toBe(false)
    expect(isDataStyle({ titleFontSize: 100 })).toBe(false)
    expect(isDataStyle({ titleFont: 'Arial; color: red' })).toBe(false)
    expect(isDataStyle({ borderColor: '#ffffff; color:red' })).toBe(false)
    expect(isDataStyle({ cornerRadius: 81 })).toBe(false)
    expect(isDataStyle({ cornerRadius: -1 })).toBe(false)
  })
})
