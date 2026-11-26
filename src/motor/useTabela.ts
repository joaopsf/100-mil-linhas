import { onBeforeUnmount, reactive, ref, shallowRef, triggerRef, watch } from 'vue'
import { NOME_COLUNA, consultaVazia, type Coluna, type Linha } from './dados'
import { fonteNaThreadPrincipal, fonteNoWorker, type FonteDeDados } from './fonte'

export type Onde = FonteDeDados['onde']

export function useTabela(quantidade: number) {
  const fonte = shallowRef<FonteDeDados>(fonteNoWorker())
  const consulta = reactive(consultaVazia())
  const indices = shallowRef<Uint32Array>(new Uint32Array())
  const total = ref(0)
  const somaValor = ref(0)
  const ultimaOperacao = ref<{ rotulo: string; ms: number } | null>(null)
  const processando = ref(false)
  const carregado = ref(false)

  // Cache das linhas já trazidas, por índice no conjunto de dados (não pela posição na visão).
  const cache = shallowRef(new Map<number, Linha>())
  let pedindo = new Set<number>()

  // Cada consulta ganha um número; resposta de consulta antiga é descartada.
  let rodada = 0

  /** `msAntes` soma um trabalho anterior ao tempo mostrado (a geração, na primeira consulta). */
  async function consultar(rotulo: string, msAntes = 0) {
    const minha = ++rodada
    processando.value = true
    const r = await fonte.value.consultar({ ...consulta, status: [...consulta.status] })
    if (minha !== rodada) return
    indices.value = r.indices
    total.value = r.total
    somaValor.value = r.somaValor
    ultimaOperacao.value = { rotulo, ms: msAntes + r.ms }
    processando.value = false
  }

  async function iniciar() {
    carregado.value = false
    cache.value = new Map()
    pedindo = new Set()
    const r = await fonte.value.iniciar(quantidade)
    carregado.value = true
    await consultar(`Gerou e consultou ${r.total.toLocaleString('pt-BR')} linhas`, r.ms)
  }

  /** Garante no cache as linhas das posições [inicio, fim) da visão atual. */
  async function carregarJanela(inicio: number, fim: number) {
    const faltam: number[] = []
    for (let p = inicio; p < fim && p < indices.value.length; p++) {
      const i = indices.value[p]!
      if (!cache.value.has(i) && !pedindo.has(i)) faltam.push(i)
    }
    if (!faltam.length) return
    faltam.forEach((i) => pedindo.add(i))
    const linhas = await fonte.value.linhas(faltam)
    linhas.forEach((l, k) => {
      cache.value.set(faltam[k]!, l)
      pedindo.delete(faltam[k]!)
    })
    triggerRef(cache)
  }

  const linhaNaPosicao = (posicao: number) => {
    const i = indices.value[posicao]
    return i === undefined ? undefined : cache.value.get(i)
  }

  async function editar(posicao: number, coluna: Coluna, valor: string) {
    const i = indices.value[posicao]
    if (i === undefined) return 'Linha não encontrada'
    const { erro, linha } = await fonte.value.editar(i, coluna, valor)
    if (!erro) {
      cache.value.set(i, linha)
      triggerRef(cache)
    }
    return erro
  }

  function ordenar(coluna: Coluna) {
    if (consulta.ordenarPor !== coluna) {
      consulta.ordenarPor = coluna
      consulta.direcao = 'asc'
    } else if (consulta.direcao === 'asc') consulta.direcao = 'desc'
    else consulta.ordenarPor = null
  }

  async function trocarFonte(onde: Onde) {
    if (onde === fonte.value.onde) return
    fonte.value.encerrar()
    fonte.value = onde === 'worker' ? fonteNoWorker() : fonteNaThreadPrincipal()
    await iniciar()
  }

  // Busca por texto espera a pessoa parar de digitar; o resto consulta na hora.
  let espera: ReturnType<typeof setTimeout> | undefined
  watch(
    () => consulta.busca,
    () => {
      clearTimeout(espera)
      espera = setTimeout(() => consultar(`Buscou "${consulta.busca}"`), 180)
    },
  )
  watch(
    () => [consulta.status.join(), consulta.uf],
    () => consultar('Filtrou'),
  )
  watch(
    () => [consulta.ordenarPor, consulta.direcao],
    () =>
      consultar(
        consulta.ordenarPor
          ? `Ordenou por ${NOME_COLUNA[consulta.ordenarPor]}, ${consulta.direcao === 'asc' ? 'crescente' : 'decrescente'}`
          : 'Tirou a ordenação',
      ),
  )

  onBeforeUnmount(() => fonte.value.encerrar())

  return {
    fonte,
    consulta,
    indices,
    total,
    somaValor,
    ultimaOperacao,
    processando,
    carregado,
    iniciar,
    carregarJanela,
    linhaNaPosicao,
    editar,
    ordenar,
    trocarFonte,
  }
}
