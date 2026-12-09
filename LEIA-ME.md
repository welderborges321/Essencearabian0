# Arabian Essence: como o site está organizado

Site do catálogo, publicado em https://welderborges321.github.io/Essencearabian0/
Toda mudança que entra na branch `main` deste repositório vai para o ar sozinha em 1 ou 2 minutos.

## Onde fica cada coisa

| Quero mudar…                                     | Arquivo                       |
| ------------------------------------------------ | ----------------------------- |
| **Preço, nome, notas ou descrição de um perfume** | `js/produtos.js`              |
| Adicionar ou tirar um perfume                     | `js/produtos.js` + `fotos/`   |
| WhatsApp, Instagram, frete, avaliações            | `js/loja.js`                  |
| Textos fixos (título, "Como comprar", rodapé)     | `index.html`                  |
| Cores, fontes, tamanhos, espaçamentos             | `css/estilo.css`              |
| Funcionamento (carrinho, busca, pedido)           | `js/app.js` (não precisa mexer) |

Pastas:

- `fotos/`: foto grande de cada perfume (`.webp`), usada na ficha.
- `fotos/mini/`: a mesma foto pequena e quadrada (360 px), usada na lista e no carrinho.
- `img/`: logo, ícones do navegador e do celular, e `capa.jpg` (prévia quando o link é compartilhado).
- `fonts/`: as fontes Cinzel (títulos) e Manrope (textos).

## Trocar um preço

1. Abra `js/produtos.js` e procure o nome do perfume (Ctrl+F).
2. Mude a linha `preco:`. Use **ponto**, não vírgula: `preco: 279.9,` = R$ 279,90.
3. Salve (no GitHub: botão "Commit changes").

## Adicionar um perfume

1. Prepare duas fotos em `.webp` com o mesmo nome, por exemplo `khamrah.webp`:
   - uma grande (até uns 1000 px) em `fotos/`
   - uma quadrada de 360 px em `fotos/mini/`
   - a foto das notas olfativas (opcional) em `fotos/`, ex.: `khamrahNotas.webp`
2. Em `js/produtos.js`, copie o bloco `{ ... },` de um perfume parecido e cole antes do `];` do final.
3. Troque o `id` por um número que ainda não existe e preencha os campos.
   Em `imagem` vai só o nome da foto, sem `.webp`: `imagem: "khamrah"`.

Os campos estão explicados no começo de `js/produtos.js`. Campo vazio `""` não aparece no site.

## Cuidados

- Textos ficam entre aspas `"..."`. Se o texto tiver aspas dentro, use aspas simples nele.
- Cada bloco de perfume termina com `},` (vírgula depois da chave).
- Se o site ficar em branco depois de uma mudança, quase sempre é uma vírgula ou aspa faltando.
  Volte a versão anterior no GitHub (histórico do arquivo) ou peça ajuda.
- O frete é uma **estimativa** por região do CEP (tabela em `js/loja.js`). Confira sempre o valor antes de cobrar.
- O pedido chega como texto no WhatsApp ou Direct e o cliente pode editar esse texto. Confira os preços.

## Contador de visitas

O GoatCounter (script no fim do `index.html`) conta visitas e alguns cliques: ficha aberta,
item no carrinho, pedido pelo WhatsApp/Direct e botões de atendimento. Os números ficam em
https://arabianessence0.goatcounter.com e só você vê (deixe "Allow public stats" desligado).
Os eventos são enviados pela função `registrar()` em `js/app.js`.

## Como as peças se ligam

`index.html` carrega, nesta ordem: `css/estilo.css`, `js/loja.js`, `js/produtos.js` e por último `js/app.js`,
que monta a lista, a ficha e o carrinho a partir dos dados. Não existe servidor nem banco de dados:
o carrinho e os dados de entrega ficam só no celular do cliente.
