<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import GuiaRapido from './components/GuiaRapido.vue'
import IconeTraco from './components/IconeTraco.vue'
import TabelaVirtual, { type DefColuna } from './components/TabelaVirtual.vue'
import { useTabela } from './motor/useTabela'
import { useFps } from './motor/useFps'
import { STATUS, UFS, type Coluna, type Status } from './motor/dados'

const QUANTIDADE = 100_000
const t = useTabela(QUANTIDADE)
const { fps, pior, zerarPior } = useFps()

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' })

const colunas: DefColuna[] = [
  { chave: 'id', titulo: '#', largura: '5.5rem' },
  { chave: 'cliente', titulo: 'Cliente', largura: 'minmax(10rem, 1.4fr)', editavel: true },
  { chave: 'cidade', titulo: 'Cidade', largura: 'minmax(8rem, 1fr)' },
  { chave: 'uf', titulo: 'UF', largura: '4rem' },
  { chave: 'plano', titulo: 'Plano', largura: '6.5rem' },
  { chave: 'valor', titulo: 'Mensalidade', largura: '8.5rem', editavel: true, alinhar: 'direita', formatar: (l) => moeda.format(l.valor) },
  { chave: 'status', titulo: 'Status', largura: '7.5rem', editavel: true },
  { chave: 'criadoEm', titulo: 'Desde', largura: '6.5rem', alinhar: 'direita', formatar: (l) => data.format(l.criadoEm) },
]

function alternarStatus(s: Status) {
  const i = t.consulta.status.indexOf(s)
  if (i >= 0) t.consulta.status.splice(i, 1)
  else t.consulta.status.push(s)
}

async function editar(posicao: number, coluna: Coluna, valor: string, pronto: (erro: string | null) => void) {
  pronto(await t.editar(posicao, coluna, valor))
}

async function trocar(onde: 'worker' | 'principal') {
  await t.trocarFonte(onde)
  zerarPior()
}

onMounted(t.iniciar)

// O guia aparece na primeira visita; depois de fechado, só volta pelo botão "Como testar".
const CHAVE_GUIA = '100k:guia-fechado'
const guiaAberto = ref(localStorage.getItem(CHAVE_GUIA) !== '1')
watch(guiaAberto, (aberto) => localStorage.setItem(CHAVE_GUIA, aberto ? '0' : '1'))
</script>

<template>
  <header class="topo">
    <div class="marca">
      <span class="logo" aria-hidden="true">100k</span>
      <div>
        <h1>100 mil linhas</h1>
        <p>Tabela virtual com filtro e ordenação fora da thread da interface.</p>
      </div>
    </div>
    <div class="topo-direita">
      <button v-if="!guiaAberto" class="como-testar" @click="guiaAberto = true"><IconeTraco nome="ajuda" />Como testar</button>
      <a class="autor" href="https://joaopaulo.omniahub.com.br" target="_blank" rel="noopener">projeto de João Paulo ↗</a>
    </div>
  </header>

  <GuiaRapido v-if="guiaAberto" @fechar="guiaAberto = false" />

  <section class="painel">
    <div class="filtros">
      <label class="busca">
        <span class="sr">Buscar</span>
        <input v-model="t.consulta.busca" type="search" placeholder="Buscar cliente, cidade, plano ou #id" />
      </label>
      <div class="chips" role="group" aria-label="Filtrar por status">
        <button
          v-for="s in STATUS"
          :key="s"
          :class="['chip', s, { ligado: t.consulta.status.includes(s) }]"
          :aria-pressed="t.consulta.status.includes(s)"
          @click="alternarStatus(s)"
        >
          {{ s }}
        </button>
      </div>
      <select v-model="t.consulta.uf" aria-label="Filtrar por UF">
        <option :value="null">Todas as UFs</option>
        <option v-for="uf in UFS" :key="uf" :value="uf">{{ uf }}</option>
      </select>
    </div>

    <div class="onde" role="radiogroup" aria-label="Onde processar">
      <span>Processar em</span>
      <button
        role="radio"
        :aria-checked="t.fonte.value.onde === 'worker'"
        :class="{ ligado: t.fonte.value.onde === 'worker' }"
        @click="trocar('worker')"
      >
        <IconeTraco nome="worker" />
        Web Worker
      </button>
      <button
        role="radio"
        :aria-checked="t.fonte.value.onde === 'principal'"
        :class="{ ligado: t.fonte.value.onde === 'principal', perigo: true }"
        @click="trocar('principal')"
      >
        <IconeTraco nome="principal" />
        Thread principal
      </button>
    </div>
  </section>

  <section class="metricas" aria-live="polite">
    <div class="metrica fps" :class="{ ruim: fps < 30, medio: fps >= 30 && fps < 55 }">
      <b>{{ fps }}</b><span>FPS agora · pior {{ pior }}</span>
    </div>
    <div class="metrica">
      <b>{{ t.ultimaOperacao.value ? `${Math.round(t.ultimaOperacao.value.ms)} ms` : '…' }}</b><span>{{
        t.ultimaOperacao.value?.rotulo ?? 'Gerando dados'
      }}</span>
    </div>
    <div class="metrica">
      <b>{{ t.total.value.toLocaleString('pt-BR') }}</b><span>de {{ QUANTIDADE.toLocaleString('pt-BR') }} linhas</span>
    </div>
    <div class="metrica">
      <b>{{ moeda.format(t.somaValor.value) }}</b><span>soma das mensalidades filtradas</span>
    </div>
    <div
      class="pulso"
      :class="{ ativo: t.processando.value || !t.carregado.value }"
      aria-hidden="true"
      title="Se esta barra para, a interface travou"
    >
      <span />
    </div>
  </section>

  <main class="area">
    <TabelaVirtual
      :colunas="colunas"
      :total="t.total.value"
      :versao="t.indices.value"
      :linha="t.linhaNaPosicao"
      :ordem="t.consulta"
      @janela="t.carregarJanela"
      @ordenar="t.ordenar"
      @editar="editar"
    />
    <p class="ajuda">
      Clique no título pra ordenar · setas, PageUp/PageDown, Home/End navegam · <kbd>Enter</kbd> ou duplo clique edita cliente, mensalidade
      e status · <kbd>Esc</kbd> cancela. Compare: na <strong>Thread principal</strong> a tela para enquanto ordena e o pior FPS cai; no
      worker ela segue respondendo.
    </p>
  </main>
