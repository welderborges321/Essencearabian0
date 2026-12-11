"""Teste automático do site montado (roda no GitHub antes de publicar).

Abre o site num navegador de verdade, em celular e computador, e confere:
lista de perfumes, filtros, busca, cada ficha com fotos, carrinho, frete, pedido
pelo WhatsApp e as páginas de cada perfume. Não depende de preços ou nomes
específicos: lê a lista de produtos do próprio site.

Uso: python ferramentas/testar-site.py _site
"""
import asyncio
import functools
import http.server
import json
import os
import re
import sys
import threading
import urllib.parse

from playwright.async_api import async_playwright

PASTA = sys.argv[1] if len(sys.argv) > 1 else "_site"
falhas = []


def confere(ok, msg):
    print(("  ok    " if ok else "  FALHA ") + msg)
    if not ok:
        falhas.append(msg)


def servidor():
    class Silencioso(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    handler = functools.partial(Silencioso, directory=PASTA)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_address[1]}/"


async def preparar(ctx, base):
    """Nada sai para a internet: WhatsApp, Instagram, ViaCEP e contador de visitas são simulados."""
    saidas = []

    async def externo(route):
        saidas.append(route.request.url)
        await route.fulfill(status=200, content_type="text/html", body="<h1>externo</h1>")

    await ctx.route(re.compile(r"https://(wa\.me|ig\.me|www\.instagram\.com)/.*"), externo)
    await ctx.route(re.compile(r".*(gc\.zgo\.at|goatcounter\.com).*"), lambda r: r.fulfill(status=204, body=""))
    endereco = {"logradouro": "Rua XV de Novembro", "bairro": "Centro", "localidade": "Curitiba", "uf": "PR"}
    await ctx.route("**/viacep.com.br/**", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps(endereco)))
    return saidas


async def testar(navegador, nome, opcoes, base):
    print(f"\n[{nome}]")
    ctx = await navegador.new_context(**opcoes)
    saidas = await preparar(ctx, base)
    pg = await ctx.new_page()
    erros, quebrados = [], []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and erros.append(m.text))
    pg.on("response", lambda r: r.status >= 400 and quebrados.append(f"{r.status} {r.url}"))

    await pg.goto(base, wait_until="networkidle")
    produtos = await pg.evaluate("produtos.map(p => ({id: p.id, nome: p.nome, preco: p.preco, categoria: p.categoria, intensidade: p.intensidade || null}))")
    confere(len(produtos) > 0, f"{len(produtos)} produtos carregados")
    confere(await pg.locator("#grid .card").count() == len(produtos), "um card para cada produto")

    # filtros
    for cat in sorted({p["categoria"] for p in produtos}):
        await pg.locator(f'#chips .chip[data-c="{cat}"]').click()
        esperado = sum(p["categoria"] == cat for p in produtos)
        confere(await pg.locator("#grid .card").count() == esperado, f"filtro {cat}: {esperado} cards")
    await pg.locator('#chips .chip[data-c="Todos"]').click()

    # busca
    alvo = produtos[0]["nome"]
    await pg.fill("#q", alvo.lower())
    confere(alvo in await pg.locator("#grid").inner_text(), f'busca "{alvo.lower()}" acha o perfume')
    await pg.fill("#q", "zzzz-nada")
    confere(await pg.locator("#grid .card").count() == 0, "busca sem resultado mostra lista vazia")
    await pg.fill("#q", "")

    # fotos da lista
    for i in range(len(produtos)):
        await pg.locator("#grid .card").nth(i).scroll_into_view_if_needed()
    await pg.wait_for_timeout(600)
    sem_foto = await pg.evaluate("[...document.querySelectorAll('#grid .card img')].filter(i => !i.complete || !i.naturalWidth).map(i => i.alt)")
    confere(not sem_foto, f"fotos da lista carregadas {sem_foto or ''}")

    # cada ficha
    for i, p in enumerate(produtos):
        await pg.locator("#grid .card").nth(i).click()
        await pg.wait_for_timeout(450)
        aberta = await pg.locator("#sheet.on").count() == 1
        fotos = await pg.evaluate("Promise.all([...document.querySelectorAll('#sheet .sl img')].map(i => i.decode().then(() => i.naturalWidth, () => 0)))")
        preco = (await pg.locator("#tt").inner_text()).replace("\xa0", " ")
        confere(aberta and fotos and all(fotos), f"ficha {p['nome']}: abre e fotos carregam")
        confere(f"{p['preco']:.2f}".replace(".", ",") in preco, f"ficha {p['nome']}: preço no botão ({preco})")
        if p["intensidade"]:
            esperadas = sum(p["intensidade"].values())
            acesas = await pg.locator("#sheet .izb i.on").count()
            confere(acesas == esperadas, f"ficha {p['nome']}: gráfico de intensidade ({acesas} barrinhas)")
        await pg.locator("#bx").click()
        await pg.wait_for_timeout(400)
    confere(await pg.locator("#sheet.on").count() == 0, "fichas fecham")

    # carrinho: os dois primeiros perfumes (2 + 1 unidades)
    for i, q in [(0, 2), (1, 1)]:
        await pg.locator("#grid .card").nth(i).click()
        await pg.wait_for_timeout(400)
        for _ in range(q - 1):
            await pg.locator("#pl").click()
        await pg.locator("#ba").click()
        await pg.wait_for_timeout(450)
    confere(await pg.locator("#bd").inner_text() == "3", "contador do carrinho = 3")
    await pg.locator('nav button[data-t="3"]').click()
    subtotal = produtos[0]["preco"] * 2 + produtos[1]["preco"]
    sub_txt = f"{subtotal:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    texto = (await pg.locator("#t3").inner_text()).replace("\xa0", " ")
    confere(f"R$ {sub_txt}" in texto, f"subtotal R$ {sub_txt}")
    await pg.fill("#cep", "80010-000")
    await pg.press("#cep", "Enter")
    await pg.wait_for_timeout(800)
    confere(await pg.locator("#d_rua").input_value() == "Rua XV de Novembro", "CEP calcula frete e preenche endereço")
    await pg.fill("#d_nome", "Cliente Teste")
    await pg.fill("#d_numero", "100")
    await pg.locator('#t3 [data-a="wa"]').click()
    await pg.wait_for_timeout(800)
    whats = [u for u in saidas if "wa.me" in u]
    pedido = urllib.parse.unquote(whats[-1]) if whats else ""
    confere(produtos[0]["nome"] in pedido and "Total" in pedido, "pedido pelo WhatsApp sai com os itens e o total")

    # páginas de cada perfume (só existem no site montado)
    await pg.goto(base, wait_until="networkidle")
    slugs = await pg.evaluate("produtos.map(p => slug(p.nome))")
    for p, s in zip(produtos, slugs):
        pp = await ctx.new_page()
        pp.on("pageerror", lambda e: erros.append(str(e)))
        r = await pp.goto(f"{base}perfume/{s}.html", wait_until="networkidle")
        ld = await pp.evaluate("JSON.parse(document.querySelector('script[type=\"application/ld+json\"]').textContent)")
        img = await pp.evaluate("document.querySelector('.sl img').naturalWidth")
        ok = r.status == 200 and ld.get("name") == p["nome"] and float(ld["offers"]["price"]) == round(p["preco"], 2) and img > 0
        confere(ok, f"página perfume/{s}.html (dados para o Google e foto)")
        if p is produtos[0]:
            await pp.locator(".btn.gold").click()
            await pp.wait_for_timeout(900)
            titulo = await pp.locator("#sheet.on h3").inner_text() if await pp.locator("#sheet.on").count() else ""
            confere(titulo == p["nome"], '"Comprar no catálogo" abre a ficha do perfume')
        await pp.close()

    confere(not erros, f"sem erros de JavaScript {erros or ''}")
    confere(not quebrados, f"sem arquivos faltando {quebrados or ''}")
    await ctx.close()


