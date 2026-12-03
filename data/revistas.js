/* Números de la revista (compartido por revista.html y numero.html).
   DATOS PROVISORIOS: meses, años y cantidad de páginas son de ejemplo hasta tener los reales.
   "paginasImg" lista las imágenes de cada página en orden (la primera es la tapa).
   "tapa" es la imagen que se ve en la hemeroteca; si falta, se muestra un rectángulo gris.
   Si un número no la tiene, se muestran las páginas de ejemplo de la carpeta img/.
   "obras" son las 8 obras del catálogo que aparecen en ese número (las usa el buscador de la hemeroteca). */
window.PAGINAS_EJEMPLO = ["img/tapa.jpg", "img/pag_1.jpg", "img/pag_2.jpg", "img/pag_3.jpg", "img/pag_4.jpg"];

window.REVISTAS = [
  { n: 1, mes: "enero", anio: 2025, paginas: 22, obras: ["13110","11029","11019","7916","7844","1742","11801","1962"] },
  { n: 2, mes: "marzo", anio: 2025, paginas: 23, obras: ["10255","9852","2007","1747","11949","11646","11058","11563"] },
  { n: 3, mes: "mayo", anio: 2025, paginas: 22, obras: ["9977","11002","13199","8294","11028","12286","11743","11734"] },
  { n: 4, mes: "julio", anio: 2025, paginas: 20, obras: ["11637","2009","11672","11058","2090","8919","10867","11676"] },
  { n: 5, mes: "septiembre", anio: 2025, paginas: 24, obras: ["7658","6099","11005","11018","2778","11002","10860","2007"] },
  { n: 6, mes: "noviembre", anio: 2025, paginas: 22, obras: ["11010","10861","8502","11013","8902","7658","11777","13199"] },
  { n: 7, mes: "enero", anio: 2026, paginas: 25, obras: ["11949","9914","6926","11793-12-12","11747","11604","11708","11609"] },
  { n: 8, mes: "marzo", anio: 2026, paginas: 22, obras: ["11881","11693","7691","11665","1790","8572","1947","7789"] },
  { n: 9, mes: "mayo", anio: 2026, paginas: 20, obras: ["1747","11626","9406","10696","7501","11025","9852","9881"] },
  { n: 10, mes: "julio", anio: 2026, paginas: 24, obras: ["11675","11014","11946","6099","9445","11704","10011","11626"] },
  { n: 11, mes: "septiembre", anio: 2026, paginas: 22, obras: ["6653","11704","13099","8504","7299","11933","11029","9914"] },
  { n: 12, mes: "noviembre", anio: 2026, paginas: 22, tapa: "img/tapa.jpg", paginasImg: window.PAGINAS_EJEMPLO, obras: ["11950","11563","11606","11608","11780","7328","13110","2009"] },
];
