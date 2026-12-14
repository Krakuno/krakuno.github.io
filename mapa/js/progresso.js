// Componente do PROGRESSO: guarda quais locais foram encontrados (no navegador, por enquanto).
// Depois, com login, só esta parte muda para salvar num banco online — o resto do site continua igual.
(function () {
  const PRE = window.KM_PREFIXO_ARMAZENAMENTO || "krakmap.";   // a página de teste usa outro prefixo
  const CHAVE = PRE + "encontrados";
  const CHAVE_OCULTAR = PRE + "ocultarEncontrados";
  let achados = new Set();
  let ocultar = false;
  const ouvintes = [];

  function ler() {
    try { achados = new Set(JSON.parse(localStorage.getItem(CHAVE)) || []); } catch { achados = new Set(); }
    try { ocultar = localStorage.getItem(CHAVE_OCULTAR) === "1"; } catch { ocultar = false; }
    // ignora ids de locais que não existem mais
    const existem = new Set(KM.marcadores.map(m => m.id));
    achados.forEach(id => { if (!existem.has(id)) achados.delete(id); });
  }
  function salvar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify([...achados]));
      localStorage.setItem(CHAVE_OCULTAR, ocultar ? "1" : "0");
    } catch { /* navegador sem armazenamento */ }
  }
  const avisar = (id) => ouvintes.forEach(f => f(id));

  function definir(id, sim) {
    if (sim) achados.add(id); else achados.delete(id);
    salvar();
    avisar(id);
  }

  function resumo() {
    const total = KM.marcadores.length;
    const porCategoria = {};
    KM.marcadores.forEach(m => {
      const p = porCategoria[m.categoria] || (porCategoria[m.categoria] = { total: 0, achados: 0 });
      p.total++;
      if (achados.has(m.id)) p.achados++;
    });
    return { total, achados: achados.size, restantes: total - achados.size, porCategoria };
  }

  KM.progresso = {
    iniciar: ler,
    aoMudar: (f) => ouvintes.push(f),
    encontrado: (id) => achados.has(id),
    definir,
    alternar: (id) => definir(id, !achados.has(id)),
    zerar: () => { achados.clear(); salvar(); avisar(null); },
    ocultando: () => ocultar,
    definirOcultar: (sim) => { ocultar = sim; salvar(); avisar(null); },
    // levar o progresso para outro aparelho: um código de texto (sem conta, sem servidor)
    codigo: () => "KRK1:" + btoa(unescape(encodeURIComponent([...achados].join(",")))),
    colarCodigo: (txt) => {
      const m = String(txt || "").trim().match(/^KRK1:([A-Za-z0-9+/=]+)$/);
      if (!m) return -1;
      let ids;
      try { ids = decodeURIComponent(escape(atob(m[1]))).split(",").filter(Boolean); } catch { return -1; }
      const existem = new Set(KM.marcadores.map(x => x.id));
      let novos = 0;
      ids.forEach(id => { if (existem.has(id) && !achados.has(id)) { achados.add(id); novos++; } });
      salvar(); avisar(null);
      return novos;
    },
    resumo
  };
})();
