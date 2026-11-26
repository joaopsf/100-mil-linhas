// A conta da rolagem virtual: dado o scroll, quais linhas existem no DOM.
// Só ~40 linhas ficam montadas, não importa se a lista tem 10 ou 100 mil.

export interface Janela {
  inicio: number
  fim: number
  deslocamento: number
  alturaTotal: number
}

export function calcularJanela(scrollTop: number, alturaVisivel: number, alturaLinha: number, total: number, sobra = 8): Janela {
  const primeira = Math.floor(scrollTop / alturaLinha)
  const cabem = Math.ceil(alturaVisivel / alturaLinha)
  const inicio = Math.max(0, primeira - sobra)
  const fim = Math.min(total, primeira + cabem + sobra)
  return { inicio, fim: Math.max(inicio, fim), deslocamento: inicio * alturaLinha, alturaTotal: total * alturaLinha }
}

/** scrollTop necessário pra deixar a linha visível (navegação pelo teclado). */
export function rolarAte(linha: number, scrollTop: number, alturaVisivel: number, alturaLinha: number): number {
  const topo = linha * alturaLinha
  if (topo < scrollTop) return topo
  if (topo + alturaLinha > scrollTop + alturaVisivel) return topo + alturaLinha - alturaVisivel
  return scrollTop
}
