import { describe, expect, it } from 'vitest'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  constrainGeometry,
  escapeHtml,
  safeCssBackground,
  safeCssColor,
} from './presentation-utils'

describe('escapeHtml', () => {
  it('escapes text and attribute-breaking characters', () => {
    expect(escapeHtml(`<img src="x" onerror='alert(1)'>&`))
      .toBe('&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt;&amp;')
  })

})

describe('CSS value sanitizers', () => {
  it('allows hex and valid RGB colors', () => {
    expect(safeCssColor('#123abc', '#000000')).toBe('#123abc')
    expect(safeCssColor('rgb(10, 20, 30)', '#000000')).toBe('rgb(10, 20, 30)')
  })

  it('rejects CSS injection values', () => {
    expect(safeCssColor('red;position:fixed', '#000000')).toBe('#000000')
    expect(safeCssBackground('url(javascript:alert(1))', '#ffffff')).toBe('#ffffff')
  })

  it('allows simple gradients and rejects script-like backgrounds', () => {
    expect(safeCssBackground('linear-gradient(135deg, #fff 0%, #edf3ff 100%)', '#ffffff'))
      .toBe('linear-gradient(135deg, #fff 0%, #edf3ff 100%)')
    expect(safeCssBackground('linear-gradient(<script>alert(1)</script>)', '#ffffff'))
      .toBe('#ffffff')
  })
})

describe('constrainGeometry', () => {
  it('keeps objects inside the presentation canvas', () => {
    expect(constrainGeometry(
      { x: 1200, y: 680, width: 200, height: 100 },
      {},
    )).toEqual({
      x: CANVAS_WIDTH - 200,
      y: CANVAS_HEIGHT - 100,
      width: 200,
      height: 100,
    })
  })

  it('rejects invalid and oversized values', () => {
    expect(constrainGeometry(
      { x: 100, y: 100, width: 400, height: 200 },
      { x: Number.NaN, width: 5000 },
    )).toEqual({ x: 100, y: 100, width: 400, height: 200 })

    expect(constrainGeometry(
      { x: 100, y: 100, width: 400, height: 200 },
      { x: -10, y: -20, width: 10, height: 10 },
    ).width).toBe(40)
  })

  it('only returns geometry when passed an object with other properties', () => {
    const object = { x: 100, y: 100, width: 400, height: 200, tableStyle: 'standard', animation: 'table-rows' }
    const update = { tableStyle: 'striped' }
    expect({ ...object, ...update, ...constrainGeometry(object, { x: 200 }) })
      .toEqual({ ...object, ...update, x: 200 })
    expect(constrainGeometry(object, { x: Number.NaN }))
      .toEqual({ x: 100, y: 100, width: 400, height: 200 })
  })

  it('preserves an existing thin object when changing only its position', () => {
    expect(constrainGeometry({ x: 100, y: 100, width: 94, height: 10 }, { x: 110 }))
      .toEqual({ x: 110, y: 100, width: 94, height: 10 })
  })
})
