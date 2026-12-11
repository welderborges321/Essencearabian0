# Arabian Essence: como o site está organizado

Site do catálogo, publicado em https://welderborges321.github.io/Essencearabian0/
Toda mudança que entra na branch `main` é **verificada automaticamente** e, se estiver tudo certo,
vai para o ar sozinha em 2 a 4 minutos. Se algo estiver errado, nada é publicado e o site continua
na última versão boa (veja "Verificação automática" abaixo).

## Onde fica cada coisa

| Quero mudar…                                     | Arquivo                       |
| ------------------------------------------------ | ----------------------------- |
| **Preço, nome, notas ou descrição de um perfume** | `js/produtos.js`              |
| Adicionar ou tirar um perfume                     | `js/produtos.js` + `fotos/`   |
| WhatsApp, Instagram, frete, avaliações            | `js/loja.js`                  |
| Textos fixos (título, "Como comprar", rodapé)     | `index.html`                  |
| Cores, fontes, tamanhos, espaçamentos             | `css/estilo.css`              |
| Funcionamento (carrinho, busca, pedido)           | `js/app.js` (não precisa mexer) |
| Verificação e publicação automáticas              | `ferramentas/` e `.github/workflows/publicar.yml` |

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

## Verificação automática (antes de publicar)

A cada mudança, o GitHub roda três etapas (aba **Actions** do repositório):

1. **Conferir produtos**: ids repetidos, preço com vírgula, categoria errada, foto que não existe,
   vírgula ou aspa faltando. A mensagem diz qual produto e o que corrigir.
   Quando falta uma vírgula, o erro aponta a linha **de baixo** da que está errada.
2. **Montar o site**: põe o número da versão nos arquivos (o navegador do cliente não fica com
   cópia velha), cria uma página para cada perfume (`perfume/asad.html` etc.) com os dados que o
   Google lê (nome, marca, preço, foto), e o mapa do site (`sitemap.xml`).
3. **Testar num navegador de verdade**, no celular e no computador: lista, filtros, busca, todas as
   fichas e fotos, carrinho, frete, pedido pelo WhatsApp e as páginas de cada perfume.

Se tudo passar, aparece ✓ verde e o site é publicado. Se falhar, aparece ✗ vermelho, o site no ar
**não muda**, e você recebe um e-mail do GitHub. Clique no ✗ para ver a mensagem.

As páginas de cada perfume são geradas sozinhas a partir de `js/produtos.js`: não existe arquivo
para editar. O botão "Comprar no catálogo" delas abre o catálogo já com a ficha do perfume
(endereço `?perfume=asad`), o que também serve para mandar o link de um perfume pelo WhatsApp.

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

## Saber de onde vêm as visitas e os pedidos

Use links com `?ref=` no Instagram (um nome curto por post, sem acento):

- Bio: `https://welderborges321.github.io/Essencearabian0/?ref=bio`
- Story de um perfume (abre direto a ficha): `https://welderborges321.github.io/Essencearabian0/?perfume=nebras&ref=story-nebras`

O site guarda a origem por 7 dias no celular do cliente. No painel do contador
(https://arabianessence0.goatcounter.com) aparecem eventos como `Origem story-nebras: visita`,
`Origem story-nebras: pedido WhatsApp` e `Pedido: Nebras`. Anúncios da Meta viram `anuncio-fb` /
`anuncio-ig` sozinhos. A mensagem do pedido no WhatsApp termina com `Ref: story-nebras`
(para tirar, `ORIGEM_NA_MENSAGEM = false` em `js/loja.js`).
