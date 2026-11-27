<script setup lang="ts">
import IconeTraco from './IconeTraco.vue'
// Caixa "Teste em 1 minuto": diz pra quem chega pelo link o que o app faz e o que testar.
// Fecha e lembra no aparelho; o botão "Como testar" do topo abre de novo.
defineEmits<{ fechar: [] }>()
</script>

<template>
  <section class="guia" aria-labelledby="guia-titulo">
    <div class="corpo">
      <h2 id="guia-titulo">Teste em 1 minuto</h2>
      <p class="oque">Uma tabela com 100 mil registros que continua fluida enquanto você rola, busca, filtra e ordena.</p>
      <ol>
        <li>Clique numa linha e aperte <kbd>End</kbd>: vai direto pra linha 100.000, sem travar.</li>
        <li>Busque um nome ou filtre por status e UF.</li>
        <li>Clique no título de uma coluna pra ordenar. Duplo clique numa célula de cliente, mensalidade ou status edita.</li>
        <li>Troque <b>Processar em</b> pra <b>Thread principal</b> e ordene de novo.</li>
      </ol>
      <p class="reparar">
        <b>Repare</b> no FPS e na barra verde que corre embaixo dos números: na thread principal a tela congela enquanto ordena; no Web
        Worker ela segue respondendo.
      </p>
    </div>
    <div class="acoes">
      <button class="entendi" @click="$emit('fechar')"><IconeTraco nome="concluir" />Entendi</button>
      <button class="fechar" aria-label="Fechar o guia" @click="$emit('fechar')">×</button>
    </div>
  </section>
</template>

<style scoped>
.guia {
  display: flex;
  gap: 1rem;
  justify-content: space-between;
  align-items: flex-start;
  margin: 1rem clamp(1rem, 3vw, 2rem) 0;
  padding: 1rem 1.25rem;
  background: var(--destaque-suave);
  border: 1px solid rgba(61, 220, 132, 0.35);
  border-radius: 10px;
}
h2 {
  font-size: 0.95rem;
  color: var(--destaque);
}
.oque {
  color: var(--texto-2);
  margin-top: 0.2rem;
  font-size: 0.88rem;
}
ol {
  margin: 0.6rem 0 0 1.2rem;
  display: grid;
  gap: 0.2rem;
  font-size: 0.86rem;
}
.reparar {
  margin-top: 0.6rem;
  font-size: 0.84rem;
  color: var(--texto-2);
}
kbd {
  font: 600 0.75rem var(--mono);
  padding: 0.05rem 0.35rem;
  border: 1px solid var(--linha);
  border-radius: 4px;
  background: var(--placa);
}
.acoes {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}
.entendi {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border: 0;
  background: var(--destaque);
  color: #06210f;
  font: inherit;
  font-weight: 600;
  font-size: 0.85rem;
  padding: 0.5rem 0.9rem;
  border-radius: 8px;
  cursor: pointer;
}
.fechar {
  width: 2.25rem;
  height: 2.25rem;
  border: 0;
  background: none;
  color: var(--texto-3);
  font-size: 1.4rem;
  line-height: 1;
  border-radius: 8px;
  cursor: pointer;
}
.fechar:hover {
  color: var(--texto);
}
@media (max-width: 640px) {
  .guia {
    flex-direction: column;
  }
  .acoes {
    align-self: stretch;
    justify-content: space-between;
  }
}
</style>
