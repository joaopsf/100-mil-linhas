<script setup lang="ts">
// Tabela com rolagem virtual feita do zero. Só as linhas visíveis (mais uma sobra)
// existem no DOM; um espaçador com a altura total mantém a barra de rolagem honesta.
// Grid acessível: role="grid", aria-rowcount com o total real e aria-rowindex em cada linha.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { calcularJanela, rolarAte } from '../motor/janela'
import type { Coluna, Consulta, Linha } from '../motor/dados'
import { STATUS } from '../motor/dados'

export interface DefColuna {
  chave: Coluna
  titulo: string
  largura: string
  editavel?: boolean
  alinhar?: 'direita'
  formatar?: (l: Linha) => string
}

const props = defineProps<{
  colunas: DefColuna[]
  total: number
  versao: Uint32Array
  linha: (posicao: number) => Linha | undefined
  ordem: Pick<Consulta, 'ordenarPor' | 'direcao'>
}>()
const emit = defineEmits<{
  janela: [inicio: number, fim: number]
  ordenar: [coluna: Coluna]
  editar: [posicao: number, coluna: Coluna, valor: string, pronto: (erro: string | null) => void]
}>()

const ALTURA = 40
const corpo = ref<HTMLDivElement>()
const cabecalho = ref<HTMLDivElement>()
const scrollTop = ref(0)
const alturaVisivel = ref(600)
const ativa = ref({ linha: 0, coluna: 0 })
const editando = ref<{ posicao: number; coluna: Coluna; valor: string; erro: string | null } | null>(null)

const janela = computed(() => calcularJanela(scrollTop.value, alturaVisivel.value, ALTURA, props.total))
const posicoes = computed(() => Array.from({ length: janela.value.fim - janela.value.inicio }, (_, k) => janela.value.inicio + k))
const gradeColunas = computed(() => props.colunas.map((c) => c.largura).join(' '))
// Soma do mínimo de cada coluna ('5rem' ou 'minmax(10rem, 1fr)'): abaixo disso a tabela rola de lado.
const larguraMinima = computed(() => `${props.colunas.reduce((soma, c) => soma + parseFloat(c.largura.replace('minmax(', '')), 0)}rem`)

// O navegador já entrega no máximo um evento de scroll por quadro; não precisa de throttle extra.
function aoRolar() {
  scrollTop.value = corpo.value!.scrollTop
  // Em tela estreita a tabela rola de lado: o cabeçalho acompanha.
  cabecalho.value!.scrollLeft = corpo.value!.scrollLeft
}

let observador: ResizeObserver | null = null
onMounted(() => {
  observador = new ResizeObserver(([e]) => (alturaVisivel.value = e!.contentRect.height))
  observador.observe(corpo.value!)
})
onBeforeUnmount(() => observador?.disconnect())

watch(
  [() => janela.value.inicio, () => janela.value.fim, () => props.versao],
  () => emit('janela', janela.value.inicio, janela.value.fim),
  { immediate: true },
)

// Consulta nova: volta pro topo.
watch(
  () => props.versao,
  () => {
    if (corpo.value) corpo.value.scrollTop = 0
    scrollTop.value = 0
    ativa.value.linha = 0
  },
)

function focarCelula() {
  corpo.value!.scrollTop = rolarAte(ativa.value.linha, corpo.value!.scrollTop, corpo.value!.clientHeight, ALTURA)
}

function teclado(e: KeyboardEvent) {
  if (editando.value) return
  const max = props.total - 1
  const porTela = Math.floor(alturaVisivel.value / ALTURA)
  const a = ativa.value
  const mapa: Record<string, () => void> = {
    ArrowDown: () => (a.linha = Math.min(max, a.linha + 1)),
    ArrowUp: () => (a.linha = Math.max(0, a.linha - 1)),
    ArrowRight: () => (a.coluna = Math.min(props.colunas.length - 1, a.coluna + 1)),
    ArrowLeft: () => (a.coluna = Math.max(0, a.coluna - 1)),
    PageDown: () => (a.linha = Math.min(max, a.linha + porTela)),
    PageUp: () => (a.linha = Math.max(0, a.linha - porTela)),
    Home: () => (a.linha = 0),
    End: () => (a.linha = max),
    Enter: () => comecarEdicao(a.linha, a.coluna),
    F2: () => comecarEdicao(a.linha, a.coluna),
  }
  const acao = mapa[e.key]
  if (!acao) return
  e.preventDefault()
  acao()
  focarCelula()
}

