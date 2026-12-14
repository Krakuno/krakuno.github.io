// Componente do MAPA: cria o Leaflet, zoom, arrastar e desenha os marcadores.
// Para aguentar milhares de pontos: só existem na tela os pinos da ÁREA VISÍVEL, e quando há pinos demais
// juntos (zoom longe) eles viram uma bolinha com o número ("agrupamento"). Clicar na bolinha aproxima.
(function () {
  const cfg = KM.config.mapa;
  const LIMITE_SEM_AGRUPAR = 300;   // até quantos pinos na tela desenha um por um
  const CELULA = 90;                // tamanho (px na tela) de cada "casinha" do agrupamento

  let mapa, camadaPinos, camadaGrupos;
  const pinos = {};          // id -> { m, ll, marker (criado só quando aparece), naTela }
  const lista = [];          // os mesmos pinos, em lista
  const icones = {};         // categoria -> { normal, achado }
  const ligadas = new Set(); // categorias visíveis
  let selecionado = null;
  let ocultarAchados = false;
  let encontrado = () => false;
  let aoClicar = () => {}, aoBotaoDireito = () => {};
  let agendado = false;
  const camadasFundo = {};
  let fundoAtual = null;

  // pixel da imagem (x, y) <-> posição do Leaflet
  const zCoord = cfg.zoomCoord ?? cfg.zoomMaximo;   // em que zoom o x/y dos locais é medido
  const paraLatLng = (x, y) => mapa.unproject([x, y], zCoord);
  const paraPixel = (latlng) => mapa.project(latlng, zCoord);
  const ehCelular = () => window.matchMedia("(max-width: 760px)").matches;

  function criaIcone(cat, achado) {
    return L.divIcon({
      className: "pino-icone",
      html: `<div class="pino${achado ? " achado" : ""}" style="--c:${cat.cor}"><span>${cat.icone}</span></div>`
        + (achado ? `<b class="pino-check">✓</b>` : ""),
      iconSize: [30, 30],
      iconAnchor: [15, 34]   // a ponta do pino fica no local exato
    });
  }

  // Teclado: Tab chega no pino e Enter/espaço "clica" nele
  function aceitaTeclado(marker, acao) {
    marker.on("add", () => {
      const el = marker.getElement();
      if (!el || el.dataset.teclado) return;
      el.dataset.teclado = "1";
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); acao(); }
      });
    });
  }

  // O marcador do Leaflet só é criado na primeira vez que o pino aparece na tela
  function garanteMarker(p) {
    if (p.marker) return p.marker;
    const ic = icones[p.m.categoria];
    p.marker = L.marker(p.ll, { icon: encontrado(p.m.id) ? ic.achado : ic.normal, title: p.m.titulo, keyboard: true });
    p.marker.on("click", () => aoClicar(p.m));
    aceitaTeclado(p.marker, () => aoClicar(p.m));
    // botão direito no pino = marca/desmarca encontrado (sem abrir o pegador de coordenadas)
    p.marker.on("contextmenu", (e) => { L.DomEvent.stop(e); aoBotaoDireito(p.m); });
    return p.marker;
  }

  // Redesenha no próximo quadro (junta vários pedidos seguidos num só)
  function agendar() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; redesenhar(); });
  }

  function redesenhar() {
    if (!mapa) return;
    const area = mapa.getBounds().pad(0.3);
    const zoom = Math.round(mapa.getZoom());
    const candidatos = lista.filter(p =>
      ligadas.has(p.m.categoria) && !(ocultarAchados && encontrado(p.m.id)) && area.contains(p.ll));

    const mostrar = new Set();
    camadaGrupos.clearLayers();
    if (candidatos.length <= LIMITE_SEM_AGRUPAR || zoom >= cfg.zoomMaximo + cfg.zoomExtra) {
      candidatos.forEach(p => mostrar.add(p));
    } else {
      const casas = new Map();
      candidatos.forEach(p => {
        if (p.m.id === selecionado) { mostrar.add(p); return; }   // o selecionado nunca entra na bolinha
        const t = mapa.project(p.ll, zoom);
        const chave = Math.floor(t.x / CELULA) + ":" + Math.floor(t.y / CELULA);
        (casas.get(chave) || casas.set(chave, []).get(chave)).push(p);
      });
      casas.forEach(membros => {
        if (membros.length === 1) { mostrar.add(membros[0]); return; }
        let lat = 0, lng = 0;
        membros.forEach(p => { lat += p.ll.lat; lng += p.ll.lng; });
        const centro = L.latLng(lat / membros.length, lng / membros.length);
        const tam = membros.length < 10 ? 34 : membros.length < 100 ? 40 : 46;
        const g = L.marker(centro, {
          icon: L.divIcon({ className: "grupo-pinos-icone", html: `<div class="grupo-pinos">${membros.length}</div>`,
            iconSize: [tam, tam], iconAnchor: [tam / 2, tam / 2] }),
          title: `${membros.length} locais aqui — clique para aproximar`, keyboard: true
        });
        const aproximar = () => mapa.flyToBounds(L.latLngBounds(membros.map(p => p.ll)).pad(0.2),
          { maxZoom: cfg.zoomMaximo + 1, duration: 0.5 });
        g.on("click", aproximar);
        aceitaTeclado(g, aproximar);
        camadaGrupos.addLayer(g);
      });
    }

    // só mexe no que mudou
    lista.forEach(p => {
      const deve = mostrar.has(p);
      if (deve && !p.naTela) { camadaPinos.addLayer(garanteMarker(p)); p.naTela = true; }
      else if (!deve && p.naTela) { camadaPinos.removeLayer(p.marker); p.naTela = false; }
    });
    marcarSelecionado();
  }

  function criar(opcoes) {
    aoClicar = opcoes.aoClicar;
    aoBotaoDireito = opcoes.aoBotaoDireito;
    encontrado = opcoes.encontrado;

    mapa = L.map("mapa", {
      crs: L.CRS.Simple,
      minZoom: cfg.zoomMinimo ?? 0,
      maxZoom: cfg.zoomMaximo + cfg.zoomExtra,
      zoomControl: false,          // usamos nossos próprios botões
      attributionControl: true,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
      maxBoundsViscosity: 0.8
    });

    const limites = L.latLngBounds(paraLatLng(0, 0), paraLatLng(cfg.largura, cfg.altura));

    const opcoesFundo = {
      tileSize: 256,
      minZoom: cfg.zoomMinimo ?? 0,
      minNativeZoom: 0,
      maxNativeZoom: cfg.zoomMaximo,
      maxZoom: cfg.zoomMaximo + cfg.zoomExtra,
      noWrap: true,
      bounds: limites,
      attribution: cfg.provisorio ? "Mapa provisório de teste" : (cfg.credito || "Mapa: KRAKMAP")
    };
    const fundos = cfg.fundos || { noite: cfg.pastaTiles };
    Object.keys(fundos).forEach(k => { camadasFundo[k] = L.tileLayer(fundos[k], opcoesFundo); });
    trocarFundo(lerFundo());

    mapa.setMaxBounds(limites.pad(0.25));
    // No computador o painel cobre a esquerda: centraliza o mapa no espaço livre
    mapa.fitBounds(limites, { paddingTopLeft: [ehCelular() ? 0 : 360, 0] });

    KM.grupos.forEach(g => g.categorias.forEach(c => {
      icones[c.id] = { normal: criaIcone(c, false), achado: criaIcone(c, true) };
      ligadas.add(c.id);
    }));
    camadaGrupos = L.layerGroup().addTo(mapa);
    camadaPinos = L.layerGroup().addTo(mapa);

    KM.marcadores.forEach(m => {
      const p = { m, ll: paraLatLng(m.x, m.y), marker: null, naTela: false };
      pinos[m.id] = p;
      lista.push(p);
    });

    mapa.on("moveend", agendar);
    mapa.on("click", () => opcoes.aoClicarMapa?.());

    // Botão direito no mapa (ou toque longo no celular): mostra a linha pronta para colar em marcadores.js
    mapa.on("contextmenu", (e) => {
      const p = paraPixel(e.latlng);
      const x = Math.round(p.x), y = Math.round(p.y);
      const linha = `{"id": "krk-${Date.now().toString(36)}", "categoria": "easteregg", "x": ${x}, "y": ${y}, "titulo": "", "descricao": ""}`;
      const div = document.createElement("div");
      div.className = "coord-popup";
      div.innerHTML = `<b>Ponto x ${x}, y ${y}</b><code></code><button type="button" class="btn">Copiar linha</button>`;
      div.querySelector("code").textContent = linha;
      div.querySelector("button").onclick = (ev) => {
        navigator.clipboard?.writeText(linha);
        ev.target.textContent = "Copiado ✓";
      };
      L.popup({ maxWidth: 300 }).setLatLng(e.latlng).setContent(div).openOn(mapa);
    });

    redesenhar();
    return mapa;
  }

  // Fundo do mapa: noite ou dia (fica salvo no navegador)
  const CHAVE_FUNDO = (window.KM_PREFIXO_ARMAZENAMENTO || "krakmap.") + "fundo";
  function lerFundo() {
    let f = null;
    try { f = localStorage.getItem(CHAVE_FUNDO); } catch { /* sem armazenamento */ }
    return camadasFundo[f] ? f : (camadasFundo[cfg.fundoInicial] ? cfg.fundoInicial : Object.keys(camadasFundo)[0]);
  }
  function trocarFundo(nome) {
    if (!camadasFundo[nome]) return fundoAtual;
    if (fundoAtual && camadasFundo[fundoAtual]) mapa.removeLayer(camadasFundo[fundoAtual]);
    camadasFundo[nome].addTo(mapa).bringToBack();
    fundoAtual = nome;
    try { localStorage.setItem(CHAVE_FUNDO, nome); } catch { /* sem armazenamento */ }
    return nome;
  }

  function mostrarCategoria(id, visivel) {
    if (visivel) ligadas.add(id); else ligadas.delete(id);
    agendar();
  }

  function marcarSelecionado() {
    document.querySelectorAll(".pino.selecionado").forEach(e => e.classList.remove("selecionado"));
    const p = selecionado && pinos[selecionado];
    p?.marker?.getElement()?.querySelector(".pino")?.classList.add("selecionado");
  }

  function selecionar(id) {
    selecionado = id;
    marcarSelecionado();
    agendar();   // tira o selecionado de dentro de uma bolinha, se estiver
  }

  // Atualiza o visual de um pino (ou de todos, se id = null) depois de marcar/desmarcar encontrado
  function atualizarEncontrados(id) {
    const alvo = id ? [pinos[id]].filter(Boolean) : lista;
    alvo.forEach(p => {
      if (p.marker) p.marker.setIcon(encontrado(p.m.id) ? icones[p.m.categoria].achado : icones[p.m.categoria].normal);
    });
    if (ocultarAchados || !id) agendar(); else marcarSelecionado();
  }

  function definirOcultarAchados(sim) {
    if (sim === ocultarAchados) return;
    ocultarAchados = sim;
    agendar();
  }

  // Leva o mapa até um marcador (usado pela pesquisa)
  function focar(m) {
    const zoom = Math.max(mapa.getZoom(), cfg.zoomMaximo - 1);
    const aberto = !document.body.classList.contains("painel-fechado");
    // no computador, desloca para o ponto não ficar atrás do painel
    const alvo = mapa.project(paraLatLng(m.x, m.y), zoom);
    if (!ehCelular() && aberto) alvo.x -= 180;
    mapa.flyTo(mapa.unproject(alvo, zoom), zoom, { duration: 0.6 });
  }

  KM.mapa = {
    criar, mostrarCategoria, selecionar, focar, atualizarEncontrados, definirOcultarAchados,
    trocarFundo, fundoAtual: () => fundoAtual, fundos: () => Object.keys(camadasFundo),
    zoomMais: () => mapa.zoomIn(),
    zoomMenos: () => mapa.zoomOut(),
    recalcular: () => { if (mapa) { mapa.invalidateSize(); agendar(); } },
    // para os testes: quantos pinos e bolinhas estão desenhados agora
    contagem: () => ({ pinos: camadaPinos.getLayers().length, grupos: camadaGrupos.getLayers().length }),
    leaflet: () => mapa
  };
})();
