// As mensagens entre a tela e o worker. Tipadas dos dois lados: mudou aqui, o TypeScript acusa lá.
import type { Coluna, Consulta, Linha } from './dados'

export type Pedido =
  | { tipo: 'iniciar'; quantidade: number }
  | { tipo: 'consultar'; id: number; consulta: Consulta }
  | { tipo: 'linhas'; id: number; indices: number[] }
  | { tipo: 'editar'; id: number; indice: number; coluna: Coluna; valor: string }

export type Resposta =
  | { tipo: 'pronto'; total: number; ms: number }
  | { tipo: 'consultado'; id: number; indices: Uint32Array; total: number; somaValor: number; ms: number }
  | { tipo: 'linhas'; id: number; linhas: Linha[] }
  | { tipo: 'editado'; id: number; erro: string | null; linha: Linha }

/** Pedido que espera resposta, sem o id (quem pede não escolhe o id). Distribui pela união. */
export type PedidoSemId = Extract<Pedido, { id: number }> extends infer P ? (P extends { id: number } ? Omit<P, 'id'> : never) : never