</template>

<style scoped>
.topo-direita {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.como-testar {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border: 1px solid var(--linha);
  background: var(--placa);
  color: var(--texto);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  padding: 0.35rem 0.75rem;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
}
.como-testar:hover {
  border-color: var(--destaque);
  color: var(--destaque);
}
.topo {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 1.1rem clamp(1rem, 3vw, 2rem);
  border-bottom: 1px solid var(--linha);
}
.marca {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}
.logo {
  font: 700 0.8rem var(--mono);
  background: var(--destaque);
  color: #06210f;
  padding: 0.45rem 0.5rem;
  border-radius: 8px;
}
h1 {
  font-size: 1.15rem;
}
.marca p {
  font-size: 0.85rem;
  color: var(--texto-3);
}
.autor {
  font-size: 0.8rem;
  color: var(--texto-3);
  text-decoration: none;
  white-space: nowrap;
}
.autor:hover {
  color: var(--destaque);
}

.painel {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.25rem;
  justify-content: space-between;
  align-items: center;
  padding: 1rem clamp(1rem, 3vw, 2rem) 0;
}
.filtros {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
}
.busca input {
  width: min(22rem, 80vw);
}
input,
select {
  height: 36px;
  padding: 0 0.75rem;
  border-radius: 8px;
  border: 1px solid var(--linha);
  background: var(--placa);
  color: var(--texto);
  font: inherit;
  font-size: 0.88rem;
}
input:focus,
select:focus {
  outline: none;
  border-color: var(--destaque);
}
.chips {
  display: flex;
  gap: 0.35rem;
}
.chip {
  height: 32px;
  padding: 0 0.75rem;
  border-radius: 999px;
  border: 1px solid var(--linha);
  background: transparent;
  color: var(--texto-2);
  font: 600 0.78rem var(--sans);
  cursor: pointer;
  text-transform: capitalize;
}
.chip.ligado {
  border-color: currentColor;
  background: rgba(255, 255, 255, 0.05);
}
.chip.ligado.ativo {
  color: #5be39b;
}
.chip.ligado.atrasado {
  color: #f5b544;
}
.chip.ligado.cancelado {
  color: #f47a7a;
}
.chip.ligado.teste {
  color: #9aa8ff;
}
.onde {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  color: var(--texto-3);
}
.onde span {
  margin-right: 0.35rem;
}
.onde button {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 32px;
  padding: 0 0.8rem;
  border: 1px solid var(--linha);
  background: transparent;
  color: var(--texto-2);
  border-radius: 8px;
  font: 600 0.8rem var(--sans);
  cursor: pointer;
}
.onde button.ligado {
  border-color: var(--destaque);
  color: var(--destaque);
  background: var(--destaque-suave);
}
.onde button.ligado.perigo {
  border-color: var(--perigo);
  color: var(--perigo);
  background: rgba(240, 82, 82, 0.1);
}

.metricas {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: stretch;
  padding: 1rem clamp(1rem, 3vw, 2rem);
}
.metrica {
  background: var(--placa);
  border: 1px solid var(--linha);
  border-radius: 10px;
  padding: 0.55rem 0.9rem;
  min-width: 9.5rem;
  display: flex;
  flex-direction: column;
}
.metrica b {
  font: 700 1.15rem var(--mono);
}
.metrica span {
  font-size: 0.75rem;
  color: var(--texto-3);
}
.fps b {
  color: var(--destaque);
}
.fps.medio b {
  color: #f5b544;
}
.fps.ruim b {
  color: var(--perigo);
}
.pulso {
  flex: 1;
  min-width: 8rem;
  align-self: center;
  height: 4px;
  border-radius: 999px;
  background: var(--linha);
  overflow: hidden;
}
.pulso span {
  display: block;
  width: 30%;
  height: 100%;
  border-radius: inherit;
  background: var(--destaque);
  animation: correr 1.1s linear infinite;
}
.pulso:not(.ativo) span {
  opacity: 0.35;
}
@keyframes correr {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(340%);
  }
}

.area {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0 clamp(1rem, 3vw, 2rem) 1rem;
  flex: 1;
  min-height: 22rem;
}
.ajuda {
  font-size: 0.78rem;
  color: var(--texto-3);
}
kbd {
  font: 0.72rem var(--mono);
  border: 1px solid var(--linha);
  border-radius: 4px;
  padding: 0 0.3rem;
}
.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
@media (max-width: 760px) {
  .area {
    flex: none;
    height: 75vh;
  }
  .autor {
    display: none;
  }
}
</style>