async function comecarEdicao(posicao: number, indiceColuna: number) {
  const col = props.colunas[indiceColuna]!
  const l = props.linha(posicao)
  if (!col.editavel || !l) return
  ativa.value = { linha: posicao, coluna: indiceColuna }
  editando.value = {
    posicao,
    coluna: col.chave,
    valor: col.chave === 'valor' ? String(l.valor).replace('.', ',') : String(l[col.chave]),
    erro: null,
  }
  await nextTick()
  const campo = corpo.value!.querySelector<HTMLInputElement | HTMLSelectElement>('.editor')
  campo?.focus()
  if (campo instanceof HTMLInputElement) campo.select()
}

function salvar() {
  const e = editando.value
  if (!e) return
  emit('editar', e.posicao, e.coluna, e.valor, (erro) => {
    if (erro) e.erro = erro
    else {
      editando.value = null
      corpo.value!.focus()
    }
  })
}

function cancelar() {
  editando.value = null
  corpo.value!.focus()
}

const ariaSort = (c: DefColuna) =>
  props.ordem.ordenarPor !== c.chave ? 'none' : props.ordem.direcao === 'asc' ? 'ascending' : 'descending'
</script>

<template>
  <div class="tabela" role="grid" :aria-rowcount="total + 1" :aria-colcount="colunas.length">
    <div ref="cabecalho" class="cabecalho" role="row" aria-rowindex="1" :style="{ gridTemplateColumns: gradeColunas }">
      <button
        v-for="c in colunas"
        :key="c.chave"
        role="columnheader"
        :aria-sort="ariaSort(c)"
        :class="{ direita: c.alinhar === 'direita', ordenada: ordem.ordenarPor === c.chave }"
        @click="emit('ordenar', c.chave)"
      >
        {{ c.titulo }}
        <span class="seta" aria-hidden="true">{{ ordem.ordenarPor === c.chave ? (ordem.direcao === 'asc' ? '↑' : '↓') : '↕' }}</span>
      </button>
    </div>

    <div
      ref="corpo"
      class="corpo"
      tabindex="0"
      aria-label="Linhas da tabela. Setas navegam, Enter edita."
      @scroll="aoRolar"
      @keydown="teclado"
    >
      <div class="espaco" :style="{ height: `${janela.alturaTotal}px`, minWidth: larguraMinima }">
        <div class="linhas" :style="{ transform: `translateY(${janela.deslocamento}px)` }">
          <div
            v-for="p in posicoes"
            :key="p"
            class="linha"
            role="row"
            :aria-rowindex="p + 2"
            :class="{ par: p % 2 === 1, ativa: ativa.linha === p }"
            :style="{ gridTemplateColumns: gradeColunas, height: `${ALTURA}px` }"
          >
            <template v-if="linha(p)">
              <div
                v-for="(c, ci) in colunas"
                :key="c.chave"
                role="gridcell"
                class="celula"
                :class="[c.alinhar, `col-${c.chave}`, { foco: ativa.linha === p && ativa.coluna === ci, editavel: c.editavel }]"
                @click="ativa = { linha: p, coluna: ci }"
                @dblclick="comecarEdicao(p, ci)"
              >
                <template v-if="editando?.posicao === p && editando.coluna === c.chave">
                  <select
                    v-if="c.chave === 'status'"
                    v-model="editando.valor"
                    class="editor"
                    @keydown.enter.prevent="salvar"
                    @keydown.esc="cancelar"
                    @change="salvar"
                    @blur="cancelar"
                  >
                    <option v-for="s in STATUS" :key="s" :value="s">{{ s }}</option>
                  </select>
                  <input
                    v-else
                    v-model="editando.valor"
                    class="editor"
                    :class="{ invalido: editando.erro }"
                    :title="editando.erro ?? ''"
                    @keydown.enter.prevent="salvar"
                    @keydown.esc="cancelar"
                    @blur="cancelar"
                  />
                </template>
                <template v-else-if="c.chave === 'status'">
                  <span class="status" :class="linha(p)!.status">{{ linha(p)!.status }}</span>
                </template>
                <template v-else>{{ c.formatar ? c.formatar(linha(p)!) : linha(p)![c.chave] }}</template>
              </div>
            </template>
            <div v-else class="carregando" :style="{ gridColumn: `1 / -1` }"><span /></div>
          </div>
        </div>
      </div>
      <p v-if="!total" class="vazio">Nenhuma linha com esses filtros.</p>
    </div>
  </div>
