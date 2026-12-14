// Componente da PESQUISA: procura nos marcadores (nome, descrição e categoria), sem ligar para acento/maiúscula.
(function () {
  const MAX_RESULTADOS = 30;
  let aoEscolher = () => {};
  let indice = [];          // { m, cat, texto }
  let campo, lista, limpar;

  const normaliza = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

  function montarIndice() {
    const cats = {};
    KM.grupos.forEach(g => g.categorias.forEach(c => { cats[c.id] = { ...c, grupo: g.nome }; }));
    indice = KM.marcadores.map(m => {
      const cat = cats[m.categoria];
      return { m, cat, texto: normaliza([m.titulo, m.descricao, cat?.nome, cat?.grupo].join(" ")) };
    });
  }

  function procurar(termo) {
    const partes = normaliza(termo).split(/\s+/).filter(Boolean);
    if (!partes.length) return [];
    return indice.filter(item => partes.every(p => item.texto.includes(p)));
  }

  function desenhar() {
    const termo = campo.value;
    limpar.hidden = !termo;
    lista.innerHTML = "";
    if (!termo.trim()) { lista.hidden = true; return; }

    const achados = procurar(termo);
    lista.hidden = false;
    if (!achados.length) {
      lista.innerHTML = `<li class="busca-vazia">Nada encontrado.</li>`;
      return;
    }
    achados.slice(0, MAX_RESULTADOS).forEach(({ m, cat }) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "busca-item";
      b.style.setProperty("--c", cat ? cat.cor : "#888");
      b.innerHTML = `<span class="cat-icone"></span><span class="busca-textos"><span class="busca-nome"></span><span class="busca-cat"></span></span>`;
      b.querySelector(".cat-icone").textContent = cat ? cat.icone : "?";
      b.querySelector(".busca-nome").textContent = m.titulo || "(sem nome)";
      b.querySelector(".busca-cat").textContent = cat ? cat.nome : m.categoria;
      b.addEventListener("click", () => aoEscolher(m));
      li.appendChild(b);
      lista.appendChild(li);
    });
    if (achados.length > MAX_RESULTADOS) {
      lista.insertAdjacentHTML("beforeend",
        `<li class="busca-vazia">Mostrando ${MAX_RESULTADOS} de ${achados.length}. Escreva mais para filtrar.</li>`);
    }
  }

  function zerar() {
    campo.value = "";
    desenhar();
  }

  function iniciar(callbackEscolheu) {
    aoEscolher = callbackEscolheu;
    campo = document.getElementById("busca");
    lista = document.getElementById("busca-resultados");
    limpar = document.getElementById("btn-limpar-busca");
    montarIndice();
    campo.addEventListener("input", desenhar);
    campo.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { zerar(); campo.blur(); e.stopPropagation(); }
      if (e.key === "Enter") lista.querySelector(".busca-item")?.click();
    });
    limpar.addEventListener("click", () => { zerar(); campo.focus(); });
  }

  KM.busca = { iniciar, zerar, temTexto: () => !!campo?.value.trim() };
})();
