// Duas implementações da mesma interface: a tela não sabe onde o trabalho roda.
// "worker" mantém a tela livre; "principal" roda tudo na thread da interface, de propósito,
// pra quem testar ver o contador de FPS despencar ao ordenar.
import { aplicarConsulta, editarCelula, gerarLinhas, indiceDeBusca, type Coluna, type Consulta, type Linha } from './dados'
import type { Pedido, PedidoSemId, Resposta } from './protocolo'

export interface ResultadoConsulta {
  indices: Uint32Array
  total: number
  somaValor: number
  ms: number
}

export interface FonteDeDados {
  readonly onde: 'worker' | 'principal'
  iniciar(quantidade: number): Promise<{ total: number; ms: number }>
  consultar(consulta: Consulta): Promise<ResultadoConsulta>
  linhas(indices: number[]): Promise<Linha[]>
  editar(indice: number, coluna: Coluna, valor: string): Promise<{ erro: string | null; linha: Linha }>
  encerrar(): void
}

export function fonteNoWorker(): FonteDeDados {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  let proximo = 0
  const pendentes = new Map<number, (r: Resposta) => void>()
  let aoIniciar: ((r: { total: number; ms: number }) => void) | null = null

  worker.onmessage = (e: MessageEvent<Resposta>) => {
    const r = e.data
    if (r.tipo === 'pronto') return aoIniciar?.({ total: r.total, ms: r.ms })
    pendentes.get(r.id)?.(r)
    pendentes.delete(r.id)
  }

  // Pedido com id: as respostas podem chegar fora de ordem sem confundir quem pediu.
  function pedir<T extends Resposta['tipo']>(p: PedidoSemId): Promise<Extract<Resposta, { tipo: T }>> {
    const id = ++proximo
    return new Promise((ok) => {
      pendentes.set(id, ok as (r: Resposta) => void)
      worker.postMessage({ ...p, id } as Pedido)
    })
  }

  return {
    onde: 'worker',
    iniciar: (quantidade) =>
      new Promise((ok) => {
        aoIniciar = ok
        worker.postMessage({ tipo: 'iniciar', quantidade } satisfies Pedido)
      }),
    consultar: async (consulta) => {
      const { indices, total, somaValor, ms } = await pedir<'consultado'>({ tipo: 'consultar', consulta })
      return { indices, total, somaValor, ms }
    },
    linhas: async (indices) => (await pedir<'linhas'>({ tipo: 'linhas', indices })).linhas,
    editar: async (indice, coluna, valor) => {
      const { erro, linha } = await pedir<'editado'>({ tipo: 'editar', indice, coluna, valor })
      return { erro, linha }
    },
    encerrar: () => worker.terminate(),
  }
}

export function fonteNaThreadPrincipal(): FonteDeDados {
  let linhas: Linha[] = []
  let busca: string[] = []
  return {
    onde: 'principal',
    iniciar: async (quantidade) => {
      const t0 = performance.now()
      linhas = gerarLinhas(quantidade)
      busca = indiceDeBusca(linhas)
      return { total: linhas.length, ms: performance.now() - t0 }
    },
    consultar: async (consulta) => aplicarConsulta(linhas, busca, consulta),
    linhas: async (indices) => indices.map((i) => linhas[i]!),
    editar: async (indice, coluna, valor) => {
      const linha = linhas[indice]!
      const erro = editarCelula(linha, coluna, valor)
      if (!erro && coluna === 'cliente') busca[indice] = indiceDeBusca([linha])[0]!
      return { erro, linha: { ...linha } }
    },
    encerrar: () => {
      linhas = []
      busca = []
    },
  }
}
