import { describe, expect, it } from 'vitest'
import { calcularJanela, rolarAte } from './janela'

describe('calcularJanela', () => {
  it('no topo monta só o que cabe mais a sobra de baixo', () => {
    expect(calcularJanela(0, 400, 40, 100_000)).toEqual({ inicio: 0, fim: 18, deslocamento: 0, alturaTotal: 4_000_000 })
  })

  it('no meio da lista monta sobra pros dois lados', () => {
    const j = calcularJanela(40_000, 400, 40, 100_000)
    expect(j.inicio).toBe(992)
    expect(j.fim).toBe(1018)
    expect(j.deslocamento).toBe(992 * 40)
  })

  it('não passa do fim da lista', () => {
    const j = calcularJanela(3_999_600, 400, 40, 100_000)
    expect(j.fim).toBe(100_000)
  })

  it('lista vazia não monta nada', () => {
    expect(calcularJanela(0, 400, 40, 0)).toEqual({ inicio: 0, fim: 0, deslocamento: 0, alturaTotal: 0 })
  })

  it('a quantidade montada não depende do tamanho da lista', () => {
    const pequena = calcularJanela(0, 600, 40, 1000)
    const grande = calcularJanela(0, 600, 40, 1_000_000)
    expect(grande.fim - grande.inicio).toBe(pequena.fim - pequena.inicio)
  })
})

describe('rolarAte', () => {
  it('não rola se a linha já está visível', () => {
    expect(rolarAte(5, 0, 400, 40)).toBe(0)
  })
  it('sobe até a linha quando ela está acima', () => {
    expect(rolarAte(2, 400, 400, 40)).toBe(80)
  })
  it('desce o mínimo pra linha aparecer embaixo', () => {
    expect(rolarAte(10, 0, 400, 40)).toBe(40)
  })
})
