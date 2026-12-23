import { describe, expect, it } from 'vitest'
import { INK, WHITE, contrast, readableOn } from './textColor.js'

describe('textColor', () => {
  it('calcula o contraste WCAG', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrast('#ffffff', '#ffffff')).toBe(1)
  })

  it('usa texto escuro em cores claras (inclui o verde da marca) e branco em cores escuras', () => {
    for (const color of ['#64b451', '#ffd54f', '#ffffff', '#f8bbd0']) expect(readableOn(color)).toBe(INK)
    for (const color of ['#10243a', '#7b1fa2', '#000000', '#1a5fb4']) expect(readableOn(color)).toBe(WHITE)
  })

  it('o texto escolhido fica legível em qualquer cor (>= 3:1)', () => {
    for (let r = 0; r <= 255; r += 51) for (let g = 0; g <= 255; g += 51) for (let b = 0; b <= 255; b += 51) {
      const color = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
      expect(contrast(readableOn(color), color)).toBeGreaterThanOrEqual(3)
    }
  })
})
