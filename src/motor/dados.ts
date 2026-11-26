// Geração dos dados e o "motor" de consulta. Funções puras, sem DOM:
// rodam igual no worker e na thread principal (pra comparar) e são testadas direto.

export const STATUS = ['ativo', 'atrasado', 'cancelado', 'teste'] as const
export type Status = (typeof STATUS)[number]
export const PLANOS = ['Essencial', 'Pro', 'Empresa'] as const
export const UFS = ['MG', 'SP', 'RJ', 'BA', 'PR', 'RS', 'SC', 'PE', 'GO', 'DF'] as const

export interface Linha {
  id: number
  cliente: string
  cidade: string
  uf: string
  plano: string
  valor: number
  status: Status
  criadoEm: number
}

export type Coluna = keyof Linha
export type Direcao = 'asc' | 'desc'

/** Nome da coluna pra mensagens na tela. */
export const NOME_COLUNA: Record<Coluna, string> = {
  id: 'número',
  cliente: 'cliente',
  cidade: 'cidade',
  uf: 'UF',
  plano: 'plano',
  valor: 'mensalidade',
  status: 'status',
  criadoEm: 'data de entrada',
}

export interface Consulta {
  busca: string
  status: Status[]
  uf: string | null
  ordenarPor: Coluna | null
  direcao: Direcao
}

export interface Resultado {
  /** Índices das linhas visíveis, na ordem da visão. */
  indices: Uint32Array
  total: number
  somaValor: number
  ms: number
}

export const consultaVazia = (): Consulta => ({ busca: '', status: [], uf: null, ordenarPor: null, direcao: 'asc' })

// Gerador pseudoaleatório com semente (mulberry32): os mesmos 100 mil registros em toda máquina,
// o que deixa a demo e os testes reproduzíveis.
export function aleatorio(semente: number) {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const NOMES = [
  'Ana',
  'Bruno',
  'Carla',
  'Diego',
  'Elisa',
  'Fábio',
  'Gabriela',
  'Heitor',
  'Isabela',
  'João',
  'Larissa',
  'Marcos',
  'Natália',
  'Otávio',
  'Paula',
  'Rafael',
  'Sofia',
  'Thiago',
  'Vitória',
  'Yuri',
]
const SOBRENOMES = [
  'Almeida',
  'Barbosa',
  'Cardoso',
  'Duarte',
  'Esteves',
  'Ferreira',
  'Gomes',
  'Lima',
  'Martins',
  'Nogueira',
  'Oliveira',
  'Pereira',
  'Queiroz',
  'Ribeiro',
  'Santos',
  'Teixeira',
]
const CIDADES: Record<string, string[]> = {
  MG: ['Belo Horizonte', 'Uberlândia', 'Contagem', 'Juiz de Fora', 'Lagoa Santa'],
  SP: ['São Paulo', 'Campinas', 'Santos', 'Ribeirão Preto'],
  RJ: ['Rio de Janeiro', 'Niterói', 'Petrópolis'],
  BA: ['Salvador', 'Feira de Santana'],
  PR: ['Curitiba', 'Londrina', 'Maringá'],
  RS: ['Porto Alegre', 'Caxias do Sul'],
  SC: ['Florianópolis', 'Joinville', 'Blumenau'],
  PE: ['Recife', 'Olinda'],
  GO: ['Goiânia', 'Anápolis'],
  DF: ['Brasília'],
}

export function gerarLinhas(quantidade: number, semente = 42): Linha[] {
  const r = aleatorio(semente)
  const pegar = <T>(lista: readonly T[]) => lista[Math.floor(r() * lista.length)]!
  const inicio = Date.UTC(2023, 0, 1)
  const periodo = Date.UTC(2026, 10, 1) - inicio
  const linhas: Linha[] = new Array(quantidade)
  for (let i = 0; i < quantidade; i++) {
    const uf = pegar(UFS)
    const plano = pegar(PLANOS)
    const base = plano === 'Essencial' ? 49 : plano === 'Pro' ? 149 : 499
    linhas[i] = {
      id: i + 1,
      cliente: `${pegar(NOMES)} ${pegar(SOBRENOMES)}`,
      cidade: pegar(CIDADES[uf]!),
      uf,
      plano,
      valor: Math.round((base + r() * base * 0.6) * 100) / 100,
      status: r() < 0.72 ? 'ativo' : pegar(STATUS),
      criadoEm: inicio + Math.floor(r() * periodo),
    }
  }
  return linhas
}

/** Tira acento e caixa, pra "joao" achar "João". */
export const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Índice de busca pré-calculado uma vez: busca por texto vira um includes() por linha. */
export const indiceDeBusca = (linhas: Linha[]) => linhas.map((l) => normalizar(`${l.id} ${l.cliente} ${l.cidade} ${l.uf} ${l.plano}`))

const coletor = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true })

/**
 * Ordena os índices pela coluna. Em vez de chamar o Collator a cada comparação (milhões de vezes),
 * ordena só os valores distintos de texto uma vez e troca cada um pela sua posição: a ordenação
 * principal vira comparação de números. Empate desempata pelo índice, então o resultado é estável.
 */
export function ordenarIndices(linhas: Linha[], indices: number[], col: Coluna, direcao: Direcao) {
  const sinal = direcao === 'asc' ? 1 : -1
  const chave = new Float64Array(linhas.length)
  if (typeof linhas[0]?.[col] === 'string') {
    const distintos = [...new Set(indices.map((i) => linhas[i]![col] as string))].sort(coletor.compare)
    const posicao = new Map(distintos.map((v, k) => [v, k]))
    for (const i of indices) chave[i] = posicao.get(linhas[i]![col] as string)!
  } else {
    for (const i of indices) chave[i] = linhas[i]![col] as number
  }
  indices.sort((a, b) => sinal * (chave[a]! - chave[b]!) || a - b)
}

export function aplicarConsulta(linhas: Linha[], busca: string[], c: Consulta): Resultado {
  const t0 = performance.now()
  const termo = normalizar(c.busca.trim())
  const status = c.status.length ? new Set<Status>(c.status) : null

  const indices: number[] = []
  let somaValor = 0
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i]!
    if (status && !status.has(l.status)) continue
    if (c.uf && l.uf !== c.uf) continue
    if (termo && !busca[i]!.includes(termo)) continue
    indices.push(i)
    somaValor += l.valor
  }

  if (c.ordenarPor) ordenarIndices(linhas, indices, c.ordenarPor, c.direcao)

  return {
    indices: Uint32Array.from(indices),
    total: indices.length,
    somaValor: Math.round(somaValor * 100) / 100,
    ms: performance.now() - t0,
  }
}

/** Valida e aplica a edição de uma célula. Devolve o erro em texto, ou null. */
export function editarCelula(linha: Linha, coluna: Coluna, valor: string): string | null {
  if (coluna === 'valor') {
    const n = Number(valor.replace(/\./g, '').replace(',', '.'))
    if (!Number.isFinite(n) || n < 0) return 'Valor inválido'
    linha.valor = Math.round(n * 100) / 100
    return null
  }
  if (coluna === 'status') {
    if (!STATUS.includes(valor as Status)) return 'Status inválido'
    linha.status = valor as Status
    return null
  }
  if (coluna === 'cliente') {
    if (!valor.trim()) return 'Nome vazio'
    linha.cliente = valor.trim()
    return null
  }
  return 'Coluna não editável'
}
