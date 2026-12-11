/* =====================================================================
   FUNCIONAMENTO DO SITE — não precisa mexer aqui para trocar produtos ou preços.
   Usa o que está em js/loja.js e js/produtos.js (carregados antes deste arquivo).
   Organização:  1 Utilitários · 2 Estado · 3 Avisos e abas · 4 Catálogo
                 5 Gaveta do perfume · 6 Carrinho e armazenamento
                 7 Frete e entrega · 8 Finalizar pedido · 9 Tela do carrinho
                 10 Avaliações · 11 Teclado · 12 Início
   Regra de segurança: todo texto que entra no HTML passa por esc(); todo texto
   digitado ou lido do aparelho passa por limpa() antes de ser guardado ou enviado.
   ===================================================================== */
"use strict";

/* ---------- 1. UTILITÁRIOS ---------- */
const $ = (id) => document.getElementById(id);
const $$ = (seletor, raiz = document) => raiz.querySelectorAll(seletor);
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Escapa texto para uso seguro dentro de HTML (inclusive em atributos). */
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

/** Remove caracteres de controle e < >, tira espaços das pontas e corta em n caracteres. */
const limpa = (s, n) =>
  String(s ?? "")
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .trim()
    .slice(0, n);

/** Minúsculas e sem acentos: "Âmbar" -> "ambar". Usado na busca. */
const normaliza = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const soDigitos = (s) => String(s ?? "").replace(/\D/g, "");

/** Nome sem "/" nem ":" é uma foto da pasta fotos/; qualquer outro valor (link https://...) é usado como está. */
const ehArquivoLocal = (nome) => !/[/:]/.test(nome);
/** "asad" -> "fotos/asad.webp" (foto grande, usada na ficha e ao ampliar). */
const foto = (nome) => (ehArquivoLocal(nome) ? `fotos/${nome}.webp` : nome);
/** "asad" -> "fotos/mini/asad.webp": versão pequena (360 px) para a lista e o carrinho, carrega bem mais rápido. */
const miniatura = (nome) => (ehArquivoLocal(nome) ? `fotos/mini/${nome}.webp` : nome);

/** Busca rápida de produto pelo id (montada uma vez, a lista de produtos não muda com o app aberto). */
const PRODUTO_POR_ID = new Map(produtos.map((p) => [p.id, p]));
const produto = (id) => PRODUTO_POR_ID.get(id);

/** Nome do perfume em formato de endereço: "Club de Nuit Intense Man" -> "club-de-nuit-intense-man".
    Usado nas páginas de cada perfume (perfume/....html) e no link ?perfume=... que abre a ficha. */
const slug = (nome) =>
  normaliza(nome)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const marcaVolume = (p) => [p.marca, p.volume].filter(Boolean).join(" · ");

const linkWhatsApp = (texto) => `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(texto)}`;
const LINK_INSTAGRAM = `https://ig.me/m/${INSTAGRAM_USUARIO}`;

/** Contador de visitas (GoatCounter): registra um evento com nome legível no painel.
    Se o contador não carregou (bloqueador de anúncio, sem internet), não faz nada. */
function registrar(evento) {
  try {
    window.goatcounter?.count?.({ path: evento, title: evento, event: true });
  } catch {
    /* o site segue funcionando mesmo sem o contador */
  }
}

/** De onde o cliente veio: o ?ref=... do link (ou o código do anúncio da Meta) (ex.: ?ref=story-nebras). Fica guardado 7 dias no
    aparelho, para contar o pedido mesmo se a pessoa voltar depois sem o link. Vazio = sem origem. */
const CHAVE_ORIGEM = "ae_origem";
const ORIGEM_DIAS = 7;
const origemVisita = (() => {
  const limpa = (t) => normaliza(String(t || "")).replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  try {
    // ?ref=... (links feitos por nós); senão, os códigos que a Meta põe sozinha nos links:
    // anúncio pago traz utm_campaign (vira "anuncio-fb" / "anuncio-ig"); link da bio traz utm_source=ig.
    const q = new URLSearchParams(location.search);
    const utm = q.get("utm_campaign") ? "anuncio-" + (q.get("utm_source") || "meta") : [q.get("utm_source"), q.get("utm_content")].filter(Boolean).join("-");
    const daUrl = limpa(q.get("ref") || utm);
    if (daUrl) {
      localStorage.setItem(CHAVE_ORIGEM, JSON.stringify({ ref: daUrl, em: Date.now() }));
      return daUrl;
    }
    const salva = JSON.parse(localStorage.getItem(CHAVE_ORIGEM) || "null");
    if (salva && Date.now() - salva.em < ORIGEM_DIAS * 864e5) return limpa(salva.ref);
  } catch {
    /* sem armazenamento no aparelho: segue sem origem */
  }
  return "";
})();

/** Registra a ação também com a origem, ex.: "Origem story-nebras: pedido WhatsApp". */
function registrarComOrigem(acao) {
  registrar(`Origem ${origemVisita || "sem link"}: ${acao}`);
}

/** Linha final da mensagem do WhatsApp com a origem (some se não houver origem ou se desligado). */
const linhaOrigem = () =>
  origemVisita && typeof ORIGEM_NA_MENSAGEM !== "undefined" && ORIGEM_NA_MENSAGEM ? `\n\nRef: ${origemVisita}` : "";

