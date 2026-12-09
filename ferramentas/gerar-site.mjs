// Monta a versão publicada do site na pasta indicada (padrão: _site).
//   - copia os arquivos do site (sem ferramentas, LEIA-ME etc.)
//   - troca "?v=dev" pela versão (para o navegador não usar arquivos velhos)
//   - cria uma página por perfume em perfume/<nome>.html, com dados que o Google lê
//   - cria sitemap.xml e robots.txt
// Uso: node ferramentas/gerar-site.mjs [_site] [versão]
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { lerDados, slug, foto, RAIZ } from "./dados.mjs";

const DESTINO = (process.argv[2] || "_site").replace(/\/$/, "");
const VERSAO =
  process.argv[3] ||
  (() => {
    try {
      return execSync("git rev-parse --short HEAD", { cwd: RAIZ }).toString().trim();
    } catch {
      return String(Date.now());
    }
  })();

// 1. Copia o site
const PUBLICADOS = ["index.html", "favicon.ico", "manifest.webmanifest", "css", "js", "fotos", "img", "fonts"];
rmSync(DESTINO, { recursive: true, force: true });
mkdirSync(DESTINO, { recursive: true });
for (const item of PUBLICADOS) cpSync(RAIZ + item, `${DESTINO}/${item}`, { recursive: true });

const { produtos, loja } = lerDados();
const indexOriginal = readFileSync(RAIZ + "index.html", "utf8");
const SITE = indexOriginal.match(/<link rel="canonical" href="([^"]+)"/)[1]; // endereço público, termina com /
const comVersao = (html) => html.replace(/(\.(?:css|js))\?v=dev/g, `$1?v=${VERSAO}`);

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
const absoluto = (caminho) => (/^https?:/.test(caminho) ? caminho : SITE + caminho);
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

// 2. Página de cada perfume
const DIR_PERFUME = "perfume";
mkdirSync(`${DESTINO}/${DIR_PERFUME}`, { recursive: true });
const urlPerfume = (p) => `${SITE}${DIR_PERFUME}/${slug(p.nome)}.html`;

function paginaPerfume(p) {
  const s = slug(p.nome);
  const titulo = `${p.nome} ${p.marca} ${p.volume} | ${loja.NOME_LOJA}`;
  const resumo = p.descricao || `${p.nome} (${p.marca}), ${p.volume}. Notas: ${p.notasPrincipais}.`;
  const fotos = [p.imagem, p.imagemNotas].filter(Boolean).map(foto);
  const dados = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.nome,
    brand: { "@type": "Brand", name: p.marca },
    sku: String(p.id),
    category: `Perfume ${p.categoria.toLowerCase()}`,
    description: resumo,
    image: fotos.map(absoluto),
    url: urlPerfume(p),
    offers: {
      "@type": "Offer",
      price: p.preco.toFixed(2),
      priceCurrency: "BRL",
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      url: urlPerfume(p),
      seller: { "@type": "Organization", name: loja.NOME_LOJA },
    },
  };
  const secao = (t, c) => (c ? `<div class="sec"><h4>${t}</h4>${c}</div>` : "");
  const notas = p.notasPrincipais
    ? `<div class="nt">${p.notasPrincipais.split(",").map((n) => `<span>${esc(n.trim())}</span>`).join("")}</div>`
    : "";
  const piramide = p.notasTopo
    ? `<div class="pyr"><div><b>Notas de topo</b>${esc(p.notasTopo)}</div><div><b>Notas de coração</b>${esc(p.notasCoracao)}</div><div><b>Notas de fundo</b>${esc(p.notasFundo)}</div></div>`
    : "";
  const info = (t) => (t ? `<p class="info">${esc(t)}</p>` : "");
  return `<!DOCTYPE html>
<!-- Página gerada automaticamente por ferramentas/gerar-site.mjs a partir de js/produtos.js. Não edite aqui. -->
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <title>${esc(titulo)}</title>
    <meta name="description" content="${esc(resumo)}" />
    <link rel="canonical" href="${esc(urlPerfume(p))}" />
    <meta property="og:type" content="product" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:site_name" content="${esc(loja.NOME_LOJA)}" />
    <meta property="og:title" content="${esc(`${p.nome} · ${brl(p.preco)}`)}" />
    <meta property="og:description" content="${esc(resumo)}" />
    <meta property="og:url" content="${esc(urlPerfume(p))}" />
    <meta property="og:image" content="${esc(absoluto(fotos[0]))}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="../favicon.ico" sizes="any" />
    <link rel="apple-touch-icon" href="../img/apple-touch-icon.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#110d0a" />
    <meta name="referrer" content="no-referrer" />
    <meta http-equiv="Content-Security-Policy" content="object-src 'none'; base-uri 'none'; form-action 'none'" />
    <link rel="stylesheet" href="../css/estilo.css?v=dev" />
    ${jsonLd(dados)}
  </head>
  <body>
    <div id="app">
      <header>
        <a class="logo" href="../"><img src="../img/logo.webp" alt="" width="40" height="40" /><div>${esc(loja.NOME_LOJA)}<small>Perfumaria árabe original</small></div></a>
      </header>
      <main>
        <article class="pagina-perfume">
          <div class="gal"><div class="sl"><img src="../${esc(fotos[0])}" alt="${esc(p.nome)}" /></div></div>
          <div class="ttl"><div><small>${esc([p.marca, p.volume].filter(Boolean).join(" · "))}</small><h1 class="nome">${esc(p.nome)}</h1></div><span class="price">${brl(p.preco)}</span></div>
          ${p.descricao ? `<p class="desc">${esc(p.descricao)}</p>` : ""}
          ${secao("Notas principais", notas)}
          ${secao("Pirâmide olfativa", piramide)}
          ${secao("Ocasiões de uso", info(p.ocasioesUso))}
          ${secao("Fixação e projeção", info(p.fixacaoProjecao))}
          <a class="btn gold" href="../?perfume=${s}">Comprar no catálogo</a>
          <a class="btn outline" href="../">Ver todos os perfumes</a>
        </article>
      </main>
    </div>
  </body>
</html>
`;
}
for (const p of produtos) writeFileSync(`${DESTINO}/${DIR_PERFUME}/${slug(p.nome)}.html`, comVersao(paginaPerfume(p)));

// 3. Página inicial: versão nos arquivos + lista de perfumes para o Google (aponta para as páginas acima)
const lista = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: `Perfumes ${loja.NOME_LOJA}`,
  itemListElement: produtos.map((p, k) => ({ "@type": "ListItem", position: k + 1, url: urlPerfume(p), name: p.nome })),
};
const index = comVersao(indexOriginal).replace("  </head>", `    ${jsonLd(lista)}\n  </head>`);
writeFileSync(`${DESTINO}/index.html`, index);

// 4. Mapa do site para o Google
const hoje = new Date().toISOString().slice(0, 10);
const urls = [SITE, ...produtos.map(urlPerfume)];
writeFileSync(
  `${DESTINO}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${esc(u)}</loc><lastmod>${hoje}</lastmod></url>`)
    .join("\n")}\n</urlset>\n`,
);
writeFileSync(`${DESTINO}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);

console.log(`✅ Site montado em ${DESTINO}/ (versão ${VERSAO}): ${produtos.length} páginas de perfume, sitemap.xml e robots.txt.`);
