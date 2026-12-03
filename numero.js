/* Número de la revista: numero.html?n=<número>. Las páginas se hojean con turn.js */
(() => {
  "use strict";
  const $id = (s) => document.getElementById(s);
  const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  const n = Number(new URLSearchParams(location.search).get("n"));
  const revistas = window.REVISTAS || [];
  const r = revistas.find((x) => x.n === n) || [...revistas].sort((a, b) => b.n - a.n)[0];
  if (!r) return;

  document.title = `N° ${r.n} · Revista · trasluz`;
  $id("numero").textContent = `N° ${r.n}`;
  $id("fecha").textContent = `${mayuscula(r.mes)} ${r.anio}`;
  $id("paginas").textContent = `${r.paginas} págs.`;

  const fuentes = r.paginasImg && r.paginasImg.length ? r.paginasImg : window.PAGINAS_EJEMPLO || [];
  const $libro = window.jQuery("#libro");
  const libro = $id("libro");

  // Páginas: la primera (tapa) queda sola a la derecha, después de a pares
  fuentes.forEach((src, i) => {
    const p = document.createElement("div");
    p.className = "pagina " + (i % 2 === 0 ? "derecha" : "izquierda");
    const img = document.createElement("img");
    img.src = src;
    img.alt = i === 0 ? `Tapa del número ${r.n}` : `Página ${i}`;
    img.draggable = false;
    p.appendChild(img);
    libro.appendChild(p);
  });

  /* ---------- tamaño ---------- */
  let proporcion = 985 / 1251; // ancho / alto de una página; se corrige con la tapa real
  const modo = () => (window.innerWidth <= 820 ? "single" : "double");

  function medidas() {
    const doble = modo() === "double";
    const flechas = doble ? 2 * (68 + 48) : 2 * 40;
    const margen = window.innerWidth <= 820 ? 32 : 2 * 105;
    const anchoLibre = window.innerWidth - margen - flechas;
    const top = libro.getBoundingClientRect().top + window.scrollY;
    const altoLibre = window.innerHeight - top - 110; // deja lugar para la lupa
    let alto = Math.min(860, Math.max(260, altoLibre));
    let ancho = alto * proporcion;
    const columnas = doble ? 2 : 1;
    if (ancho * columnas > anchoLibre) { ancho = anchoLibre / columnas; alto = ancho / proporcion; }
    return { w: Math.round(ancho * columnas), h: Math.round(alto) };
  }

  /* ---------- turn.js ---------- */
  let iniciado = false;
  function iniciar() {
    const m = medidas();
    $libro.turn({
      width: m.w,
      height: m.h,
      display: modo(),
      page: Math.min(Math.max(1, Number(new URLSearchParams(location.search).get("p")) || 1), fuentes.length),
      acceleration: true,
      gradients: true,
      duration: 900,
      when: { turned: actualizar },
    });
    iniciado = true;
    actualizar();
  }

  function actualizar() {
    if (!iniciado) return;
    const pagina = $libro.turn("page"), total = $libro.turn("pages");
    $id("anterior").disabled = pagina <= 1;
    $id("siguiente").disabled = pagina >= total || ($libro.turn("view") || []).includes(total);
    const vista = visibles();
    $id("posicion").textContent = vista.length
      ? `${vista.map((p) => (p === 1 ? "tapa" : p - 1)).join("–")} / ${total - 1}`
      : "";
  }

  function visibles() {
    return ($libro.turn("view") || []).filter((p) => p > 0);
  }

  // La proporción real sale de la tapa; recién entonces se arma el libro
  const tapa = new Image();
  tapa.onload = () => { if (tapa.naturalWidth) proporcion = tapa.naturalWidth / tapa.naturalHeight; iniciar(); };
  tapa.onerror = iniciar;
  tapa.src = fuentes[0];

  let modoActual = modo();
  let espera = 0;
  window.addEventListener("resize", () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      if (!iniciado) return;
      if (modo() !== modoActual) { modoActual = modo(); $libro.turn("display", modoActual); }
      const m = medidas();
      $libro.turn("size", m.w, m.h);
      actualizar();
    }, 120);
  });

  /* ---------- navegación ---------- */
  $id("anterior").addEventListener("click", () => iniciado && $libro.turn("previous"));
  $id("siguiente").addEventListener("click", () => iniciado && $libro.turn("next"));

  /* ---------- lupa: páginas visibles en grande ---------- */
  const ampliado = $id("ampliado");
  const contenedor = $id("ampliado-paginas");
  function abrir() {
    if (!iniciado) return;
    const paginas = visibles();
    contenedor.innerHTML = "";
    contenedor.classList.toggle("una", paginas.length === 1);
    for (const p of paginas) {
      const img = document.createElement("img");
      img.src = fuentes[p - 1];
      img.alt = p === 1 ? "Tapa" : `Página ${p - 1}`;
      contenedor.appendChild(img);
    }
    ampliado.hidden = false;
    document.body.style.overflow = "hidden";
    $id("cerrar").focus();
  }
  function cerrar() {
    ampliado.hidden = true;
    document.body.style.overflow = "";
    $id("lupa").focus();
  }
  $id("lupa").addEventListener("click", abrir);
  $id("cerrar").addEventListener("click", cerrar);
  ampliado.addEventListener("click", (e) => { if (e.target === ampliado || e.target === contenedor) cerrar(); });

  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select")) return;
    if (!ampliado.hidden) { if (e.key === "Escape") cerrar(); return; }
    if (!iniciado) return;
    if (e.key === "ArrowLeft") $libro.turn("previous");
    if (e.key === "ArrowRight") $libro.turn("next");
  });
})();