/* ---------- 2. ESTADO (o que o app guarda enquanto está aberto) ---------- */
const QTD_MAX = 20; // limite de unidades por perfume
const TOAST_MS = 2600; // tempo que o aviso fica na tela
const VIACEP_TIMEOUT_MS = 4000; // tempo máximo esperando o ViaCEP
const AVALIACAO_MAX = { nome: 60, texto: 1000 }; // tamanho máximo da avaliação enviada
const CHAVE_CARRINHO = "ae_cart2"; // armazenamento no aparelho: itens do carrinho
const CHAVE_DADOS = "ae_dados"; // armazenamento no aparelho: dados de entrega (só se a pessoa permitir)

/* Dados de entrega: tamanho máximo de cada campo e como pedir o que falta. */
const CAMPOS = { nome: 60, rua: 80, numero: 10, comp: 40, bairro: 50, cidade: 50 };
const OBRIGATORIOS = { nome: "seu nome", rua: "a rua", numero: "o número", bairro: "o bairro", cidade: "a cidade" };
const dadosVazios = () => ({ nome: "", rua: "", numero: "", comp: "", bairro: "", cidade: "" });

const estado = {
  categoria: "Todos", // filtro do catálogo
  atual: null, // perfume aberto na gaveta
  qtd: 1, // quantidade escolhida na gaveta
  pagamento: "Pix",
  carrinho: [], // [{ id, q }]
  frete: null, // { cep: "85851-000", r: região } depois de calcular
  cepTxt: "", // CEP como está no campo
  nota: 5, // estrelas da avaliação
  dados: dadosVazios(),
  lembrar: false, // a pessoa permitiu salvar os dados neste aparelho?
  focoAntesDaGaveta: null, // para devolver o foco do teclado ao fechar
};

/* ---------- 3. AVISOS E ABAS ---------- */
let toastTimer = 0;
function toast(texto) {
  const e = $("toast");
  e.textContent = texto;
  e.classList.add("on");
  clearTimeout(toastTimer); // um aviso novo não some antes do tempo por causa do anterior
  toastTimer = setTimeout(() => e.classList.remove("on"), TOAST_MS);
}

const irTab = (n) => $$("nav button")[n].click();

function ligarAbas() {
  const botoes = $$("nav button");
  botoes.forEach((b) => {
    b.onclick = () => {
      botoes.forEach((x) => x.classList.toggle("on", x === b));
      $$(".tab").forEach((t) => t.classList.toggle("on", t.id === "t" + b.dataset.t));
      document.querySelector("main").scrollTop = 0;
    };
  });
}

/* ---------- 4. CATÁLOGO ---------- */
function renderChips() {
  const categorias = ["Todos", ...new Set(produtos.map((p) => p.categoria))];
  $("chips").innerHTML = categorias
    .map(
      (c) =>
        `<div class="chip ${c === estado.categoria ? "on" : ""}" role="button" tabindex="0" data-c="${esc(c)}">${esc(c)}</div>`,
    )
    .join("");
}

/** As 3 primeiras notas principais, para mostrar no card ("Pimenta · Tabaco · Abacaxi"). */
const tresNotas = (p) =>
  (p.notasPrincipais || "")
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(" · ");

const cardHTML = (p) =>
  `<div class="card" role="button" tabindex="0" aria-label="${esc(p.nome)}, ${brl(p.preco)}" data-id="${p.id}"><img src="${esc(miniatura(p.imagem))}" alt="${esc(p.nome)}" loading="lazy" decoding="async"><div><small>${esc(marcaVolume(p))}</small><b>${esc(p.nome)}</b><em class="cn">${esc(tresNotas(p))}</em><span class="price">${brl(p.preco)}</span></div></div>`;

/** Tudo que a busca considera: nome, marca e notas olfativas (sem acento, minúsculas). */
const textoDeBusca = (p) =>
  normaliza([p.nome, p.marca, p.notasPrincipais, p.notasTopo, p.notasCoracao, p.notasFundo].join(" "));

function renderLista() {
  const busca = normaliza($("q").value.trim());
  const visiveis = produtos.filter(
    (p) =>
      (estado.categoria === "Todos" || p.categoria === estado.categoria) &&
      textoDeBusca(p).includes(busca),
  );
  $("grid").innerHTML = visiveis.length
    ? visiveis.map(cardHTML).join("")
    : `<p class="empty">Nenhum perfume encontrado.</p>`;
}

function ligarCatalogo() {
  $("q").oninput = renderLista;
  $("chips").onclick = (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    estado.categoria = chip.dataset.c;
    renderChips();
    renderLista();
  };
  $("grid").onclick = (e) => {
    const card = e.target.closest(".card");
    if (card) abrirGaveta(Number(card.dataset.id));
  };
}

/* ---------- 5. GAVETA DO PERFUME (detalhes, galeria de fotos, quantidade) ---------- */
const LEGENDAS = ["Apresentação", "Notas olfativas"];

