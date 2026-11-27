<script setup lang="ts">
// Ícones de traço que herdam a cor do texto. Ficam escondidos do leitor de tela:
// o nome do botão continua sendo o texto dele.
interface Desenho {
  p: string[]
  c?: [number, number, number][]
}

const DESENHOS = {
  ajuda: { c: [[12, 12, 9]], p: ['M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.4M12 17h.01'] },
  concluir: { p: ['M5 12.5l4.5 4.5L19 7.5'] },
  worker: { p: ['M7 7h10v10H7z', 'M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4'] },
  principal: { p: ['M13 3L5 13h6l-1 8 8-10h-6z'] },
} satisfies Record<string, Desenho>

export type NomeIcone = keyof typeof DESENHOS

const props = defineProps<{ nome: NomeIcone }>()
const desenho: Desenho = DESENHOS[props.nome]
</script>

<template>
  <svg
    class="ico"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <circle v-for="(c, i) in desenho.c" :key="'c' + i" :cx="c[0]" :cy="c[1]" :r="c[2]" />
    <path v-for="(d, i) in desenho.p" :key="'p' + i" :d="d" />
  </svg>
</template>
