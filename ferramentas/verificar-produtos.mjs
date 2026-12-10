// Confere js/loja.js e js/produtos.js antes de publicar.
// Uso: node ferramentas/verificar-produtos.mjs   (sai com erro e explica o problema se algo estiver errado)
import { existsSync } from "node:fs";
import { lerDados, slug, foto, miniatura, ehArquivoLocal, RAIZ } from "./dados.mjs";

const erros = [];
let dados;
try {
  dados = lerDados();
} catch (e) {
  console.error("❌ Erro de digitação em js/loja.js ou js/produtos.js (vírgula, aspas ou chave faltando?):");
  console.error("   " + String(e.stack || e).split("\n").slice(0, 6).join("\n   "));
  console.error("   Dica: quando falta uma vírgula, o erro aparece na linha DE BAIXO da que está errada.");
  process.exit(1);
}

const { produtos } = dados;
const CATEGORIAS = ["Masculino", "Feminino", "Unissex"];
const TEXTOS = ["nome", "marca", "volume", "notasPrincipais", "notasTopo", "notasCoracao", "notasFundo", "ocasioesUso", "fixacaoProjecao", "descricao"];

if (!Array.isArray(produtos) || produtos.length === 0) erros.push("a lista de produtos está vazia ou quebrada");
const ids = new Map();
const slugs = new Map();
(produtos || []).forEach((p, k) => {
  const quem = `produto ${k + 1}${p && p.nome ? ` ("${p.nome}")` : ""}`;
  if (!p || typeof p !== "object") return erros.push(`${quem}: não é um bloco { ... }`);
  if (!Number.isInteger(p.id)) erros.push(`${quem}: id precisa ser um número inteiro`);
  else if (ids.has(p.id)) erros.push(`${quem}: id ${p.id} repetido (também usado por "${ids.get(p.id)}")`);
  else ids.set(p.id, p.nome);
  if (!p.nome || typeof p.nome !== "string") erros.push(`${quem}: falta o nome`);
  else if (slugs.has(slug(p.nome))) erros.push(`${quem}: nome igual ao de "${slugs.get(slug(p.nome))}"`);
  else slugs.set(slug(p.nome), p.nome);
  if (typeof p.preco !== "number" || !(p.preco > 0)) erros.push(`${quem}: preco precisa ser um número com ponto, ex.: preco: 249.9`);
  if (!CATEGORIAS.includes(p.categoria)) erros.push(`${quem}: categoria precisa ser ${CATEGORIAS.join(", ")} (está "${p.categoria}")`);
  if (p.peso !== undefined && !(typeof p.peso === "number" && p.peso > 0)) erros.push(`${quem}: peso precisa ser um número em gramas, ex.: peso: 150`);
  for (const t of TEXTOS) if (p[t] !== undefined && typeof p[t] !== "string") erros.push(`${quem}: ${t} precisa estar entre aspas "..."`);
  if (p.intensidade !== undefined) {
    if (!p.intensidade || typeof p.intensidade !== "object") erros.push(`${quem}: intensidade precisa ser assim: { docura: 3, rastro: 4, duracao: 4 }`);
    else
      for (const [chave, n] of Object.entries(p.intensidade)) {
        if (!["docura", "rastro", "duracao"].includes(chave)) erros.push(`${quem}: intensidade só aceita docura, rastro e duracao (está "${chave}")`);
        else if (!(Number.isInteger(n) && n >= 1 && n <= 5)) erros.push(`${quem}: intensidade.${chave} precisa ser um número de 1 a 5`);
      }
  }
  if (!p.imagem) erros.push(`${quem}: falta a imagem`);
  const confere = (nome, arquivo) => {
    if (ehArquivoLocal(nome) && !existsSync(RAIZ + arquivo)) erros.push(`${quem}: a foto ${arquivo} não existe (o nome é igual ao do arquivo, sem .webp?)`);
  };
  if (p.imagem) {
    confere(p.imagem, foto(p.imagem));
    confere(p.imagem, miniatura(p.imagem));
  }
  if (p.imagemNotas) confere(p.imagemNotas, foto(p.imagemNotas));
});

if (erros.length) {
  console.error(`❌ ${erros.length} problema(s) nos produtos:`);
  erros.forEach((e) => console.error("   • " + e));
  process.exit(1);
}
console.log(`✅ ${produtos.length} produtos conferidos: ids, preços, categorias e fotos OK.`);