/** Gráfico de intensidade da ficha: uma linha de 5 barrinhas para doçura, rastro e duração (valores 1 a 5). */
const ESCALAS = [
  ["docura", "Doçura", ["Pouco doce", "Levemente doce", "Doce na medida", "Doce", "Muito doce"]],
  ["rastro", "Rastro", ["Suave", "Moderado", "Moderado a forte", "Forte", "Muito forte"]],
  ["duracao", "Duração", ["Até 4 h", "4 a 6 h", "5 a 7 h", "6 a 8 h", "7 h ou mais"]],
];
function graficoIntensidade(v) {
  if (!v) return "";
  const linhas = ESCALAS.filter(([chave]) => Number.isInteger(v[chave]) && v[chave] >= 1 && v[chave] <= 5)
    .map(([chave, rotulo, nomes]) => {
      const n = v[chave];
      const barras = [1, 2, 3, 4, 5].map((k) => `<i class="${k <= n ? "on" : ""}"></i>`).join("");
      return `<div class="iz" role="img" aria-label="${rotulo}: ${n} de 5, ${nomes[n - 1]}"><span>${rotulo}</span><span class="izb" aria-hidden="true">${barras}</span><em>${nomes[n - 1]}</em></div>`;
    })
    .join("");
  return linhas ? secao("Intensidade", `<div class="izg">${linhas}</div>`) : "";
}

const secao = (titulo, conteudo) => `<div class="sec"><h4>${titulo}</h4>${conteudo}</div>`;

/** Monta o HTML da gaveta. fotos = lista de imagens (src) da galeria. */
function gavetaHTML(p, fotos) {
  const slides = fotos
    .map((src, k) => {
      const legenda = LEGENDAS[k] || "";
      return `<div class="sl ${k ? "ct" : ""}" data-z="${k}"><img src="${esc(src)}" alt="${esc(p.nome)} — ${legenda}"><span class="cap">${legenda}</span></div>`;
    })
    .join("");
  const variasFotos = fotos.length > 1;
  const setas = variasFotos
    ? `<button class="ar l" id="gl" aria-label="Foto anterior">‹</button><button class="ar r" id="gr" aria-label="Próxima foto">›</button>`
    : "";
  const pontos = variasFotos
    ? `<div class="dots" id="dots">${fotos.map((_, k) => `<i class="${k ? "" : "on"}"></i>`).join("")}</div>`
    : "";
  const notas = p.notasPrincipais
    ? secao(
        "Notas principais",
        `<div class="nt">${p.notasPrincipais
          .split(",")
          .map((n) => `<span>${esc(n.trim())}</span>`)
          .join("")}</div>`,
      )
    : "";
  const piramide = p.notasTopo
    ? secao(
        "Pirâmide olfativa",
        `<div class="pyr"><div><b>Notas de topo</b>${esc(p.notasTopo)}</div><div><b>Notas de coração</b>${esc(p.notasCoracao)}</div><div><b>Notas de fundo</b>${esc(p.notasFundo)}</div></div>`,
      )
    : "";
  const intensidade = graficoIntensidade(p.intensidade);
  const ocasioes = p.ocasioesUso ? secao("Ocasiões de uso", `<p class="info">${esc(p.ocasioesUso)}</p>`) : "";
  const fixacao = p.fixacaoProjecao
    ? secao(
        "Fixação e projeção",
        `<p class="info">${esc(p.fixacaoProjecao)}</p>`,
      )
    : "";

  return `<div class="grab"></div>
  <div class="galw"><div class="gal" id="gal">${slides}</div>${setas}</div>
  ${pontos}
  <p class="hintz">Toque na foto para ampliar</p>
  <div class="ttl"><div><small>${esc(marcaVolume(p))}</small><h3>${esc(p.nome)}</h3></div><span class="price">${brl(p.preco)}</span></div>
  ${p.descricao ? `<p class="desc">${esc(p.descricao)}</p>` : ""}
  ${notas}
  ${intensidade}
  ${piramide}
  ${ocasioes}
  ${fixacao}
  <button class="btn outline" id="bx">Continuar comprando</button>
  <div class="buybar"><div class="qty"><button id="mn" aria-label="Diminuir quantidade">−</button><b id="qv">1</b><button id="pl" aria-label="Aumentar quantidade">+</button></div><button class="btn gold" id="ba"><span>Adicionar</span><span id="tt"></span></button></div>`;
}

function abrirGaveta(id) {
  const p = produto(id);
  if (!p) return;
  estado.atual = p;
  estado.qtd = 1;
  estado.focoAntesDaGaveta = document.activeElement;
  const fotos = [p.imagem, p.imagemNotas].filter(Boolean).map(foto);
  registrar("Ficha: " + p.nome);
  const sheet = $("sheet");
  sheet.innerHTML = gavetaHTML(p, fotos);
  atualizarTotalGaveta();

  $("mn").onclick = () => mudarQtdGaveta(-1);
  $("pl").onclick = () => mudarQtdGaveta(+1);
  $("ba").onclick = adicionarAoCarrinho;
  $("bx").onclick = fecharGaveta;
  ligarGaleria(fotos);

  $("ov").classList.add("on");
  sheet.classList.add("on");
  sheet.scrollTop = 0;
  sheet.setAttribute("tabindex", "-1");
  sheet.focus({ preventScroll: true });

  // registra a gaveta no histórico: o botão "voltar" do celular fecha a gaveta em vez de sair do site
  if (!history.state?.gaveta) {
    try {
      history.pushState({ gaveta: true }, "");
    } catch {
      /* navegador não deixou: a gaveta continua fechando pelos botões */
    }
  }
}

