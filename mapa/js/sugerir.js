// "SUGERIR PONTO": jogador clica no mapa, preenche e manda a sugestão.
// Envio grátis e sem servidor: abre uma Issue do GitHub já preenchida (repositório em dados/config.js → sugestoes).
// Nada entra no mapa sozinho: o Krakuno aprova na página de aprovação (ferramentas/aprovar.py).
(function () {
  const cfgSug = KM.config.sugestoes || {};
  if (!cfgSug.repo || !KM.mapa || !window.L) return;

  const el = (id) => document.getElementById(id);
  const zCoord = KM.config.mapa.zoomCoord;
  let escolhendo = false, pos = null, pino = null;

  // categorias no seletor (segredos primeiro, que é o que a comunidade mais acha)
  const sel = el("sug-categoria");
  KM.grupos.forEach(g => {
    const og = document.createElement("optgroup");
    og.label = g.nome;
    g.categorias.forEach(c => {
      const o = document.createElement("option");
      o.value = c.id; o.textContent = `${c.icone} ${c.nome}`;
      og.appendChild(o);
    });
    sel.appendChild(og);
  });
  sel.value = "easteregg";

  const mapa = () => KM.mapa.leaflet();

  function comecar() {
    escolhendo = true;
    pos = null;
    pino?.remove();
    el("sug-form").hidden = true;
    el("sug-aviso").hidden = false;
    KM.detalhes.fechar();
    document.body.classList.add("sugerindo");
    if (window.matchMedia("(max-width: 760px)").matches) document.body.classList.add("painel-fechado");
  }

  function cancelar() {
    escolhendo = false;
    pino?.remove();
    el("sug-aviso").hidden = true;
    el("sug-form").hidden = true;
    document.body.classList.remove("sugerindo");
  }

  function escolher(latlng) {
    const p = mapa().project(latlng, zCoord);
    pos = { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
    const icone = L.divIcon({ className: "sug-pino-icone", html: '<div class="sug-pino"><span>＋</span></div>', iconSize: [30, 30], iconAnchor: [15, 30] });
    pino?.remove();
    pino = L.marker(latlng, { icon: icone, draggable: true }).addTo(mapa());
    pino.on("dragend", () => escolher(pino.getLatLng()));
    escolhendo = false;
    el("sug-aviso").hidden = true;
    el("sug-form").hidden = false;
    el("sug-pos").textContent = `Pino em x ${pos.x} · y ${pos.y} (dá para arrastar para acertar)`;
    if (!el("sug-nome").value) el("sug-nome").focus();
  }

  // Limpa o @ e o link: só texto simples e endereço http(s)
  const limpaArroba = (t) => t.trim().replace(/^@+/, "").replace(/[^\w.\-]/g, "").slice(0, 40);
  function limpaLink(t) {
    t = t.trim();
    if (!t) return "";
    try { const u = new URL(t); return /^https?:$/.test(u.protocol) ? u.href.slice(0, 300) : null; } catch { return null; }
  }

  function montar() {
    const nome = el("sug-nome").value.trim().slice(0, 80);
    const desc = el("sug-desc").value.trim().slice(0, 700);
    const link = limpaLink(el("sug-link").value);
    const arroba = limpaArroba(el("sug-arroba").value);
    if (!pos) return { erro: "Clique no mapa para marcar o lugar." };
    if (nome.length < 3) return { erro: "Escreva o nome do ponto." };
    if (desc.length < 10) return { erro: "Conte o que é e como achar (pelo menos uma frase)." };
    if (link === null) return { erro: "O link precisa começar com https://" };
    if (!el("sug-meu").checked) return { erro: "Marque a caixinha confirmando que foi você que achou (ou que tem fonte)." };
    const cat = sel.options[sel.selectedIndex].textContent;
    const dados = { v: 1, x: pos.x, y: pos.y, categoria: sel.value, titulo: nome, descricao: desc, link, por: arroba };
    const titulo = `[KRAKMAP] ${nome}`;
    const corpo = [
      "Sugestão de ponto para o KRAKMAP (mandada pelo botão \"Sugerir ponto\" do mapa).",
      "",
      `**Nome:** ${nome}`,
      `**Categoria:** ${cat}`,
      `**Posição no mapa:** x ${pos.x} · y ${pos.y}`,
      `**O que é e como achar:** ${desc}`,
      `**Print ou vídeo:** ${link || "(não mandou)"}`,
      `**Crédito:** ${arroba ? "@" + arroba : "(sem @)"}`,
      "",
      "Confirmo que achei isso no jogo (ou tenho fonte com link) e que não copiei de outro mapa. " +
      "Deixo o KRAKMAP usar este texto no mapa, com crédito ao meu @.",
      "",
      "<!-- não apague a parte abaixo: é o que a página de aprovação lê -->",
      "```krakmap",
      JSON.stringify(dados),
      "```"
    ].join("\n");
    const url = `https://github.com/${cfgSug.repo}/issues/new?title=${encodeURIComponent(titulo)}&body=${encodeURIComponent(corpo)}`;
    return { url, titulo, corpo };
  }

  el("btn-sugerir").addEventListener("click", () => (escolhendo || !el("sug-form").hidden) ? cancelar() : comecar());
  el("sug-cancelar-aviso").addEventListener("click", cancelar);
  el("sug-cancelar").addEventListener("click", cancelar);
  el("sug-enviar").addEventListener("click", () => {
    const r = montar();
    if (r.erro) { el("sug-erro").textContent = r.erro; return; }
    el("sug-erro").textContent = "";
    window.open(r.url, "_blank", "noopener");
    el("sug-ok").hidden = false;
  });
  el("sug-copiar").addEventListener("click", async () => {
    const r = montar();
    if (r.erro) { el("sug-erro").textContent = r.erro; return; }
    el("sug-erro").textContent = "";
    const txt = r.titulo + "\n\n" + r.corpo;
    try { await navigator.clipboard.writeText(txt); el("sug-copiar").textContent = "Texto copiado ✓"; }
    catch { prompt("Copie o texto:", txt); }
  });

  // o clique no mapa vira o lugar do ponto (só enquanto está escolhendo)
  const prender = () => {
    if (!mapa()) return setTimeout(prender, 300);
    mapa().on("click", (e) => { if (escolhendo) escolher(e.latlng); });
  };
  prender();

  // para os testes
  KM.sugerir = { montar, escolher, comecar, cancelar, pos: () => pos };
})();
