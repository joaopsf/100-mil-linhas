import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Quadros por segundo da página, medidos com requestAnimationFrame. Atualiza 4x por segundo. */
export function useFps() {
  const fps = ref(60)
  const pior = ref(60)
  let quadros = 0
  let marco = 0
  let id = 0

  const medir = (agora: number) => {
    quadros++
    const passou = agora - marco
    if (passou >= 250) {
      fps.value = Math.min(60, Math.round((quadros * 1000) / passou))
      pior.value = Math.min(pior.value, fps.value)
      quadros = 0
      marco = agora
    }
    id = requestAnimationFrame(medir)
  }

  onMounted(() => {
    marco = performance.now()
    id = requestAnimationFrame(medir)
  })
  onBeforeUnmount(() => cancelAnimationFrame(id))

  return { fps, pior, zerarPior: () => (pior.value = fps.value) }
}