/** Galeria: pontinhos acompanham a rolagem; setas trocam a foto; toque amplia. */
function ligarGaleria(fotos) {
  const g = $("gal");
  const posicao = () => Math.round(g.scrollLeft / g.clientWidth);
  const irPara = (k) => g.scrollTo({ left: k * g.clientWidth, behavior: "smooth" });
  g.onscroll = () => $$("#dots i").forEach((d, k) => d.classList.toggle("on", k === posicao()));
  if ($("gl")) {
    $("gl").onclick = () => irPara(Math.max(0, posicao() - 1));
    $("gr").onclick = () => irPara(Math.min(fotos.length - 1, posicao() + 1));
  }
  g.onclick = (e) => {
    const slide = e.target.closest(".sl");
    if (slide) ampliarFoto(fotos[Number(slide.dataset.z)]);
  };
}

function mudarQtdGaveta(delta) {
  estado.qtd = Math.min(QTD_MAX, Math.max(1, estado.qtd + delta));
  atualizarTotalGaveta();
}

function atualizarTotalGaveta() {
  $("qv").textContent = estado.qtd;
  $("tt").textContent = brl(estado.atual.preco * estado.qtd);
}

/** Fecha a gaveta. Se ela está no histórico, volta uma página e o "voltar" (popstate) fecha de fato. */
function fecharGaveta() {
  if (history.state?.gaveta) history.back();
  else fecharGavetaAgora();
}

function fecharGavetaAgora() {
  $("ov").classList.remove("on");
  $("sheet").classList.remove("on");
  const anterior = estado.focoAntesDaGaveta;
  if (anterior && document.contains(anterior)) anterior.focus({ preventScroll: true });
}

function ampliarFoto(src) {
  $("lb").querySelector("img").src = src;
  $("lb").classList.add("on");
}

const fecharFoto = () => $("lb").classList.remove("on");

/* ---------- 6. CARRINHO E ARMAZENAMENTO NO APARELHO ---------- */
const quantidadeTotal = () => estado.carrinho.reduce((t, i) => t + i.q, 0);
const subtotal = () => estado.carrinho.reduce((t, i) => t + produto(i.id).preco * i.q, 0);
const pesoPedido = () =>
  estado.carrinho.reduce((t, i) => t + (produto(i.id).peso || PESO_MEDIO_G) * i.q, 0) + EMBALAGEM_G;
const pesoTxt = () => (pesoPedido() / 1000).toFixed(2).replace(".", ",") + " kg";

function adicionarAoCarrinho() {
  const { atual, qtd } = estado;
  const item = estado.carrinho.find((x) => x.id === atual.id);
  if (item) item.q = Math.min(QTD_MAX, item.q + qtd);
  else estado.carrinho.push({ id: atual.id, q: qtd });
  registrar("Carrinho: " + atual.nome);
  renderCarrinho();
  fecharGaveta();
  toast("Adicionado ao carrinho ✅");
}

function mudarQtdCarrinho(id, delta) {
  const item = estado.carrinho.find((x) => x.id === id);
  if (!item) return;
  item.q = Math.min(QTD_MAX, item.q + delta);
  if (item.q < 1) estado.carrinho = estado.carrinho.filter((x) => x !== item);
  renderCarrinho();
}

/* localStorage pode estar bloqueado (aba anônima, configuração do navegador): nada aqui pode quebrar o app. */
const lerDoAparelho = (chave) => {
  try {
    return JSON.parse(localStorage.getItem(chave) || "null");
  } catch {
    return null;
  }
};
const gravarNoAparelho = (chave, valor) => {
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    /* sem armazenamento: o app segue funcionando, só não lembra */
  }
};

const salvarCarrinho = () => gravarNoAparelho(CHAVE_CARRINHO, { carrinho: estado.carrinho });
const salvarDados = () =>
  gravarNoAparelho(CHAVE_DADOS, estado.lembrar ? { ...estado.dados, cep: estado.cepTxt } : null);

function apagarDados() {
  Object.assign(estado, { dados: dadosVazios(), cepTxt: "", frete: null, lembrar: false });
  gravarNoAparelho(CHAVE_DADOS, null);
  renderCarrinho();
  toast("Seus dados foram apagados deste aparelho");
}

/** Ao abrir o app: recupera o carrinho e (se a pessoa permitiu) os dados de entrega.
    Tudo é validado: dado corrompido ou adulterado é descartado, nunca quebra o app. */
function carregarDoAparelho() {
  const salvo = lerDoAparelho(CHAVE_CARRINHO);
  if (salvo && Array.isArray(salvo.carrinho)) {
    const somados = new Map();
    salvo.carrinho.forEach((i) => {
      const id = Number(i && i.id);
      const q = Math.floor(Number(i && i.q));
      if (produto(id) && q >= 1) somados.set(id, Math.min(QTD_MAX, (somados.get(id) || 0) + q));
    });
    estado.carrinho = [...somados].map(([id, q]) => ({ id, q }));
  }

  const dadosSalvos = lerDoAparelho(CHAVE_DADOS);
  if (dadosSalvos && typeof dadosSalvos === "object") {
    estado.lembrar = true;
    for (const k in CAMPOS) estado.dados[k] = limpa(dadosSalvos[k], CAMPOS[k]);
    estado.cepTxt = limpa(dadosSalvos.cep, 9).replace(/[^\d-]/g, "");
    const cep = soDigitos(estado.cepTxt);
    if (cep.length === 8) estado.frete = freteDoCep(cep);
  }
}