async def testar_origem(navegador, base):
    """Link com ?ref=...: a origem vai para o contador e para o fim da mensagem do WhatsApp."""
    print("\n[origem do cliente]")
    ctx = await navegador.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    saidas = await preparar(ctx, base)
    ev = []  # eventos do contador (guardados aqui fora: a página some ao abrir o WhatsApp)
    await ctx.expose_function("anotarEvento", lambda caminho: ev.append(caminho))
    await ctx.add_init_script("window.goatcounter={count:(v)=>window.anotarEvento(v.path)};")
    pg = await ctx.new_page()
    erros = []
    pg.on("pageerror", lambda e: erros.append(str(e)))
    await pg.goto(base + "?ref=Story%20Nebras!", wait_until="networkidle")
    await pg.wait_for_timeout(300)
    confere("Origem story-nebras: visita" in ev, "visita com ?ref= é contada com a origem (nome limpo)")
    # volta sem o link: a origem continua guardada no aparelho
    await pg.goto(base, wait_until="networkidle")
    await pg.locator("#grid .card").first.click()
    await pg.wait_for_timeout(400)
    nome = await pg.locator("#sheet.on h3").inner_text()
    confere(f"Ficha: {nome}" in ev, "ficha aberta é contada")
    await pg.locator("#ba").click()
    await pg.wait_for_timeout(450)
    await pg.locator('nav button[data-t="3"]').click()
    await pg.fill("#cep", "80010-000")
    await pg.press("#cep", "Enter")
    await pg.wait_for_timeout(800)
    await pg.fill("#d_nome", "Cliente Teste")
    await pg.fill("#d_numero", "100")
    ev.clear()
    await pg.locator('#t3 [data-a="wa"]').click()
    await pg.wait_for_timeout(800)
    whats = [u for u in saidas if "wa.me" in u]
    pedido = urllib.parse.unquote(whats[-1]) if whats else ""
    confere(pedido.rstrip().endswith("Ref: story-nebras"), "mensagem do WhatsApp termina com a origem")
    confere("Origem story-nebras: pedido WhatsApp" in ev, "pedido contado com a origem")
    confere(f"Pedido: {nome}" in ev, "pedido contado por perfume")
    # anúncio da Meta (o link chega com utm_campaign): origem "anuncio-fb"
    ev.clear()
    await pg.goto(base + "?utm_source=FB&utm_medium=paid&utm_campaign=120251241110710453", wait_until="networkidle")
    await pg.wait_for_timeout(300)
    confere("Origem anuncio-fb: visita" in ev, "visita de anúncio da Meta vira origem anuncio-fb")
    confere(not erros, f"sem erros de JavaScript {erros or ''}")
    await ctx.close()


async def main():
    base = servidor()
    async with async_playwright() as p:
        chrome = os.environ.get("CHROME", "/usr/bin/google-chrome")
        navegador = await p.chromium.launch(executable_path=chrome if os.path.exists(chrome) else None, args=["--no-sandbox"])
        await testar(navegador, "celular", dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True), base)
        await testar(navegador, "computador", dict(viewport={"width": 1366, "height": 800}), base)
        await testar_origem(navegador, base)
        await navegador.close()
    if falhas:
        print(f"\n❌ {len(falhas)} falha(s). O site NÃO deve ser publicado assim.")
        sys.exit(1)
    print("\n✅ Tudo certo.")


asyncio.run(main())
