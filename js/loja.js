/* =====================================================================
   CONFIGURAÇÃO DA LOJA — contatos, frete e avaliações.
   Os perfumes e preços ficam em js/produtos.js.
   Depois de mexer, salve o arquivo e publique de novo (veja o LEIA-ME).
   ===================================================================== */

/* ---------- 1. DADOS DA LOJA ---------- */
const NOME_LOJA = "Arabian Essence";
const WHATSAPP_NUMERO = "5541992172122"; // só números: 55 + DDD + número com 9 dígitos
const INSTAGRAM_USUARIO = "arabianessence01"; // sem o @

/* De onde veio o cliente: links com ?ref=nome (ex.: ?ref=story-nebras) ficam guardados por 7 dias
   no aparelho dele. O contador mostra a origem de cada visita e de cada pedido, e a mensagem do
   pedido no WhatsApp termina com "Ref: story-nebras". Para tirar essa linha da mensagem, use false. */
const ORIGEM_NA_MENSAGEM = true;

/* ---------- 2. FRETE (ajuste os valores à sua realidade) ----------
   O app estima o frete pela região do CEP, saindo de Foz do Iguaçu. n = região, v = valor em reais, p = prazo. */
const FRETE_GRATIS_ACIMA = 400; // subtotal a partir do qual o frete é grátis (use 999999 para desativar)
const ORIGEM = "Foz do Iguaçu"; // de onde a encomenda sai (só informativo)
const FRETE_LOCAL = { n: "Foz do Iguaçu", v: 12, p: "1 a 2 dias úteis" }; // CEPs 85850-000 a 85869-999

/* Faixas de CEP (de, até). A primeira que combinar vale; o que não combinar usa a tabela por 1º dígito. */
const FRETE_FAIXAS = [
  { de: 85850000, ate: 85869999, ...FRETE_LOCAL },
  { de: 80000000, ate: 87999999, n: "Paraná", v: 20, p: "2 a 5 dias úteis" },
  { de: 88000000, ate: 89999999, n: "Santa Catarina", v: 22, p: "3 a 6 dias úteis" },
  { de: 79000000, ate: 79999999, n: "Mato Grosso do Sul", v: 32, p: "4 a 7 dias úteis" },
];

/* Peso do pedido: cada perfume pesa PESO_MEDIO_G (média de pesos pesquisados, já com a caixa do perfume)
   + EMBALAGEM_G da caixa de envio. Para um perfume específico, adicione  peso: 400  (em gramas) no produto.
   O valor da região (v) vale para um pacote de até 500 g; pacotes mais pesados multiplicam esse valor. */
const PESO_MEDIO_G = 360;
const EMBALAGEM_G = 120;
const FRETE_FAIXAS_PESO = [
  [500, 1], // até 500 g  → 1 perfume
  [1000, 1.3], // até 1 kg   → 2 perfumes
  [2000, 1.8], // até 2 kg   → 3 a 5 perfumes
  [3000, 2.3], // até 3 kg   → 6 a 8 perfumes
];
const FRETE_POR_KG_EXTRA = 0.4; // acima de 3 kg: soma esta fração do valor por kg a mais

const FRETE_REGIOES = {
  // pelo 1º dígito do CEP
  0: { n: "São Paulo", v: 28, p: "3 a 6 dias úteis" },
  1: { n: "São Paulo (interior/litoral)", v: 28, p: "3 a 6 dias úteis" },
  2: { n: "Rio de Janeiro / Espírito Santo", v: 32, p: "4 a 7 dias úteis" },
  3: { n: "Minas Gerais", v: 32, p: "4 a 7 dias úteis" },
  4: { n: "Bahia / Sergipe", v: 42, p: "6 a 10 dias úteis" },
  5: { n: "Nordeste", v: 46, p: "7 a 11 dias úteis" },
  6: { n: "Norte / Nordeste", v: 52, p: "8 a 14 dias úteis" },
  7: { n: "Centro-Oeste", v: 40, p: "5 a 9 dias úteis" },
  8: { n: "Paraná / Santa Catarina", v: 22, p: "2 a 5 dias úteis" },
  9: { n: "Rio Grande do Sul", v: 28, p: "4 a 7 dias úteis" },
};

/* ---------- 3. AVALIAÇÕES ----------
   Cole aqui avaliações REAIS de clientes (peça por WhatsApp/Direct). nota: 1 a 5.
   Exemplo (remova as barras para ativar):
   { nome: "Nome S.", nota: 5, texto: "Texto da avaliação", produto: "Asad" }, */
const avaliacoes = [];