/* ---------- 7. FRETE E ENTREGA ---------- */

/** Quanto o peso multiplica o valor base da região (faixas em FRETE_FAIXAS_PESO). */
function multiplicadorPeso(gramas) {
  const faixa = FRETE_FAIXAS_PESO.find(([ate]) => gramas <= ate);
  if (faixa) return faixa[1];
  const [ultimoLimite, ultimoMult] = FRETE_FAIXAS_PESO[FRETE_FAIXAS_PESO.length - 1];
  return ultimoMult + Math.ceil((gramas - ultimoLimite) / 1000) * FRETE_POR_KG_EXTRA;
}

function valorFrete() {
  if (!estado.frete || subtotal() >= FRETE_GRATIS_ACIMA) return 0;
  return Math.round(estado.frete.r.v * multiplicadorPeso(pesoPedido()) * 100) / 100;
}

/** cep = 8 dígitos. Procura a faixa de CEP; se nenhuma combinar, usa a região pelo 1º dígito. */
function freteDoCep(cep) {
  const n = Number(cep);
  return {
    cep: `${cep.slice(0, 5)}-${cep.slice(5)}`,
    r: FRETE_FAIXAS.find((f) => n >= f.de && n <= f.ate) || FRETE_REGIOES[cep[0]],
  };
}

/** O CEP do campo ainda é o mesmo usado no cálculo do frete? */
const freteEmDia = () => !!estado.frete && soDigitos(estado.frete.cep) === soDigitos(estado.cepTxt);

function calcularFrete() {
  const cep = soDigitos(estado.cepTxt);
  if (cep.length !== 8) {
    toast("Digite um CEP válido (8 números)");
    return;
  }
  const cepAnterior = estado.frete && soDigitos(estado.frete.cep);
  estado.frete = freteDoCep(cep);
  estado.cepTxt = estado.frete.cep;
  salvarDados();
  renderCarrinho();
  // CEP diferente do anterior: o endereço antigo não vale mais, então o ViaCEP pode substituí-lo
  preencherEndereco(cep, Boolean(cepAnterior) && cepAnterior !== cep);
}

/** Preenche rua/bairro/cidade pelo CEP (ViaCEP). Só envia o CEP; se falhar, a pessoa digita.
    substituir = true quando o CEP mudou: troca o endereço antigo pelo do CEP novo. */
async function preencherEndereco(cep, substituir = false) {
  try {
    const controle = new AbortController();
    const timer = setTimeout(() => controle.abort(), VIACEP_TIMEOUT_MS);
    const resposta = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: controle.signal,
      referrerPolicy: "no-referrer",
    });
    clearTimeout(timer);
    const j = await resposta.json();
    if (!j || j.erro) return;
    const preencher = (campo, valor) => {
      if (!valor || (estado.dados[campo] && !substituir)) return; // não apaga o que a pessoa digitou para este CEP
      estado.dados[campo] = limpa(valor, CAMPOS[campo]);
      const input = $("d_" + campo);
      if (input) input.value = estado.dados[campo];
    };
    preencher("rua", j.logradouro);
    preencher("bairro", j.bairro);
    preencher("cidade", j.localidade ? j.localidade + (j.uf ? "/" + j.uf : "") : "");
    salvarDados();
  } catch {
    /* sem internet ou ViaCEP fora do ar: a pessoa preenche à mão */
  }
}

/** Primeiro campo obrigatório que ainda falta (ou undefined se está tudo certo). */
const campoFaltando = () =>
  Object.keys(OBRIGATORIOS).find((k) => estado.dados[k].length < (k === "numero" ? 1 : 2));

/* ---------- 8. FINALIZAR PEDIDO (WhatsApp ou Direct do Instagram) ---------- */

/** Texto do pedido enviado à loja (texto puro, vai codificado no link). */
function resumoPedido() {
  const { frete, dados } = estado;
  const sub = subtotal();
  const fr = valorFrete();
  const itens = estado.carrinho
    .map((i) => {
      const p = produto(i.id);
      return `🧴 ${i.q}x ${p.nome}${p.marca ? ` (${p.marca})` : ""} ${p.volume} — ${brl(p.preco * i.q)}`;
    })
    .join("\n");
  const complemento = dados.comp ? ` (${dados.comp})` : "";
  return [
    "Olá! Quero fazer um pedido 🛍️",
    "",
    itens,
    "",
    `💰 Subtotal: ${brl(sub)}`,
    `📦 Frete (${frete.r.n}, CEP ${frete.cep}): ${fr ? brl(fr) : "Grátis"} · prazo ${frete.r.p}`,
    `⚖️ Peso estimado: ${pesoTxt()}`,
    `✅ Total: ${brl(sub + fr)}`,
    `💳 Pagamento: ${estado.pagamento}`,
    "",
    `👤 Nome: ${dados.nome}`,
    `📍 Entrega: ${dados.rua}, ${dados.numero}${complemento} - ${dados.bairro} - ${dados.cidade}`,
    "",
    `Pedido feito pelo app ${NOME_LOJA}.`,
  ].join("\n") + linhaOrigem();
}

