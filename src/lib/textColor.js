export const INK = '#10243a'
export const WHITE = '#ffffff'

function luminance(hex) {
  const n = Number.parseInt(hex.slice(1), 16)
  const linear = (v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linear((n >> 16) & 255) + 0.7152 * linear((n >> 8) & 255) + 0.0722 * linear(n & 255)
}

// Contraste WCAG entre duas cores #rrggbb (1 a 21).
export function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

// Texto escuro ou branco: o que tiver maior contraste com a cor de fundo escolhida pelo negócio.
export const readableOn = (background) => (contrast(INK, background) >= contrast(WHITE, background) ? INK : WHITE)
