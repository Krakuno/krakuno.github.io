// Componente do PAINEL LATERAL: grupos, categorias, contadores, mostrar/ocultar.
(function () {
  const ligadas = new Set();   // categorias visíveis no mapa
  let aoMudar = () => {};
  const CHAVE = (window.KM_PREFIXO_ARMAZENAMENTO || "krakmap.") + "categoriasOcultas";   // filtros salvos no navegador

  function lerOcultas() {
    try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch { return []; }
  }
  function salvar() {
    const ocultas = [];
    KM.grupos.forEach(g => g.categorias.forEach(c => { if (!ligadas.has(c.id)) ocultas.push(c.id); }));
    try { localStorage.setItem(CHAVE, JSON.stringify(ocultas)); } catch { /* navegador sem armazenamento */ }
  }

  function contar() {
    const n = {};
    KM.marcadores.forEach(m => { n[m.categoria] = (n[m.categoria] || 0) + 1; });
    return n;
  }

  function montar(callbackMudou) {
    aoMudar = callbackMudou;
    const lista = document.getElementById("lista-categorias");
    const totais = contar();
    lista.innerHTML = "";

    KM.grupos.forEach(g => {
      const totalGrupo = g.categorias.reduce((s, c) => s + (totais[c.id] || 0), 0);
      const bloco = document.createElement("section");
      bloco.className = "grupo";
      bloco.dataset.grupo = g.id;
      bloco.innerHTML = `
        <button type="button" class="grupo-titulo" aria-expanded="true">
          <span class="seta-grupo">▾</span><span></span><span class="grupo-total">${totalGrupo}</span>
        </button>
        <div class="grupo-itens"></div>`;
      bloco.querySelector(".grupo-titulo span:nth-child(2)").textContent = g.nome;
      const titulo = bloco.querySelector(".grupo-titulo");
      titulo.addEventListener("click", () => {
        const recolhido = bloco.classList.toggle("recolhido");
        titulo.setAttribute("aria-expanded", String(!recolhido));
      });

      const itens = bloco.querySelector(".grupo-itens");
      g.categorias.forEach(c => {
        ligadas.add(c.id);
        const b = document.createElement("button");
        b.type = "button";
        b.className = "cat";
        b.dataset.cat = c.id;
        b.style.setProperty("--c", c.cor);
        b.setAttribute("aria-pressed", "true");
        b.title = `Mostrar/ocultar ${c.nome}`;
        b.innerHTML = `<span class="cat-icone"></span><span class="cat-nome"></span><span class="cat-total">${totais[c.id] || 0}</span>`;
        b.querySelector(".cat-icone").textContent = c.icone;
        b.querySelector(".cat-nome").textContent = c.nome;
        b.addEventListener("click", () => definir(c.id, !ligadas.has(c.id)));
        itens.appendChild(b);
      });
      lista.appendChild(bloco);
    });

    // reaplica os filtros da última visita
    lerOcultas().forEach(id => { if (ligadas.has(id)) definir(id, false); });
  }

  function definir(id, visivel) {
    if (visivel) ligadas.add(id); else ligadas.delete(id);
    const b = document.querySelector(`.cat[data-cat="${id}"]`);
    if (b) { b.classList.toggle("desligada", !visivel); b.setAttribute("aria-pressed", String(visivel)); }
    salvar();
    aoMudar(id, visivel);
  }

  // Contadores: "12" ou, quando já achou algum, "3/12"
  function atualizarContadores(porCategoria) {
    KM.grupos.forEach(g => {
      let tg = 0, ag = 0;
      g.categorias.forEach(c => {
        const p = porCategoria[c.id] || { total: 0, achados: 0 };
        tg += p.total; ag += p.achados;
        const el = document.querySelector(`.cat[data-cat="${c.id}"] .cat-total`);
        if (el) el.textContent = p.achados ? `${p.achados}/${p.total}` : p.total;
      });
      const elG = document.querySelector(`.grupo[data-grupo="${g.id}"] .grupo-total`);
      if (elG) elG.textContent = ag ? `${ag}/${tg}` : tg;
    });
  }

  function algumaOculta() {
    return KM.grupos.some(g => g.categorias.some(c => !ligadas.has(c.id)));
  }

  function todas(visivel) {
    KM.grupos.forEach(g => g.categorias.forEach(c => definir(c.id, visivel)));
  }

  KM.sidebar = { montar, definir, todas, algumaOculta, atualizarContadores, estaLigada: id => ligadas.has(id) };
})();