/** Copia texto para a área de transferência. Devolve true se deu certo. */
async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = texto;
      area.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/* Abre um link na mesma aba. Não usamos window.open: o navegador interno do Instagram (onde a
   pessoa chega pelo link da bio) e vários celulares bloqueiam janelas novas, e o botão não fazia nada. */
const abrirLink = (url) => location.assign(url);

/** Conta o pedido por perfume ("Pedido: Nebras") e por origem ("Origem story-nebras: pedido WhatsApp"). */
function registrarPedido(canal) {
  estado.carrinho.forEach((i) => registrar("Pedido: " + produto(i.id).nome));
  registrarComOrigem("pedido " + canal);
}

/** WhatsApp: abre a conversa com o pedido pronto. Também copia o texto, por garantia. */
function finalizarNoWhatsApp() {
  const texto = resumoPedido();
  copiar(texto);
  registrar("Pedido pelo WhatsApp");
  registrarPedido("WhatsApp");
  abrirLink(linkWhatsApp(texto));
}

/** Direct: o Instagram não aceita texto pronto no link, então copia o pedido, avisa e abre o Direct. */
async function finalizarNoDirect() {
  registrar("Pedido pelo Direct");
  registrarPedido("Direct");
  const ok = await copiar(resumoPedido());
  toast(ok ? "Pedido copiado! Cole no Direct ✅" : "Copie o pedido e envie no Direct");
  setTimeout(() => abrirLink(LINK_INSTAGRAM), 900);
}

