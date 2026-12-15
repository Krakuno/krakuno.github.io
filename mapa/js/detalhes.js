// Componente do CARTÃO DE DETALHES: abre ao clicar num marcador.
(function () {
  const el = (id) => document.getElementById(id);
  let aoFechar = () => {};
  let aoAlternarEncontrado = () => {};
  let atual = null;   // marcador aberto no cartão

  // Mostra no botão se o local aberto já foi encontrado
  function atualizarBotao() {
    if (!atual) return;
    const achado = KM.progresso.encontrado(atual.id);
    const b = el("btn-encontrado");
    b.setAttribute("aria-pressed", String(achado));
    b.textContent = achado ? "✓ Encontrado (clique para desmarcar)" : "Marcar como encontrado";
  }

  function achaCategoria(id) {
    for (const g of KM.grupos) for (const c of g.categorias) if (c.id === id) return c;
    return null;
  }

  function abrir(m) {
    atual = m;
    atualizarBotao();
    const c = achaCategoria(m.categoria);
    const cab = el("det-categoria");
    cab.innerHTML = `<span class="cat-icone"></span><span></span>`;
    cab.style.setProperty("--c", c ? c.cor : "#888");
    cab.querySelector(".cat-icone").textContent = c ? c.icone : "?";
    cab.querySelector("span:last-child").textContent = c ? c.nome : m.categoria;

    el("det-titulo").textContent = m.titulo || "(sem nome)";
    el("det-descricao").textContent = m.descricao || "";
    el("det-coord").textContent = `x ${m.x} · y ${m.y}`;

    // selos: região, achado do Krakuno, confirmado ou não
    const selos = el("det-selos");
    selos.innerHTML = "";
    const selo = (txt, classe) => {
      const s = document.createElement("span");
      s.className = "selo " + (classe || ""); s.textContent = txt; selos.appendChild(s);
    };
    if (m.regiao) selo("📍 " + m.regiao);
    if (m.comunidade) selo("👥 Comunidade", "selo-comunidade");
    else if (m.krakuno) selo("🐊 Achado do Krakuno", "selo-krakuno");
    if (m.confianca === "nao_confirmado") selo("⚠️ Não confirmado", "selo-aviso");
    else if (m.confianca === "comunidade") selo("Achado da comunidade (mapa aberto)", "selo-fraco");
    // crédito de quem mandou (pontos aprovados do "Sugerir ponto")
    const credito = el("det-credito");
    credito.hidden = !m.comunidade;
    if (m.comunidade) credito.textContent = m.comunidade.por
      ? `Enviado por @${m.comunidade.por} · conferido pelo Krakuno` : "Enviado pela comunidade · conferido pelo Krakuno";

    // foto do local + vídeo do canal (campo midia com link do YouTube)
    const midia = el("det-midia");
    midia.innerHTML = "";
    const yt = m.midia && m.midia.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/);
    if (yt) {
      const f = document.createElement("iframe");
      f.src = `https://www.youtube-nocookie.com/embed/${yt[1]}`;
      f.allowFullscreen = true;
      f.loading = "lazy";
      midia.appendChild(f);
    }
    const foto = m.foto || (m.midia && !yt ? m.midia : null);
    if (foto) {
      const img = document.createElement("img");
      img.src = foto; img.alt = m.titulo || ""; img.loading = "lazy";
      img.onerror = () => img.remove();
      midia.appendChild(img);
    }

    // fontes (links de onde veio a informação)
    const fontes = el("det-fontes");
    fontes.innerHTML = "";
    (m.fontes || []).forEach((u, i) => {
      let nome = u;
      try { nome = new URL(u).hostname.replace(/^www\./, ""); } catch { return; }
      const a = document.createElement("a");
      a.href = u; a.target = "_blank"; a.rel = "noopener nofollow"; a.textContent = nome;
      if (i) fontes.append(" · ");
      fontes.appendChild(a);
    });
    if (fontes.childNodes.length) fontes.prepend("Fonte: ");

    // endereço deste local (para compartilhar e para o Google)
    history.replaceState(null, "", "?local=" + encodeURIComponent(m.id));
    // botão "Ver no canal": abre o vídeo do YouTube do ponto (campo midia) para contar visualização no canal
    const btnVideo = el("det-video");
    const ytLink = m.midia && m.midia.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/);
    btnVideo.hidden = !ytLink;
    if (ytLink) btnVideo.href = `https://www.youtube.com/watch?v=${ytLink[1]}`;
    // vídeo mandado pela comunidade é de quem achou, não do canal: o botão diz isso
    btnVideo.textContent = m.comunidade ? "▶ Ver o vídeo de quem achou" : "▶ Ver no canal do Krakuno";

    el("detalhes").hidden = false;
  }

  function fechar() {
    if (el("detalhes").hidden) return;
    el("detalhes").hidden = true;
    atual = null;
    history.replaceState(null, "", location.pathname);
    aoFechar();
  }

  function iniciar({ aoFecharCartao, aoAlternar }) {
    aoFechar = aoFecharCartao;
    aoAlternarEncontrado = aoAlternar;
    el("btn-fechar-detalhes").addEventListener("click", fechar);
    // link do canal no pé do painel (endereço em dados/config.js → canal)
    if (KM.config.canal) { el("link-canal").href = KM.config.canal; el("link-canal").hidden = false; }
    el("btn-encontrado").addEventListener("click", () => { if (atual) aoAlternarEncontrado(atual); });
    // compartilhar: no celular abre o menu do aparelho (WhatsApp etc.); no computador copia o link
    el("btn-compartilhar").addEventListener("click", async () => {
      if (!atual) return;
      const base = KM.config.site || (location.origin + location.pathname);
      const url = base.replace(/\?.*$/, "") + "?local=" + encodeURIComponent(atual.id);
      const texto = `${atual.titulo} no mapa do GTA 6 — KRAKMAP`;
      try {
        if (navigator.share) { await navigator.share({ title: texto, url }); return; }
        await navigator.clipboard.writeText(url);
        el("btn-compartilhar").textContent = "Link copiado ✓";
        setTimeout(() => { el("btn-compartilhar").textContent = "Compartilhar"; }, 1800);
      } catch { /* cancelou */ }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
  }

  KM.detalhes = { iniciar, abrir, fechar, atualizarBotao };
})();
