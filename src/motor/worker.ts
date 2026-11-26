// O worker é dono dos dados. A tela só pede "rode esta consulta" e "me dê estas linhas".
// O resultado da consulta volta como Uint32Array TRANSFERIDO (sem cópia), não como lista de objetos.
import { aplicarConsulta, editarCelula, gerarLinhas, indiceDeBusca, type Linha } from './dados'
import type { Pedido, Resposta } from './protocolo'

let linhas: Linha[] = []
let busca: string[] = []

const responder = (r: Resposta, transferir: Transferable[] = []) => postMessage(r, { transfer: transferir })

onmessage = (e: MessageEvent<Pedido>) => {
  const p = e.data
  switch (p.tipo) {
    case 'iniciar': {
      const t0 = performance.now()
      linhas = gerarLinhas(p.quantidade)
      busca = indiceDeBusca(linhas)
      responder({ tipo: 'pronto', total: linhas.length, ms: performance.now() - t0 })
      break
    }
    case 'consultar': {
      const r = aplicarConsulta(linhas, busca, p.consulta)
      responder({ tipo: 'consultado', id: p.id, ...r }, [r.indices.buffer])
      break
    }
    case 'linhas':
      responder({ tipo: 'linhas', id: p.id, linhas: p.indices.map((i) => linhas[i]!) })
      break
    case 'editar': {
      const linha = linhas[p.indice]!
      const erro = editarCelula(linha, p.coluna, p.valor)
      if (!erro && p.coluna === 'cliente') busca[p.indice] = indiceDeBusca([linha])[0]!
      responder({ tipo: 'editado', id: p.id, erro, linha })
      break
    }
  }
}