/** Confere frete e dados de entrega. Mostra o que falta e devolve false se não pode finalizar. */
function podeFinalizar() {
  if (!estado.frete) {
    toast("Calcule o frete antes de finalizar");
    return false;
  }
  if (!freteEmDia()) {
    toast("O CEP mudou: toque em Calcular de novo");
    $("cep")?.focus();
    return false;
  }
  const falta = campoFaltando();
  if (falta) {
    toast("Preencha " + OBRIGATORIOS[falta]);
    const campo = $("d_" + falta);
    if (campo) {
      campo.focus();
      campo.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    return false;
  }
  return true;
}

/* ---------- 9. TELA DO CARRINHO ---------- */
const PAGAMENTOS = [
  ["Pix", "💠 Pix"],
  ["Cartão de Crédito via Link", "💳 Cartão (link)"],
  ["A combinar", "🤝 A combinar"],
];

const itensHTML = () =>
  estado.carrinho
    .map((i) => {
      const p = produto(i.id);
      const nome = esc(p.nome);
      return `<div class="item"><img src="${esc(miniatura(p.imagem))}" alt=""><div class="nm"><b>${nome}</b><small>${brl(p.preco)} · ${esc(p.volume)}</small></div><div class="qty"><button data-a="q" data-id="${p.id}" data-d="-1" aria-label="Diminuir ${nome}">−</button><b>${i.q}</b><button data-a="q" data-id="${p.id}" data-d="1" aria-label="Aumentar ${nome}">+</button></div></div>`;
    })
    .join("");

/** Aviso de frete grátis ("faltam R$ X" ou "você ganhou"); some se o frete grátis estiver desativado. */
function avisoFreteGratis(falta) {
  if (FRETE_GRATIS_ACIMA >= 999999) return "";
  return falta > 0
    ? `<p class="hint">🎁 Faltam ${brl(falta)} para frete grátis</p>`
    : `<p class="hint">🎉 Você ganhou frete grátis!</p>`;
}

function freteBoxHTML(falta) {
  const { frete } = estado;
  const origem = frete && frete.r.n !== ORIGEM ? ` (envio a partir de ${esc(ORIGEM)})` : "";
  const prazo = frete
    ? `<p class="hint">📦 ${esc(frete.r.n)}: prazo de ${esc(frete.r.p)}${origem} · peso estimado ${pesoTxt()}</p>`
    : "";
  return (
    `<div class="box"><h4>Calcular frete</h4><div class="cep"><input class="search" id="cep" inputmode="numeric" maxlength="9" placeholder="Seu CEP" value="${esc(estado.cepTxt)}" aria-label="CEP" enterkeyhint="go"><button class="btn gold" data-a="cep">Calcular</button></div>` +
    prazo +
    avisoFreteGratis(falta) +
    `</div>`
  );
}

function entregaBoxHTML() {
  const { dados, lembrar } = estado;
  const campo = (id, extra, placeholder, rotulo, classe = "search f") =>
    `<input class="${classe}" id="d_${id}" ${extra} maxlength="${CAMPOS[id]}" placeholder="${placeholder}" aria-label="${rotulo}" value="${esc(dados[id])}">`;
  return `<div class="box"><h4>Dados de entrega</h4>
  ${campo("nome", 'autocomplete="name"', "Nome completo", "Nome completo")}
  <div class="two">${campo("rua", 'autocomplete="address-line1"', "Rua / Avenida", "Rua", "search")}${campo("numero", "", "Nº", "Número", "search")}</div>
  ${campo("comp", 'autocomplete="address-line2"', "Complemento (opcional)", "Complemento")}
  ${campo("bairro", "", "Bairro", "Bairro")}
  ${campo("cidade", "", "Cidade/UF", "Cidade e estado")}
  <label class="chk"><input type="checkbox" id="d_lembrar" ${lembrar ? "checked" : ""}> Salvar meus dados neste aparelho para os próximos pedidos</label>
  <p class="priv">🔒 Não temos conta nem servidor: seus dados ficam só neste aparelho e só chegam à loja quando você envia o pedido. Ao informar o CEP, ele é consultado no ViaCEP para preencher o endereço. ${lembrar ? `<button class="lnk" data-a="apagar">Apagar meus dados salvos</button>` : ""}</p></div>`;
}

const pagamentoBoxHTML = () =>
  `<div class="box"><h4>Pagamento</h4><div class="pays">${PAGAMENTOS.map(
    ([valor, rotulo]) =>
      `<div class="pay ${valor === estado.pagamento ? "on" : ""}" role="button" tabindex="0" data-a="pay" data-p="${esc(valor)}">${rotulo}</div>`,
  ).join("")}</div></div>`;

const totaisHTML = (sub, fr) =>
  `<div class="box"><div class="ln"><span>Subtotal</span><span>${brl(sub)}</span></div><div class="ln"><span>Frete</span><span>${estado.frete ? (fr ? brl(fr) : "Grátis") : "—"}</span></div><div class="ln t"><span>Total</span><span>${brl(sub + fr)}</span></div></div>`;

function atualizarContador() {
  const n = quantidadeTotal();
  $("bd").textContent = n;
  $("bd").style.display = n ? "block" : "none";
}

function renderCarrinho() {
  atualizarContador();
  salvarCarrinho();

  const tela = $("t3");
  if (!estado.carrinho.length) {
    tela.innerHTML = `<h2>Seu carrinho</h2><p class="sub">Seu carrinho está vazio.</p><button class="btn gold" data-a="go">Ver catálogo</button>`;
    return;
  }
  const sub = subtotal();
  tela.innerHTML =
    `<h2>Seu carrinho</h2><p class="sub">Revise o pedido, calcule o frete e finalize.</p>` +
    itensHTML() +
    freteBoxHTML(FRETE_GRATIS_ACIMA - sub) +
    entregaBoxHTML() +
    pagamentoBoxHTML() +
    totaisHTML(sub, valorFrete()) +
    `<button class="btn wa" data-a="wa">💬 Finalizar no WhatsApp</button><button class="btn ig" data-a="ig">📸 Finalizar no Direct</button>`;
}

/* Ações dos botões do carrinho (cada botão tem data-a="nome da ação"). */
const ACOES_CARRINHO = {
  q: (b) => mudarQtdCarrinho(Number(b.dataset.id), Number(b.dataset.d)),
  cep: calcularFrete,
  pay: (b) => {
    estado.pagamento = b.dataset.p;
    renderCarrinho();
  },
  go: () => irTab(0),
  apagar: apagarDados,
  wa: () => podeFinalizar() && finalizarNoWhatsApp(),
  ig: () => podeFinalizar() && finalizarNoDirect(),
};

function ligarCarrinho() {
  const tela = $("t3");

  // um só "ouvinte" para todos os botões da tela
  tela.onclick = (e) => {
    const b = e.target.closest("[data-a]");
    if (b && ACOES_CARRINHO[b.dataset.a]) ACOES_CARRINHO[b.dataset.a](b);
  };

  // digitação: guarda cada campo (e só grava no aparelho se a pessoa permitiu)
  tela.oninput = (e) => {
    const id = e.target.id;
    if (id === "cep") {
      estado.cepTxt = limpa(e.target.value, 9);
      salvarDados();
    } else if (id.startsWith("d_") && id.slice(2) in CAMPOS) {
      const k = id.slice(2);
      estado.dados[k] = limpa(e.target.value, CAMPOS[k]);
      salvarDados();
    }
  };

  // Enter no campo de CEP calcula o frete
  tela.onkeydown = (e) => {
    if (e.key === "Enter" && e.target.id === "cep") {
      e.preventDefault();
      calcularFrete();
    }
  };

  // caixa "Salvar meus dados neste aparelho"
  tela.onchange = (e) => {
    if (e.target.id !== "d_lembrar") return;
    estado.lembrar = e.target.checked;
    salvarDados();
    renderCarrinho();
    toast(estado.lembrar ? "Seus dados serão salvos neste aparelho" : "Dados salvos foram apagados do aparelho");
  };
}

/* ---------- 10. AVALIAÇÕES ---------- */
const estrelas = (k) => "★".repeat(k) + "☆".repeat(5 - k);

function avaliacoesPublicadasHTML() {
  if (!avaliacoes.length) {
    return `<p class="info">Ainda não há avaliações publicadas. Seja o primeiro a avaliar!</p>`;
  }
  const media = avaliacoes.reduce((t, a) => t + a.nota, 0) / avaliacoes.length;
  const lista = avaliacoes
    .map(
      (a) =>
        `<div class="rv"><b>${esc(a.nome)}</b> <span class="nota">${estrelas(a.nota)}</span>${a.produto ? ` <small>· ${esc(a.produto)}</small>` : ""}<p>${esc(a.texto)}</p></div>`,
    )
    .join("");
  return `<p class="price media">★ ${media.toFixed(1).replace(".", ",")} <small>(${avaliacoes.length})</small></p>${lista}`;
}

function formularioAvaliacaoHTML() {
  const botoes = [1, 2, 3, 4, 5]
    .map(
      (k) =>
        `<button data-n="${k}" class="${k <= estado.nota ? "on" : ""}" aria-label="${k} estrela${k > 1 ? "s" : ""}">★</button>`,
    )
    .join("");
  return `<div class="box"><h4>Deixe sua avaliação</h4><input class="search" id="rn" maxlength="${AVALIACAO_MAX.nome}" placeholder="Seu nome" aria-label="Seu nome"><div class="stars" id="rs">${botoes}</div><textarea class="search" id="rt" rows="3" maxlength="${AVALIACAO_MAX.texto}" placeholder="Conte como foi sua experiência…" aria-label="Sua avaliação"></textarea><button class="btn gold" id="re">Enviar avaliação</button><p class="sub">Ela é enviada à loja pelo WhatsApp e publicada após aprovação.</p></div>`;
}

function renderAvaliacoes() {
  $("rev").innerHTML =
    `<div class="sec"><h4>Avaliações de clientes</h4>` +
    avaliacoesPublicadasHTML() +
    formularioAvaliacaoHTML() +
    `</div>`;
}

function enviarAvaliacao() {
  const nome = limpa($("rn").value, AVALIACAO_MAX.nome);
  const texto = String($("rt").value).trim().slice(0, AVALIACAO_MAX.texto);
  if (!nome || !texto) {
    toast("Preencha seu nome e o comentário");
    return;
  }
  abrirLink(linkWhatsApp(`⭐ Avaliação ${estado.nota}/5 — ${NOME_LOJA}\nNome: ${nome}\n${texto}`));
}

function ligarAvaliacoes() {
  $("rev").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.n) {
      estado.nota = Number(b.dataset.n);
      $$("#rs button").forEach((x) => x.classList.toggle("on", Number(x.dataset.n) <= estado.nota));
    } else if (b.id === "re") {
      enviarAvaliacao();
    }
  };
}

