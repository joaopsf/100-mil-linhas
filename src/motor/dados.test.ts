import { describe, expect, it } from 'vitest'
import { aplicarConsulta, consultaVazia, editarCelula, gerarLinhas, indiceDeBusca, normalizar, type Consulta, type Linha } from './dados'

const consulta = (parcial: Partial<Consulta> = {}): Consulta => ({ ...consultaVazia(), ...parcial })

function base(): { linhas: Linha[]; busca: string[] } {
  const linhas: Linha[] = [
    { id: 1, cliente: 'João Lima', cidade: 'Belo Horizonte', uf: 'MG', plano: 'Pro', valor: 150, status: 'ativo', criadoEm: 3 },
    { id: 2, cliente: 'ana Gomes', cidade: 'Santos', uf: 'SP', plano: 'Essencial', valor: 50, status: 'atrasado', criadoEm: 1 },
    { id: 3, cliente: 'Bruno Reis', cidade: 'Contagem', uf: 'MG', plano: 'Pro', valor: 150, status: 'cancelado', criadoEm: 2 },
    { id: 4, cliente: 'Álvaro Dias', cidade: 'Recife', uf: 'PE', plano: 'Empresa', valor: 500.5, status: 'ativo', criadoEm: 4 },
  ]
  return { linhas, busca: indiceDeBusca(linhas) }
}

const ids = (linhas: Linha[], indices: Uint32Array) => Array.from(indices, (i) => linhas[i]!.id)

describe('gerarLinhas', () => {
  it('é determinístico pela semente', () => {
    expect(gerarLinhas(500, 7)).toEqual(gerarLinhas(500, 7))
    expect(gerarLinhas(50, 7)).not.toEqual(gerarLinhas(50, 8))
  })

  it('gera a quantidade pedida com ids sequenciais e campos válidos', () => {
    const linhas = gerarLinhas(1000)
    expect(linhas).toHaveLength(1000)
    expect(linhas.map((l) => l.id)).toEqual(Array.from({ length: 1000 }, (_, i) => i + 1))
    for (const l of linhas) {
      expect(l.valor).toBeGreaterThan(0)
      expect(l.cliente).toMatch(/\S+ \S+/)
    }
  })
})

describe('aplicarConsulta', () => {
  it('sem filtro devolve tudo na ordem original e soma os valores', () => {
    const { linhas, busca } = base()
    const r = aplicarConsulta(linhas, busca, consulta())
    expect(ids(linhas, r.indices)).toEqual([1, 2, 3, 4])
    expect(r.total).toBe(4)
    expect(r.somaValor).toBe(850.5)
  })

  it('busca ignora acento e caixa', () => {
    const { linhas, busca } = base()
    expect(ids(linhas, aplicarConsulta(linhas, busca, consulta({ busca: 'JOAO' })).indices)).toEqual([1])
    expect(ids(linhas, aplicarConsulta(linhas, busca, consulta({ busca: 'alvaro' })).indices)).toEqual([4])
    expect(ids(linhas, aplicarConsulta(linhas, busca, consulta({ busca: '  belo ' })).indices)).toEqual([1])
  })

  it('combina status, UF e busca', () => {
    const { linhas, busca } = base()
    const r = aplicarConsulta(linhas, busca, consulta({ status: ['ativo', 'cancelado'], uf: 'MG' }))
    expect(ids(linhas, r.indices)).toEqual([1, 3])
    expect(r.somaValor).toBe(300)
    expect(aplicarConsulta(linhas, busca, consulta({ uf: 'MG', busca: 'santos' })).total).toBe(0)
  })

  it('ordena texto com regras do português, sem diferenciar caixa nem acento', () => {
    const { linhas, busca } = base()
    const r = aplicarConsulta(linhas, busca, consulta({ ordenarPor: 'cliente' }))
    expect(ids(linhas, r.indices)).toEqual([4, 2, 3, 1])
  })

  it('ordena número nas duas direções, e a ordenação é estável', () => {
    const { linhas, busca } = base()
    expect(ids(linhas, aplicarConsulta(linhas, busca, consulta({ ordenarPor: 'valor' })).indices)).toEqual([2, 1, 3, 4])
    expect(ids(linhas, aplicarConsulta(linhas, busca, consulta({ ordenarPor: 'valor', direcao: 'desc' })).indices)).toEqual([4, 1, 3, 2])
  })

  it('aguenta 100 mil linhas', () => {
    const linhas = gerarLinhas(100_000)
    const r = aplicarConsulta(linhas, indiceDeBusca(linhas), consulta({ status: ['atrasado'], ordenarPor: 'cliente' }))
    expect(r.total).toBeGreaterThan(1000)
    for (let k = 1; k < 200; k++) {
      expect(normalizar(linhas[r.indices[k - 1]!]!.cliente) <= normalizar(linhas[r.indices[k]!]!.cliente)).toBe(true)
    }
  })
})

describe('editarCelula', () => {
  it('aceita valor no formato brasileiro', () => {
    const l = base().linhas[0]!
    expect(editarCelula(l, 'valor', '1.234,5')).toBeNull()
    expect(l.valor).toBe(1234.5)
  })

  it('recusa valor, status e nome inválidos sem mexer na linha', () => {
    const l = base().linhas[0]!
    expect(editarCelula(l, 'valor', 'abc')).toBe('Valor inválido')
    expect(editarCelula(l, 'valor', '-3')).toBe('Valor inválido')
    expect(editarCelula(l, 'status', 'pago')).toBe('Status inválido')
    expect(editarCelula(l, 'cliente', '   ')).toBe('Nome vazio')
    expect(editarCelula(l, 'id', '9')).toBe('Coluna não editável')
    expect(l).toEqual(base().linhas[0])
  })

  it('apara o nome e troca o status', () => {
    const l = base().linhas[0]!
    expect(editarCelula(l, 'cliente', '  Maria Souza ')).toBeNull()
    expect(editarCelula(l, 'status', 'teste')).toBeNull()
    expect(l).toMatchObject({ cliente: 'Maria Souza', status: 'teste' })
  })
})
