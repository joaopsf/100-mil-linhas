import { describe, expect, it } from 'vitest'
import { consultaVazia } from './dados'
import { fonteNaThreadPrincipal } from './fonte'

// A fonte do worker usa o mesmo motor; aqui o contrato é testado sem precisar de Worker no jsdom.
describe('fonteNaThreadPrincipal', () => {
  it('gera, consulta e devolve as linhas pedidas', async () => {
    const f = fonteNaThreadPrincipal()
    expect((await f.iniciar(2000)).total).toBe(2000)
    const r = await f.consultar(consultaVazia())
    expect(r.total).toBe(2000)
    const [primeira] = await f.linhas([0])
    expect(primeira!.id).toBe(1)
  })

  it('edição de nome entra na busca na hora', async () => {
    const f = fonteNaThreadPrincipal()
    await f.iniciar(100)
    const { erro, linha } = await f.editar(10, 'cliente', 'Zuleica Prado')
    expect(erro).toBeNull()
    expect(linha.cliente).toBe('Zuleica Prado')
    const r = await f.consultar({ ...consultaVazia(), busca: 'zuleica' })
    expect(Array.from(r.indices)).toEqual([10])
  })

  it('edição recusada devolve o erro e não altera a linha', async () => {
    const f = fonteNaThreadPrincipal()
    await f.iniciar(10)
    const antes = (await f.linhas([3]))[0]!.valor
    const { erro, linha } = await f.editar(3, 'valor', 'xyz')
    expect(erro).toBe('Valor inválido')
    expect(linha.valor).toBe(antes)
  })
})
