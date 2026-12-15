// Configuração geral do site.
// O mapa de fundo e os locais vêm do "Open GTA 6 Map" (dados abertos, CC BY 4.0) — crédito no rodapé é obrigatório.
// Para atualizar: python ferramentas/copia_mapa_aberto.py (mapa e fotos) e ferramentas/importa_mapa_aberto.py (locais)
window.KM = window.KM || {};
KM.config = {
  nomeSite: "KRAKMAP",
  subtitulo: "Mapa interativo de Leonida",
  canal: "https://www.youtube.com/@KRAKUNO",   // botão do canal no painel e "assistir no canal" nos pontos
  site: "https://krakuno.github.io/mapa/",   // endereço público do mapa (conta única com o Blog do Krakuno)
  // "Sugerir ponto": a sugestão vira uma Issue neste repositório do GitHub; a página de aprovação lê de lá
  sugestoes: { repo: "krakuno/krakuno.github.io" },
  mapa: {
    // cópia própria do mapa aberto (ferramentas/copia_mapa_aberto.py): noite e dia
    fundos: { noite: "mapa/noite/{z}/{z},{y},{x}.webp", dia: "mapa/dia/{z}/{z},{y},{x}.webp" },
    fundoInicial: "noite",
    largura: 1024,      // o mapa aberto mede 1024 x 1024 "unidades" (é nelas que vêm o x e o y dos locais)
    altura: 1024,
    zoomCoord: 0,       // x/y dos locais estão no zoom 0 do mapa aberto
    zoomMinimo: -1,     // deixa afastar um pouco além do zoom 0
    zoomMaximo: 5,      // maior zoom com pedaços próprios do mapa aberto
    zoomExtra: 2,       // quantos níveis a mais deixamos aproximar (o pedaço é 1024 px, continua nítido)
    provisorio: false,
    credito: 'Dados e mapa: <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener">Open GTA 6 Map</a> (fbritoferreira), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, adaptado pelo KRAKMAP · GTA VI © Rockstar Games'
  }
};
