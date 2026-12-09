// Lê js/loja.js e js/produtos.js do jeito que o navegador lê, para as outras ferramentas usarem.
import { readFileSync } from "node:fs";
import vm from "node:vm";

export const RAIZ = new URL("..", import.meta.url).pathname;

/** Devolve { produtos, loja } ou lança um erro com a mensagem do JavaScript (ex.: vírgula faltando). */
export function lerDados() {
  const contexto = vm.createContext({});
  // cada arquivo roda separado (como no navegador), para o erro apontar o arquivo e a linha certos
  for (const f of ["js/loja.js", "js/produtos.js"]) {
    vm.runInContext(readFileSync(RAIZ + f, "utf8"), contexto, { filename: f });
  }
  return vm.runInContext("({ produtos, loja: { NOME_LOJA, WHATSAPP_NUMERO, INSTAGRAM_USUARIO } })", contexto);
}

/** Igual ao slug() de js/app.js: "Club de Nuit Intense Man" -> "club-de-nuit-intense-man". */
export const slug = (nome) =>
  String(nome ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Igual ao foto()/miniatura() de js/app.js. */
const ehArquivoLocal = (nome) => !/[/:]/.test(nome);
export const foto = (nome) => (ehArquivoLocal(nome) ? `fotos/${nome}.webp` : nome);
export const miniatura = (nome) => (ehArquivoLocal(nome) ? `fotos/mini/${nome}.webp` : nome);
export { ehArquivoLocal };
