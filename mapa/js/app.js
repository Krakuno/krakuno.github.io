// Liga os componentes entre si.
(function () {
  document.getElementById("nome-site").textContent = KM.config.nomeSite;
  document.getElementById("subtitulo-site").textContent = KM.config.subtitulo;
  document.getElementById("aviso-provisorio").hidden = !KM.config.mapa.provisorio;

  const avisoErro = (txt) => document.body.insertAdjacentHTML("beforeend",
    `<p class="aviso-erro">${txt}</p>`);
  if (!window.L) { avisoErro("Não consegui carregar o mapa (Leaflet). Confira a internet e recarregue a página."); return; }
  if (!["progresso", "mapa", "sidebar", "detalhes", "busca"].every(k => KM[k])) {
    avisoErro("Uma parte do site não carregou. Recarregue a página (F5)."); return;
  }

  // Confere os dados antes de usar: um marcador com erro é pulado (e avisado no console), sem quebrar o site
  (function conferirMarcadores() {
    const cats = new Set(KM.grupos.flatMap(g => g.categorias.map(c => c.id)));
    const ids = new Set();
    const { largura, altura } = KM.config.mapa;
    KM.marcadores = KM.marcadores.filter(m => {
      let erro = "";
      if (!m || !m.id) erro = "sem id";
      else if (ids.has(m.id)) erro = "id repetido";
      else if (!cats.has(m.categoria)) erro = `categoria "${m.categoria}" não existe em categorias.js`;
      else if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) erro = "x ou y não é número";
      else if (m.x < 0 || m.y < 0 || m.x > largura || m.y > altura) erro = "x ou y fora do mapa";
      if (erro) { console.warn("KRAKMAP: marcador ignorado —", erro, m); return false; }
      ids.add(m.id);
      return true;
    });
  })();

  const ehCelular = () => window.matchMedia("(max-width: 760px)").matches;
  const btnPainel = document.getElementById("btn-painel");

  function atualizaBotaoPainel() {
    const fechado = document.body.classList.contains("painel-fechado");
    const txt = fechado ? "Mostrar painel" : "Esconder painel";
    btnPainel.title = txt; btnPainel.setAttribute("aria-label", txt);
  }
  function fechaPainelNoCelular() {
    if (ehCelular()) { document.body.classList.add("painel-fechado"); atualizaBotaoPainel(); }
  }

  // Abre um local: destaca o pino e mostra o cartão
  function abrirLocal(m) {
    KM.mapa.selecionar(m.id);
    KM.detalhes.abrir(m);
    fechaPainelNoCelular();
  }

  // Progresso (encontrados) — precisa vir antes do mapa, que desenha os pinos já marcados
  KM.progresso.iniciar();

  // Detalhes
  KM.detalhes.iniciar({
    aoFecharCartao: () => KM.mapa.selecionar(null),
    aoAlternar: (m) => KM.progresso.alternar(m.id)
  });

  // Mapa
  KM.mapa.criar({
    aoClicar: abrirLocal,
    aoBotaoDireito: (m) => KM.progresso.alternar(m.id),
    encontrado: KM.progresso.encontrado,
    // clicar no mapa vazio fecha o cartão (e, no celular, o painel)
    aoClicarMapa: () => { KM.detalhes.fechar(); fechaPainelNoCelular(); }
  });

  // "Limpar filtros" só aparece quando tem algum filtro ativo
  const btnLimpar = document.getElementById("btn-limpar-filtros");
  const atualizaLimpar = () => {
    btnLimpar.hidden = !(KM.sidebar.algumaOculta() || KM.busca.temTexto() || KM.progresso.ocultando());
  };

  // Painel de categorias
  KM.sidebar.montar((cat, visivel) => {
    KM.mapa.mostrarCategoria(cat, visivel);
    atualizaLimpar();
  });
  document.getElementById("btn-mostrar-tudo").addEventListener("click", () => KM.sidebar.todas(true));
  document.getElementById("btn-ocultar-tudo").addEventListener("click", () => KM.sidebar.todas(false));

  // Pesquisa: escolher um resultado liga a categoria, voa até o ponto e abre os detalhes
  KM.busca.iniciar((m) => {
    if (!KM.sidebar.estaLigada(m.categoria)) KM.sidebar.definir(m.categoria, true);
    if (KM.progresso.ocultando() && KM.progresso.encontrado(m.id)) KM.progresso.definirOcultar(false);
    KM.mapa.focar(m);
    abrirLocal(m);
  });
  document.getElementById("busca").addEventListener("input", atualizaLimpar);
  document.getElementById("btn-limpar-busca").addEventListener("click", atualizaLimpar);
  btnLimpar.addEventListener("click", () => {
    KM.busca.zerar();
    KM.sidebar.todas(true);
    KM.progresso.definirOcultar(false);
    atualizaLimpar();
  });

  // Painel de progresso
  const chkOcultar = document.getElementById("chk-ocultar-achados");
  function atualizaProgresso() {
    const r = KM.progresso.resumo();
    const pct = r.total ? Math.round((r.achados / r.total) * 100) : 0;
    document.getElementById("prog-achados").textContent = r.achados;
    document.getElementById("prog-restantes").textContent = r.restantes;
    document.getElementById("prog-pct").textContent = pct + "%";
    document.getElementById("prog-preenchido").style.width = pct + "%";
    chkOcultar.checked = KM.progresso.ocultando();
    KM.sidebar.atualizarContadores(r.porCategoria);
  }
  KM.progresso.aoMudar((id) => {
    KM.mapa.definirOcultarAchados(KM.progresso.ocultando());
    KM.mapa.atualizarEncontrados(id);   // id = só aquele pino; null = todos (zerar)
    KM.detalhes.atualizarBotao();
    atualizaProgresso();
    atualizaLimpar();
  });
  chkOcultar.addEventListener("change", () => KM.progresso.definirOcultar(chkOcultar.checked));
  document.getElementById("btn-zerar-progresso").addEventListener("click", () => {
    if (confirm("Zerar o progresso? Todos os locais voltam a ficar como NÃO encontrados.")) KM.progresso.zerar();
  });
  document.getElementById("btn-copiar-progresso").addEventListener("click", async (e) => {
    const cod = KM.progresso.codigo();
    try { await navigator.clipboard.writeText(cod); e.target.textContent = "Código copiado ✓ (cole no outro aparelho)"; }
    catch { prompt("Copie este código e cole no outro aparelho:", cod); }
  });
  document.getElementById("btn-colar-progresso").addEventListener("click", () => {
    const txt = prompt("Cole aqui o código do outro aparelho (começa com KRK1:)");
    if (txt === null) return;
    const n = KM.progresso.colarCodigo(txt);
    alert(n < 0 ? "Esse código não é do KRAKMAP." : `Pronto! ${n} locais marcados como encontrados.`);
  });
  KM.mapa.definirOcultarAchados(KM.progresso.ocultando());
  atualizaProgresso();
  atualizaLimpar();

  // Link direto para um local (?local=id): liga a categoria, voa até ele e abre o cartão
  const pedido = new URLSearchParams(location.search).get("local");
  const alvo = pedido && KM.marcadores.find(m => m.id === pedido);
  if (alvo) {
    if (!KM.sidebar.estaLigada(alvo.categoria)) KM.sidebar.definir(alvo.categoria, true);
    KM.mapa.focar(alvo);
    abrirLocal(alvo);
  }

  // Esconder / mostrar painel (no celular começa fechado)
  if (ehCelular()) document.body.classList.add("painel-fechado");
  atualizaBotaoPainel();
  btnPainel.addEventListener("click", () => {
    const abriu = !document.body.classList.toggle("painel-fechado");
    if (abriu && ehCelular()) KM.detalhes.fechar();   // no celular, cartão e painel não cabem juntos
    atualizaBotaoPainel();
  });

  // Botões do mapa
  const btnFundo = document.getElementById("btn-fundo");
  const mostraFundo = () => {
    const noite = KM.mapa.fundoAtual() === "noite";
    btnFundo.textContent = noite ? "☀️" : "🌙";
    btnFundo.title = noite ? "Ver o mapa de dia" : "Ver o mapa de noite";
  };
  btnFundo.hidden = KM.mapa.fundos().length < 2;
  btnFundo.addEventListener("click", () => {
    KM.mapa.trocarFundo(KM.mapa.fundoAtual() === "noite" ? "dia" : "noite");
    mostraFundo();
  });
  mostraFundo();
  document.getElementById("btn-zoom-mais").addEventListener("click", KM.mapa.zoomMais);
  document.getElementById("btn-zoom-menos").addEventListener("click", KM.mapa.zoomMenos);
  document.getElementById("btn-tela-cheia").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  });
  window.addEventListener("resize", KM.mapa.recalcular);
})();