</template>

<style scoped>
.tabela {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
  background: var(--placa);
  border: 1px solid var(--linha);
  border-radius: 12px;
  overflow: hidden;
}
.cabecalho {
  display: grid;
  overflow: hidden;
  scrollbar-gutter: stable;
  border-bottom: 1px solid var(--linha);
  background: var(--placa-2);
}
.cabecalho button {
  all: unset;
  box-sizing: border-box;
  padding: 0 0.85rem;
  height: 42px;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font: 600 0.72rem var(--sans);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--texto-3);
  cursor: pointer;
}
.cabecalho button:hover,
.cabecalho button.ordenada {
  color: var(--texto);
}
.cabecalho button:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.cabecalho button.direita {
  justify-content: flex-end;
}
.seta {
  font-size: 0.8rem;
  opacity: 0.6;
}
.corpo {
  flex: 1;
  overflow: auto;
  scrollbar-gutter: stable;
  position: relative;
  outline: none;
  contain: strict;
}
.corpo:focus-visible {
  box-shadow: inset 0 0 0 2px var(--destaque);
}
.espaco {
  position: relative;
}
.linhas {
  position: absolute;
  inset: 0 0 auto;
  will-change: transform;
}
.linha {
  display: grid;
  align-items: center;
  border-bottom: 1px solid var(--linha-suave);
}
.linha.par {
  background: var(--placa-2);
}
.linha.ativa {
  background: var(--destaque-suave);
}
.celula {
  padding: 0 0.85rem;
  height: 100%;
  display: flex;
  align-items: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.86rem;
  font-variant-numeric: tabular-nums;
}
.celula.direita {
  justify-content: flex-end;
}
.celula.foco {
  box-shadow: inset 0 0 0 2px var(--destaque);
}
.celula.editavel {
  cursor: text;
}
.col-id {
  color: var(--texto-3);
  font-family: var(--mono);
  font-size: 0.78rem;
}
.editor {
  width: 100%;
  height: 30px;
  font: inherit;
  padding: 0 0.5rem;
  border: 1px solid var(--destaque);
  border-radius: 6px;
  background: var(--fundo);
  color: var(--texto);
}
.editor.invalido {
  border-color: var(--perigo);
}
.status {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
}
.status.ativo {
  background: rgba(52, 199, 123, 0.15);
  color: #5be39b;
}
.status.atrasado {
  background: rgba(245, 166, 35, 0.15);
  color: #f5b544;
}
.status.cancelado {
  background: rgba(240, 82, 82, 0.15);
  color: #f47a7a;
}
.status.teste {
  background: rgba(120, 140, 255, 0.15);
  color: #9aa8ff;
}
.carregando {
  padding: 0 0.85rem;
}
.carregando span {
  display: block;
  height: 10px;
  width: 40%;
  border-radius: 4px;
  background: var(--linha);
}
.vazio {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--texto-3);
}
</style>
