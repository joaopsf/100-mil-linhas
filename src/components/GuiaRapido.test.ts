import { describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import GuiaRapido from './GuiaRapido.vue'

function montar() {
  const fechar = vi.fn()
  const raiz = document.createElement('div')
  createApp({ render: () => h(GuiaRapido, { onFechar: fechar }) }).mount(raiz)
  return { raiz, fechar }
}

describe('guia "Teste em 1 minuto"', () => {
  it('mostra o que fazer e o que reparar', () => {
    const { raiz } = montar()
    expect(raiz.querySelectorAll('ol li')).toHaveLength(4)
    expect(raiz.textContent).toContain('Thread principal')
  })

  it('"Entendi" e o × pedem pra fechar', async () => {
    const { raiz, fechar } = montar()
    raiz.querySelector<HTMLButtonElement>('.entendi')!.click()
    raiz.querySelector<HTMLButtonElement>('[aria-label="Fechar o guia"]')!.click()
    await nextTick()
    expect(fechar).toHaveBeenCalledTimes(2)
  })
})