/* ---------- 11. TECLADO (acessibilidade) ----------
   Esc fecha foto/gaveta · Enter e Espaço acionam botões · setas trocam a foto na gaveta. */
function ligarTeclado() {
  document.addEventListener("keydown", (e) => {
    const gavetaAberta = $("sheet").classList.contains("on");
    const alvo = e.target instanceof Element ? e.target : null;
    if (e.key === "Escape") {
      if ($("lb").classList.contains("on")) fecharFoto();
      else if (gavetaAberta) fecharGaveta();
    } else if ((e.key === "Enter" || e.key === " ") && alvo?.matches('[role="button"]')) {
      e.preventDefault();
      alvo.click();
    } else if (
      gavetaAberta &&
      (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
      !alvo?.matches("input,textarea")
    ) {
      $(e.key === "ArrowLeft" ? "gl" : "gr")?.click();
    }
  });
}

/* ---------- 12. INÍCIO ----------
   Roda uma vez, no fim deste arquivo (loja.js e produtos.js já foram carregados antes). */
function iniciar() {
  // textos e links da loja
  $("loja").textContent = NOME_LOJA;
  $("aw").href = linkWhatsApp("Olá! Vim pelo app e gostaria de ajuda." + linhaOrigem());
  $("ai").href = LINK_INSTAGRAM;
  $("aw").addEventListener("click", () => {
    registrar("Atendimento: WhatsApp");
    registrarComOrigem("conversa WhatsApp");
  });
  $("ai").addEventListener("click", () => {
    registrar("Atendimento: Direct");
    registrarComOrigem("conversa Direct");
  });
  if (origemVisita) registrarComOrigem("visita");
  // faixa de confiança: o valor do frete grátis vem da configuração
  if (FRETE_GRATIS_ACIMA < 999999) $("trustFrete").textContent = `✓ Frete grátis acima de ${brl(FRETE_GRATIS_ACIMA).replace(",00", "")}`;
  else $("trustFrete").remove();

  // comportamentos fixos
  ligarAbas();
  ligarCatalogo();
  $("ov").onclick = fecharGaveta;
  $("lb").onclick = fecharFoto;
  ligarCarrinho();
  ligarAvaliacoes();
  ligarTeclado();
  window.addEventListener("popstate", () => {
    fecharFoto();
    if ($("sheet").classList.contains("on")) fecharGavetaAgora();
  });

  // primeira montagem das telas
  carregarDoAparelho();
  renderCarrinho();
  renderAvaliacoes();
  renderChips();
  renderLista();

  // link direto para um perfume (ex.: ?perfume=asad, usado pelas páginas de cada perfume): abre a ficha
  const pedido = new URLSearchParams(location.search).get("perfume");
  const escolhido = pedido && produtos.find((p) => slug(p.nome) === pedido);
  if (escolhido) abrirGaveta(escolhido.id);
}

iniciar();
