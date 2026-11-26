# 100 mil linhas

Tabela com **100 mil registros** que filtra, ordena e edita sem travar a tela. Feita em **Vue 3 + TypeScript**, com rolagem virtual escrita do zero e o processamento rodando num **Web Worker**.

**[Ver funcionando](https://joaopsf.github.io/100-mil-linhas/)** · tem um botão que leva o mesmo trabalho pra thread da interface, pra você ver a diferença no contador de FPS.

## O problema

Painel administrativo com lista grande é onde o front-end costuma quebrar: montar 100 mil linhas no DOM trava o navegador, e ordenar 100 mil objetos na thread da interface congela a tela por centenas de milissegundos. A solução comum é paginar no servidor, mas nem sempre dá (exportações, planilhas, telas offline, conferência de dados).

Este projeto mostra como resolver no próprio navegador.

## O que dá pra fazer

- Rolar pelas 100 mil linhas com a barra de rolagem honesta (altura real da lista).
- Buscar por cliente, cidade, plano ou número, sem diferenciar acento nem maiúscula (`joao` acha `João`).
- Filtrar por status e UF, e ver a soma das mensalidades filtradas.
- Ordenar por qualquer coluna (crescente, decrescente, sem ordem), com regras do português (`Álvaro` vem antes de `Bruno`).
- Editar cliente, mensalidade e status direto na célula, com validação. Valor aceita o formato brasileiro (`1.234,50`).
- Navegar só pelo teclado: setas, PageUp/PageDown, Home/End, Enter ou F2 pra editar, Esc pra cancelar.
- Comparar **Web Worker x thread principal** em tempo real: FPS atual, pior FPS e uma barra animada que para quando a interface trava.

## Decisões técnicas

**Rolagem virtual sem biblioteca.**
Só as linhas visíveis mais uma sobra de 8 pra cada lado existem no DOM (umas 40, com 10 ou 100 mil registros). Um espaçador com a altura total mantém a barra de rolagem real, e as linhas montadas descem com `transform`. O cálculo está isolado em uma função pura ([`janela.ts`](src/motor/janela.ts)) e testado separado do componente.

**O worker é dono dos dados.**
A tela nunca recebe as 100 mil linhas. O worker gera, filtra, ordena e devolve só um `Uint32Array` com a ordem da visão, **transferido sem cópia** (`postMessage` com transferable). A tabela pede ao worker apenas as linhas da janela visível e guarda um cache por índice.

**A tela não sabe onde o trabalho roda.**
Worker e thread principal implementam a mesma interface `FonteDeDados` ([`fonte.ts`](src/motor/fonte.ts)). Trocar uma pela outra é uma linha, e é isso que o botão de comparação faz.

**Respostas fora de ordem não bagunçam a tela.**
Cada pedido ao worker tem um id. Cada consulta ganha um número de rodada, e resultado de consulta antiga é descartado. A busca espera 180 ms sem digitação antes de consultar.

**Protocolo tipado.**
As mensagens entre tela e worker são uniões discriminadas em [`protocolo.ts`](src/motor/protocolo.ts). Mudou o formato de um lado, o TypeScript acusa do outro.

**Dados reproduzíveis.**
Os registros vêm de um gerador pseudoaleatório com semente (mulberry32): os mesmos dados em toda máquina, o que deixa a demo e os testes determinísticos.

**Busca barata.**
O texto pesquisável de cada linha é normalizado (sem acento, minúsculo) uma vez só. A busca vira um `includes` por linha, e a edição de nome atualiza esse índice na hora.

**Acessibilidade.**
`role="grid"` com `aria-rowcount` do total real e `aria-rowindex` em cada linha montada, `aria-sort` nos cabeçalhos, filtros com `aria-pressed` e foco visível. A animação respeita `prefers-reduced-motion`.

**Ordenação de texto sem chamar o Collator milhões de vezes.**
Ordenar 100 mil nomes com `Intl.Collator` no comparador custa umas 1,7 milhão de comparações com regra de idioma. Em vez disso, os valores distintos da coluna (algumas centenas) são ordenados uma vez, cada linha recebe a posição do seu valor e a ordenação principal vira comparação de números, desempatando pelo índice (estável). Resultado medido: **166 ms para 43 ms** ordenando por cliente, e de 126 para 39 ms por valor ([`ordenarIndices`](src/motor/dados.ts)).

## Números medidos (notebook, Chrome, 100 mil linhas)

| Operação | Tempo |
| --- | --- |
| Gerar os dados, o índice de busca e a primeira consulta | ~140 ms |
| Buscar texto | ~4 ms |
| Filtrar por status | ~7 ms |
| Ordenar por cliente (texto, pt-BR) | ~45 ms |
| Ordenar por valor ou data | ~40 ms |

No worker, esse tempo passa fora da thread da interface: a rolagem e a animação continuam respondendo. Na thread principal, a tela fica parada enquanto calcula, e o medidor de pior FPS registra a queda.

## Estrutura

```
src/
  motor/
    dados.ts        geração, busca, filtro, ordenação e edição (funções puras)
    janela.ts       conta da rolagem virtual
    protocolo.ts    mensagens tipadas tela <-> worker
    worker.ts       dono dos dados
    fonte.ts        FonteDeDados: no worker ou na thread principal
    useTabela.ts    estado da tela, cache de linhas, descarte de respostas velhas
    useFps.ts       medidor de FPS
  components/
    TabelaVirtual.vue   grid virtual com teclado e edição na célula
  App.vue           filtros, métricas e comparação
```

## Como rodar

```bash
npm install
npm run dev        # desenvolvimento
npm test           # testes
npm run typecheck  # tipos
npm run lint       # ESLint
npm run build      # build de produção
```

Node 24 ou mais novo.

## Testes

Vitest, focado no que tem regra:

- **dados**: semente determinística, busca sem acento, combinação de filtros, ordenação pt-BR estável nas duas direções, soma, 100 mil linhas, validação da edição.
- **janela**: quantas linhas montar no topo, no meio e no fim, lista vazia, e que a quantidade montada não depende do tamanho da lista.
- **fonte**: o contrato `FonteDeDados` (gerar, consultar, buscar linhas, edição entrando na busca, edição recusada).

O CI (GitHub Actions) roda lint, testes e build a cada push e publica no GitHub Pages quando passa na `main`.

## O que muda num produto real

- Os dados viriam de uma API, em blocos, e o worker faria a consulta local em cima do que já chegou (ou a consulta iria pro servidor acima de certo volume).
- Edição otimista com envio pro servidor e desfazer em caso de erro.
- Colunas configuráveis (mostrar, esconder, redimensionar) e exportação do recorte filtrado.

## Autor

João Paulo da Silva Ferreira · [joaopaulo.omniahub.com.br](https://joaopaulo.omniahub.com.br) · [LinkedIn](https://www.linkedin.com/in/jo%C3%A3o-paulo-da-silva-ferreira-682aa423/)

Licença MIT.
