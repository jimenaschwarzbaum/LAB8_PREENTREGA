/* Archivo en reserva — mapa de obras del MNBA según su ubicación actual */
(() => {
  "use strict";

  const OBRAS = window.OBRAS || [];
  const MAPA = window.MAPA || { costa: [], islas: [], barrios: [] };
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s) => document.querySelector(s);

  // Límites geográficos de "Buenos Aires" (lo que se considera dentro del mapa)
  const BBOX = { minLat: -34.78, maxLat: -34.42, minLng: -58.62, maxLng: -58.18 };
  const enMapa = (lat, lng) =>
    lat >= BBOX.minLat && lat <= BBOX.maxLat && lng >= BBOX.minLng && lng <= BBOX.maxLng;

  const MNBA = { nombre: "MNBA", lat: -34.5839, lng: -58.3929 };
  const R_OBRA = 6.5;      // radio de cada punto
  const ESPACIADO = 6.4;   // separación de la espiral

  /* ---------- utilidades ---------- */
  const norm = (s) =>
    String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const nombreLugar = (s) => String(s).split(" · ")[0].replace(/, Buenos Aires$/, "").replace(/, Argentina$/, "");

  /* ---------- proyección (Mercator) + vista ---------- */
  const merc = (lng, lat) => [
    (lng * Math.PI) / 180,
    -Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
  ];
  const vista = { k: 1, x: 0, y: 0 };
  let vistaInicial = null;
  const proyectar = (lng, lat) => {
    const [mx, my] = merc(lng, lat);
    return [mx * vista.k + vista.x, my * vista.k + vista.y];
  };

  /* ---------- preparar obras ---------- */
  const sedes = new Map(); // nombre -> {nombre, lat, lng, obras: []}
  const sede = (nombre, lat, lng) => {
    if (!sedes.has(nombre)) sedes.set(nombre, { nombre, lat, lng, obras: [] });
    return sedes.get(nombre);
  };
  sede(MNBA.nombre, MNBA.lat, MNBA.lng);

  for (const o of OBRAS) {
    o.tags = Array.isArray(o.Tags_Relacion) ? o.Tags_Relacion : [];
    o.eventos = Array.isArray(o.Eventos) ? o.Eventos : [];
    // Ubicación actual: préstamo vigente si lo hay; si no, el MNBA
    let actual = sedes.get(MNBA.nombre);
    if (o.Prestamo_Vigente_MNBA) {
      const ev = [...o.eventos].reverse().find((e) => e.Tipo_Evento === "Préstamo vigente");
      if (ev) actual = sede(o.Prestamo_Vigente_MNBA, ev.Hasta_Lat, ev.Hasta_Lng);
    }
    o.sede = actual;
    actual.obras.push(o);
    o.texto = norm(
      [o.Titulo, o.Autor_Display, o.Autor, o.Tecnica, o.Estilo, o.Genero, o.Clasificacion_Disciplina,
        o.Lugar_Origen, o.Pais_Origen, o.Nro_Inventario, o.Descripcion_Obra, o.tags.join(" ")].join(" ")
    );
    o.tagsNorm = o.tags.map(norm);
  }
  for (const s of sedes.values()) s.dentro = enMapa(s.lat, s.lng);

  // Otras sedes de Buenos Aires que aparecen en los recorridos (préstamos temporales)
  const otrasSedes = new Map();
  for (const o of OBRAS)
    for (const e of o.eventos) {
      if (!/Préstamo/.test(e.Tipo_Evento)) continue;
      const n = nombreLugar(e.Hasta);
      if (/^MNBA/.test(n) || sedes.has(n) || sedes.has(e.Hasta)) continue;
      if (enMapa(e.Hasta_Lat, e.Hasta_Lng) && !otrasSedes.has(n))
        otrasSedes.set(n, { nombre: n, lat: e.Hasta_Lat, lng: e.Hasta_Lng });
    }

  /* ---------- filtros: opciones ---------- */
  const anios = OBRAS.map((o) => o.Anio).filter((a) => a != null);
  const RANGO_MIN = Math.floor(Math.min(...anios) / 10) * 10;
  const RANGO_MAX = 2026;

  const estado = {
    q: "", periodo: "", museo: "", objeto: "", autor: "",
    desde: RANGO_MIN, hasta: RANGO_MAX, keywords: [], seleccion: null,
  };

  const llenarSelect = (sel, grupos) => {
    sel.innerHTML = '<option value="">---</option>';
    for (const g of grupos) {
      const destino = g.label ? sel.appendChild(Object.assign(document.createElement("optgroup"), { label: g.label })) : sel;
      for (const [valor, texto] of g.opciones) {
        destino.appendChild(Object.assign(document.createElement("option"), { value: valor, textContent: texto }));
      }
    }
  };
  const contar = (fn) => {
    const m = new Map();
    for (const o of OBRAS) { const k = fn(o); if (k) m.set(k, (m.get(k) || 0) + 1); }
    return m;
  };

  // Revista n° — todavía no filtra: los datos aún no tienen el número de revista
  llenarSelect($("#f-revista"), [{ opciones: [["1", "Revista n° 1"]] }]);

  // Museo (ubicación actual)
  llenarSelect($("#f-museo"), [{ opciones: [...sedes.values()].sort((a, b) => b.obras.length - a.obras.length).map((s) => [s.nombre, `${s.nombre} (${s.obras.length})`]) }]);

  // Objeto: disciplina + técnica
  const disciplinas = [...contar((o) => o.Clasificacion_Disciplina)].sort((a, b) => b[1] - a[1]);
  llenarSelect($("#f-objeto"), [
    { label: "Disciplina", opciones: disciplinas.map(([d, n]) => ["d:" + d, `${d} (${n})`]) },
    ...disciplinas.map(([d]) => ({
      label: "Técnica · " + d,
      opciones: [...contar((o) => (o.Clasificacion_Disciplina === d ? o.Tecnica : null))]
        .sort((a, b) => b[1] - a[1]).map(([t, n]) => ["t:" + t, `${t} (${n})`]),
    })),
  ]);

  // Autor (ordenado por apellido)
  const autores = new Map();
  for (const o of OBRAS) if (o.Autor) autores.set(o.Autor, o.Autor_Display || o.Autor);
  llenarSelect($("#f-autor"), [{
    opciones: [...autores].sort((a, b) => a[0].localeCompare(b[0], "es")).map(([a, d]) => [a, d]),
  }]);

  /* ---------- filtrado ---------- */
  const pasa = (o) => {
    if (estado.periodo && o.Periodo_MNBA !== estado.periodo) return false;
    if (estado.museo && o.sede.nombre !== estado.museo) return false;
    if (estado.autor && o.Autor !== estado.autor) return false;
    if (estado.objeto) {
      const [tipo, v] = [estado.objeto.slice(0, 1), estado.objeto.slice(2)];
      if (tipo === "d" && o.Clasificacion_Disciplina !== v) return false;
      if (tipo === "t" && o.Tecnica !== v) return false;
    }
    if (o.Anio != null && (o.Anio < estado.desde || o.Anio > estado.hasta)) return false;
    const q = norm(estado.q).trim();
    if (q && !q.split(/\s+/).every((p) => o.texto.includes(p))) return false;
    for (const k of estado.keywords) {
      const nk = norm(k);
      if (!o.tagsNorm.includes(nk) && !o.texto.includes(nk)) return false;
    }
    return true;
  };

  /* ---------- SVG ---------- */
  const svg = $("#svg");
  const capaBarrios = $("#capa-barrios");
  const capaObras = $("#capa-obras");
  const capaSedes = $("#capa-sedes");
  const capaEtiquetas = $("#capa-etiquetas");
  const capaRecorrido = $("#capa-recorrido");
  const tooltip = $("#tooltip");

  const barriosPaths = MAPA.barrios.flatMap((b) => b.rings.map((r) => ({ ring: r, el: el("path", {}, capaBarrios) })));

  const linea = (coords, cerrar) => {
    let d = "";
    for (let i = 0; i < coords.length; i++) {
      const [x, y] = proyectar(coords[i][0], coords[i][1]);
      d += (i ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1);
    }
    return cerrar ? d + "Z" : d;
  };

  // Puntos de obras
  for (const o of OBRAS) {
    const c = el("circle", { r: R_OBRA, class: "obra", tabindex: "-1" }, capaObras);
    c.addEventListener("pointerenter", (ev) => mostrarTooltip(o, ev));
    c.addEventListener("pointermove", (ev) => moverTooltip(ev));
    c.addEventListener("pointerleave", () => (tooltip.hidden = true));
    c.addEventListener("click", (ev) => { ev.stopPropagation(); seleccionar(o); });
    o.el = c;
    o.offset = [0, 0];
  }

  // Marcadores de sedes
  const marcadores = [];
  for (const s of [...sedes.values()].filter((s) => s.dentro)) {
    marcadores.push({ s, c: el("circle", { r: 7, class: "sede" }, capaSedes), t: el("text", { class: "etiqueta" }, capaEtiquetas), principal: true });
  }
  for (const s of otrasSedes.values()) {
    marcadores.push({ s, c: el("circle", { r: 5, class: "sede vacia" }, capaSedes), t: el("text", { class: "etiqueta" }, capaEtiquetas), principal: false });
  }

  /* ---------- layout de cada cúmulo (espiral) ---------- */
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const visibles = () => OBRAS.filter((o) => o.visible);

  function calcularOffsets() {
    for (const s of sedes.values()) {
      const vis = s.obras.filter((o) => o.visible).sort((a, b) => (a.Anio ?? 0) - (b.Anio ?? 0));
      vis.forEach((o, i) => {
        const r = ESPACIADO * Math.sqrt(i + 3.5);
        const a = (i + 3.5) * GOLDEN;
        o.offset = [r * Math.cos(a), r * Math.sin(a)];
      });
      s.radio = vis.length ? ESPACIADO * Math.sqrt(vis.length + 3.5) + R_OBRA : 8;
      s.visibles = vis.length;
    }
  }

  /* ---------- render ---------- */
  function renderMapa() {
    for (const b of barriosPaths) b.el.setAttribute("d", linea(b.ring, true));
    const costa = MAPA.costa[0] || [];
    $("#costa").setAttribute("d", linea(costa) + MAPA.islas.map((r) => linea(r, true)).join(""));
    // Río: la costa (SE → NO) se prolonga aprox. hacia Tigre y Quilmes y se cierra por el este
    const extra = [
      [-58.53, -34.45], [-58.58, -34.40], [-58.58, -33.9], [-57.4, -33.9],
      [-57.4, -34.95], [-57.9, -34.86], [-58.12, -34.76],
    ];
    $("#rio").setAttribute("d", linea(costa.concat(extra), true));
  }

  function renderPuntos() {
    for (const o of OBRAS) {
      if (!o.sede.dentro) { o.el.classList.add("oculta"); continue; }
      const [x, y] = proyectar(o.sede.lng, o.sede.lat);
      o.el.style.transform = `translate(${x + o.offset[0]}px, ${y + o.offset[1]}px)`;
      o.el.classList.toggle("oculta", !o.visible);
      o.el.classList.toggle("activa", estado.seleccion === o);
    }
    for (const m of marcadores) {
      const [x, y] = proyectar(m.s.lng, m.s.lat);
      m.c.setAttribute("cx", x); m.c.setAttribute("cy", y);
      const dx = m.principal ? Math.max(m.s.radio || 8, 9) + 6 : 9;
      m.t.setAttribute("x", x + dx); m.t.setAttribute("y", y + 4);
      m.t.textContent = m.principal ? `${m.s.nombre} · ${m.s.visibles}` : m.s.nombre;
      m.c.classList.toggle("vacia", !m.principal || !m.s.visibles);
    }
    renderRecorrido();
    ubicarPop();
  }

  function render() { renderMapa(); renderPuntos(); }

  /* ---------- recorrido de la obra seleccionada ---------- */
  function puntoLimitado(lng, lat) {
    // Evita coordenadas gigantes cuando el lugar está en otro continente
    let [x, y] = proyectar(lng, lat);
    const cx = svg.clientWidth / 2, cy = svg.clientHeight / 2;
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), L = 4000;
    if (d > L) { x = cx + (dx / d) * L; y = cy + (dy / d) * L; }
    return [x, y];
  }

  function paradasDe(o) {
    const lista = [];
    const agregar = (nombre, lat, lng) => {
      if (lat == null || lng == null) return;
      const ult = lista[lista.length - 1];
      if (ult && Math.abs(ult.lat - lat) < 1e-4 && Math.abs(ult.lng - lng) < 1e-4) return;
      lista.push({ nombre: nombreLugar(nombre), lat, lng });
    };
    for (const e of o.eventos) { agregar(e.Desde, e.Desde_Lat, e.Desde_Lng); agregar(e.Hasta, e.Hasta_Lat, e.Hasta_Lng); }
    // Termina en la ubicación actual
    agregar(o.sede.nombre, o.sede.lat, o.sede.lng);
    return lista;
  }

  function renderRecorrido() {
    capaRecorrido.innerHTML = "";
    const o = estado.seleccion;
    if (!o) return;
    const ps = paradasDe(o);
    for (let i = 1; i < ps.length; i++) {
      const a = ps[i - 1], b = ps[i];
      const [x1, y1] = puntoLimitado(a.lng, a.lat), [x2, y2] = puntoLimitado(b.lng, b.lat);
      const lejos = !enMapa(a.lat, a.lng) || !enMapa(b.lat, b.lng);
      el("path", { d: `M${x1},${y1}L${x2},${y2}`, class: "tramo" + (lejos ? " lejos" : "") }, capaRecorrido);
    }
    if (o.sede.dentro) {
      const [sx, sy] = proyectar(o.sede.lng, o.sede.lat);
      el("path", { d: `M${sx},${sy}l${o.offset[0]},${o.offset[1]}`, class: "tramo" }, capaRecorrido);
    }
    const vistos = new Set();
    for (const p of ps) {
      if (!enMapa(p.lat, p.lng)) continue;
      const k = p.lat.toFixed(4) + p.lng.toFixed(4);
      if (vistos.has(k)) continue;
      vistos.add(k);
      const [x, y] = proyectar(p.lng, p.lat);
      el("circle", { cx: x, cy: y, r: 7, class: "parada" }, capaRecorrido);
      const esSede = [...sedes.values(), ...otrasSedes.values()].some((s) => Math.abs(s.lat - p.lat) < 1e-4 && Math.abs(s.lng - p.lng) < 1e-4);
      if (!esSede) {
        const t = el("text", { x: x + 11, y: y + 4, class: "etiqueta" }, capaRecorrido);
        t.textContent = p.nombre;
      }
    }
    // La obra seleccionada, por encima de las líneas
    if (o.sede.dentro) {
      const [sx, sy] = proyectar(o.sede.lng, o.sede.lat);
      el("circle", { cx: sx + o.offset[0], cy: sy + o.offset[1], r: R_OBRA + 1, class: "obra activa", style: "pointer-events:none" }, capaRecorrido);
    }
  }

  /* ---------- tooltip ---------- */
  function mostrarTooltip(o, ev) {
    tooltip.innerHTML = `<strong>${esc(o.Titulo)}</strong><span>${esc(o.Autor_Display)}${o.Anio ? " · " + o.Anio : ""}</span>`;
    tooltip.hidden = false;
    moverTooltip(ev);
  }
  function moverTooltip(ev) {
    const w = tooltip.offsetWidth, h = tooltip.offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + w > window.innerWidth - 8) x = ev.clientX - w - 14;
    if (y + h > window.innerHeight - 8) y = ev.clientY - h - 14;
    tooltip.style.left = x + "px"; tooltip.style.top = y + "px";
  }

  /* ---------- tarjeta mínima de la obra seleccionada ---------- */
  const pop = $("#pop");
  function seleccionar(o) {
    estado.seleccion = o;
    try { history.replaceState(null, "", o ? "#obra=" + o.Nro_Inventario : location.pathname + location.search); } catch (_) {}
    if (!o) { pop.hidden = true; pop.innerHTML = ""; renderPuntos(); return; }
    const url = "obra.html?id=" + encodeURIComponent(o.Nro_Inventario);
    pop.innerHTML = `
      <button class="cerrar" aria-label="Cerrar"><svg class="icono-cruz" viewBox="0 0 20 18" aria-hidden="true"><path d="M0.00195306 15.9766C3.1159 15.9764 5.2835 14.0147 6.7334 11.8584C7.4064 10.8575 7.89666 9.84959 8.22949 9.05859C7.85613 8.24765 7.30276 7.18718 6.56445 6.13379C5.02841 3.94223 2.85741 2 0.0166011 2L0.016601 6.1844e-07C3.84946 4.96607e-07 6.54255 2.61765 8.20215 4.98535C8.81546 5.8604 9.30936 6.7328 9.69043 7.48633C10.039 6.7355 10.498 5.87055 11.082 5.00195C12.6978 2.599 15.3937 0.000120293 19.4727 0L19.4727 2C16.3587 2.00012 14.1911 3.9619 12.7412 6.11816C12.0681 7.1193 11.5789 8.12788 11.2461 8.91895C11.6194 9.72974 12.1722 10.7899 12.9102 11.8428C14.4462 14.0343 16.6172 15.9766 19.458 15.9766L19.458 17.9766C15.6251 17.9766 12.9321 15.3589 11.2725 12.9912C10.6591 12.1162 10.1652 11.2438 9.78418 10.4902C9.43565 11.2411 8.97664 12.106 8.39258 12.9746C6.77678 15.3776 4.08086 17.9764 0.00195312 17.9766L0.00195306 15.9766Z"/></svg></button>
      <a class="pop-img" href="${url}">
        <img alt="${esc(o.Titulo)}">
        <span class="pop-ver">Ver ficha técnica →</span>
      </a>
      <h3>${esc(o.Titulo)}</h3>
      <p>${esc(o.Autor_Display)}${o.Anio ? " · " + esc(o.Anio) : ""}</p>
    `;
    // Imagen: primero local (img/), si no la del MNBA; si ninguna carga, queda el recuadro con el enlace
    const img = pop.querySelector("img");
    const fuentes = [o.Archivo_Imagen, o.URL_Imagen].filter(Boolean);
    const probar = () => { const f = fuentes.shift(); if (f) img.src = f; else { img.remove(); pop.querySelector(".pop-img").classList.add("sin-imagen"); } };
    img.addEventListener("error", probar);
    img.addEventListener("load", ubicarPop);
    probar();
    pop.querySelector(".cerrar").addEventListener("click", () => seleccionar(null));
    pop.hidden = false;
    renderPuntos();
  }

  function ubicarPop() {
    const o = estado.seleccion;
    if (!o || pop.hidden) return;
    const W = svg.clientWidth, H = svg.clientHeight;
    const limiteDerecho = W > 760 ? W - 354 - 24 - 16 : W - 16;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    let x, y;
    if (o.sede.dentro) {
      const [sx, sy] = proyectar(o.sede.lng, o.sede.lat);
      // Al costado del cúmulo, para no taparlo
      const py = sy + o.offset[1], borde = (o.sede.radio || 10) + 14;
      x = sx + borde + 115; y = py - h / 2; // deja libre la etiqueta de la sede
      if (x + w > limiteDerecho) x = sx - borde - w;
    } else {
      const caja = $("#fuera").getBoundingClientRect();
      x = 16; y = caja.top - svg.getBoundingClientRect().top - h - 10;
    }
    pop.style.left = Math.max(16, Math.min(x, limiteDerecho - w)) + "px";
    pop.style.top = Math.max(16, Math.min(y, H - h - 16)) + "px";
  }

  /* ---------- fuera del mapa ---------- */
  function renderFuera() {
    const fuera = OBRAS.filter((o) => !o.sede.dentro && o.visible);
    $("#fuera").hidden = !fuera.length;
    const ul = $("#fuera-lista");
    ul.innerHTML = "";
    for (const o of fuera) {
      const li = document.createElement("li");
      li.textContent = `${o.sede.nombre} — ${o.Titulo}`;
      li.addEventListener("click", () => seleccionar(o));
      ul.appendChild(li);
    }
  }

  /* ---------- aplicar filtros ---------- */
  function aplicar() {
    for (const o of OBRAS) o.visible = pasa(o);
    if (estado.seleccion && !estado.seleccion.visible) seleccionar(null);
    calcularOffsets();
    renderPuntos();
    renderFuera();
    const n = visibles().length;
    $("#contador").textContent = `${n} de ${OBRAS.length} obras`;
    renderChips();
    actualizarGrilla();
    actualizarLinea();
  }

  /* ---------- controles ---------- */
  const busqueda = $("#busqueda");
  // El buscador de la barra superior usa la misma búsqueda del panel
  $("#buscar-nav").addEventListener("submit", (e) => {
    e.preventDefault();
    const campo = e.target.elements.q;
    busqueda.value = campo.value; estado.q = campo.value; campo.value = "";
    aplicar();
  });
  busqueda.addEventListener("input", () => { estado.q = busqueda.value; aplicar(); });
  busqueda.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && busqueda.value.trim()) {
      agregarKeyword(busqueda.value.trim());
      busqueda.value = ""; estado.q = ""; aplicar();
    }
  });

  for (const [id, clave] of [["#f-museo", "museo"], ["#f-objeto", "objeto"], ["#f-autor", "autor"]]) {
    $(id).addEventListener("change", (e) => { estado[clave] = e.target.value; aplicar(); });
  }

  const rMin = $("#rango-min"), rMax = $("#rango-max");
  for (const r of [rMin, rMax]) Object.assign(r, { min: RANGO_MIN, max: RANGO_MAX, step: 1 });
  rMin.value = RANGO_MIN; rMax.value = RANGO_MAX;
  function pintarRango() {
    const a = +rMin.value, b = +rMax.value, t = RANGO_MAX - RANGO_MIN;
    const sel = $("#rango-sel");
    sel.style.left = ((a - RANGO_MIN) / t) * 100 + "%";
    sel.style.width = ((b - a) / t) * 100 + "%";
    $("#rango-min-txt").textContent = a;
    $("#rango-max-txt").textContent = b;
  }
  rMin.addEventListener("input", () => {
    if (+rMin.value > +rMax.value) rMin.value = rMax.value;
    estado.desde = +rMin.value; pintarRango(); aplicar();
  });
  rMax.addEventListener("input", () => {
    if (+rMax.value < +rMin.value) rMax.value = rMin.value;
    estado.hasta = +rMax.value; pintarRango(); aplicar();
  });
  // Cuando ambos tiradores se tocan, el que queda arriba es el que puede moverse
  rMin.addEventListener("pointerdown", () => { rMin.style.zIndex = 2; rMax.style.zIndex = 1; });
  rMax.addEventListener("pointerdown", () => { rMax.style.zIndex = 2; rMin.style.zIndex = 1; });
  pintarRango();

  function agregarKeyword(k) {
    if (!estado.keywords.some((x) => norm(x) === norm(k))) estado.keywords.push(k);
    aplicar();
  }
  function renderChips() {
    const cont = $("#chips");
    cont.innerHTML = "";
    for (const k of estado.keywords) {
      const b = document.createElement("button");
      b.className = "chip"; b.type = "button"; b.textContent = k;
      b.setAttribute("aria-label", `Quitar keyword ${k}`);
      b.addEventListener("click", () => { estado.keywords = estado.keywords.filter((x) => x !== k); aplicar(); });
      cont.appendChild(b);
    }
  }

  $("#limpiar").addEventListener("click", () => {
    Object.assign(estado, { q: "", periodo: "", museo: "", objeto: "", autor: "", desde: RANGO_MIN, hasta: RANGO_MAX, keywords: [] });
    busqueda.value = "";
    for (const id of ["#f-revista", "#f-museo", "#f-objeto", "#f-autor"]) $(id).value = "";
    rMin.value = RANGO_MIN; rMax.value = RANGO_MAX; pintarRango();
    aplicar();
  });

  // Panel plegable en móvil
  const panel = $("#panel");
  const toggle = $("#panel-toggle");
  toggle.addEventListener("click", () => {
    const cerrado = panel.classList.toggle("cerrado");
    toggle.setAttribute("aria-expanded", String(!cerrado));
  });
  function abrirPanel() { panel.classList.remove("cerrado"); toggle.setAttribute("aria-expanded", "true"); }

  /* ---------- zoom y arrastre ---------- */
  let frame = 0;
  function programarRender() {
    svg.classList.add("sin-transicion");
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0; render();
      requestAnimationFrame(() => svg.classList.remove("sin-transicion"));
    });
  }
  function zoomEn(px, py, factor) {
    const k = Math.min(Math.max(vista.k * factor, vistaInicial.k * 0.35), vistaInicial.k * 12);
    const f = k / vista.k;
    vista.x = px - (px - vista.x) * f;
    vista.y = py - (py - vista.y) * f;
    vista.k = k;
    programarRender();
  }
  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    zoomEn(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });

  const punteros = new Map();
  let movido = 0, distPinch = 0;
  svg.addEventListener("pointerdown", (e) => {
    if (e.target.classList.contains("obra")) return;
    svg.setPointerCapture(e.pointerId);
    punteros.set(e.pointerId, [e.clientX, e.clientY]);
    movido = 0;
    if (punteros.size === 2) { const [a, b] = [...punteros.values()]; distPinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    svg.classList.add("arrastrando");
  });
  svg.addEventListener("pointermove", (e) => {
    if (!punteros.has(e.pointerId)) return;
    const prev = punteros.get(e.pointerId);
    punteros.set(e.pointerId, [e.clientX, e.clientY]);
    if (punteros.size === 1) {
      vista.x += e.clientX - prev[0]; vista.y += e.clientY - prev[1];
      movido += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]);
      programarRender();
    } else if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const r = svg.getBoundingClientRect();
      if (distPinch) zoomEn((a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, d / distPinch);
      distPinch = d; movido += 10;
    }
  });
  const soltar = (e) => {
    if (!punteros.has(e.pointerId)) return;
    punteros.delete(e.pointerId);
    if (!punteros.size) {
      svg.classList.remove("arrastrando");
      if (movido < 4 && e.type === "pointerup") seleccionar(null);
    }
  };
  svg.addEventListener("pointerup", soltar);
  svg.addEventListener("pointercancel", soltar);

  const centro = () => [svg.clientWidth / 2, svg.clientHeight / 2];
  $("#zoom-mas").addEventListener("click", () => zoomEn(...centro(), 1.5));
  $("#zoom-menos").addEventListener("click", () => zoomEn(...centro(), 1 / 1.5));
  $("#zoom-reset").addEventListener("click", () => { encuadrar(); render(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") seleccionar(null); });

  /* ---------- encuadre inicial ---------- */
  function encuadrar() {
    const W = svg.clientWidth, H = svg.clientHeight;
    const movil = W <= 760;
    const panelW = movil ? 0 : 354 + 24 + 40;
    const area = { x0: 70, y0: 50, x1: W - panelW - 40, y1: movil ? H * 0.55 : H - 50 };
    const puntos = [...[...sedes.values()].filter((s) => s.dentro), ...otrasSedes.values()].map((s) => merc(s.lng, s.lat));
    const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const margen = 120; // espacio para los cúmulos
    const k = Math.min(
      (area.x1 - area.x0 - margen * 2) / Math.max(maxX - minX, 1e-6),
      (area.y1 - area.y0 - margen * 2) / Math.max(maxY - minY, 1e-6)
    );
    vista.k = k;
    vista.x = (area.x0 + area.x1) / 2 - ((minX + maxX) / 2) * k;
    vista.y = (area.y0 + area.y1) / 2 - ((minY + maxY) / 2) * k;
    vistaInicial = { ...vista };
  }

  let anchoPrevio = 0;
  window.addEventListener("resize", () => {
    const W = svg.clientWidth;
    if (Math.abs(W - anchoPrevio) > 120) { anchoPrevio = W; encuadrar(); }
    programarRender();
  });

  /* ---------- vista en grilla ---------- */
  const lista = $("#grilla-lista");
  const cartas = new Map(); // obra -> <li>
  for (const o of OBRAS) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.className = "carta";
    a.href = "obra.html?id=" + encodeURIComponent(o.Nro_Inventario);
    const caja = document.createElement("div");
    caja.className = "carta-img";
    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = "";
    const fuentes = [o.Archivo_Imagen, o.URL_Imagen].filter(Boolean);
    const probar = () => {
      const f = fuentes.shift();
      if (f) img.src = f;
      else { img.remove(); caja.classList.add("sin-imagen"); caja.dataset.inv = "inv. " + o.Nro_Inventario; }
    };
    img.addEventListener("error", probar);
    probar();
    const ver = document.createElement("span");
    ver.className = "carta-ver";
    ver.textContent = "Ver ficha técnica →";
    caja.append(img, ver);
    const h = document.createElement("h3");
    h.textContent = o.Titulo;
    const autor = document.createElement("p");
    autor.className = "carta-autor";
    autor.textContent = o.Autor_Display || o.Autor || "";
    const meta = document.createElement("p");
    meta.className = "carta-meta";
    meta.textContent = [o.Anio, o.Clasificacion_Disciplina].filter(Boolean).join(" · ");
    a.append(caja, h, autor, meta);
    li.appendChild(a);
    cartas.set(o, li);
  }

  const ORDENES = {
    "anio-asc": (a, b) => (a.Anio ?? 9999) - (b.Anio ?? 9999),
    "anio-desc": (a, b) => (b.Anio ?? -1) - (a.Anio ?? -1),
    titulo: (a, b) => String(a.Titulo).localeCompare(String(b.Titulo), "es"),
    autor: (a, b) => String(a.Autor).localeCompare(String(b.Autor), "es"),
  };
  function ordenarGrilla() {
    const orden = ORDENES[$("#orden").value] || ORDENES["anio-asc"];
    const frag = document.createDocumentFragment();
    for (const o of [...OBRAS].sort(orden)) frag.appendChild(cartas.get(o));
    lista.appendChild(frag);
  }
  function actualizarGrilla() {
    let n = 0;
    for (const [o, li] of cartas) { li.hidden = !o.visible; if (o.visible) n++; }
    $("#grilla-contador").textContent = `${n} ${n === 1 ? "obra" : "obras"}`;
    $("#grilla-vacia").hidden = n > 0;
  }
  $("#orden").addEventListener("change", ordenarGrilla);
  ordenarGrilla();

  /* ---------- vista línea de tiempo ---------- */
  const seccionLinea = $("#linea");
  const capaFotos = $("#linea-fotos");
  const capaMarcas = $("#linea-marcas");
  const fichaLinea = $("#linea-ficha");
  const RANGO_VISIBLE = 12; // obras a cada lado que se dibujan
  const tiempo = { orden: [], foco: 0 };
  const hitos = new Map(); // obra -> {foto, img, marca, fuentes, cargada}

  for (const o of OBRAS) {
    const foto = document.createElement("a");
    foto.className = "hito";
    foto.href = "obra.html?id=" + encodeURIComponent(o.Nro_Inventario);
    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    const ver = document.createElement("span");
    ver.className = "carta-ver";
    ver.textContent = "Ver ficha técnica →";
    foto.append(img, ver);
    const fuentes = [o.Archivo_Imagen, o.URL_Imagen].filter(Boolean);
    img.addEventListener("error", () => { const f = fuentes.shift(); if (f) img.src = f; else img.remove(); });
    img.addEventListener("load", () => {
      const h = hitos.get(o);
      h.ratio = img.naturalWidth / img.naturalHeight;
      if (tiempo.orden[tiempo.foco] === o) componerLinea();
    });
    foto.addEventListener("click", (e) => {
      // Las obras laterales solo se enfocan; la del centro abre su ficha
      if (arrastreLinea.movido || tiempo.orden[tiempo.foco] !== o) {
        e.preventDefault();
        if (!arrastreLinea.movido) enfocar(tiempo.orden.indexOf(o));
      }
    });
    const marca = document.createElement("div");
    marca.className = "marca";
    const anio = document.createElement("span");
    anio.className = "marca-anio";
    anio.textContent = o.Anio ?? "s/f";
    marca.appendChild(anio);
    capaFotos.appendChild(foto);
    capaMarcas.appendChild(marca);
    hitos.set(o, { foto, img, marca, fuentes, cargada: false });
  }

  function actualizarLinea() {
    const actual = tiempo.orden[tiempo.foco];
    tiempo.orden = OBRAS.filter((o) => o.visible).sort((a, b) => (a.Anio ?? 9999) - (b.Anio ?? 9999) || String(a.Titulo).localeCompare(String(b.Titulo), "es"));
    let i = actual ? tiempo.orden.indexOf(actual) : -1;
    if (i < 0 && actual && actual.Anio != null) {
      // la obra en foco quedó filtrada: ir a la más cercana en el tiempo
      let mejor = Infinity;
      tiempo.orden.forEach((o, j) => { const dif = Math.abs((o.Anio ?? 9999) - actual.Anio); if (dif < mejor) { mejor = dif; i = j; } });
    }
    tiempo.foco = Math.max(0, i < 0 ? Math.floor(tiempo.orden.length / 2) : i);
    componerLinea();
  }

  function enfocar(i) {
    if (!tiempo.orden.length) return;
    tiempo.foco = Math.max(0, Math.min(tiempo.orden.length - 1, i));
    componerLinea();
  }

  function componerLinea() {
    const W = seccionLinea.clientWidth, H = seccionLinea.clientHeight;
    if (!W || !H) return;
    const movil = W <= 760;
    const cx = movil ? W / 2 : (W - 354 - 24) / 2;
    const ejeY = Math.round(H * (movil ? 0.42 : 0.5));
    const altoMax = Math.max(200, Math.min(560, H * 0.55, 1.25 * H - 450));
    // El marco central toma la proporción de la obra en foco
    const foco = tiempo.orden[tiempo.foco];
    const ratio = Math.max(0.5, Math.min(2, (foco && hitos.get(foco).ratio) || 0.82));
    const MARGEN = 40; // padding del marco (20 + 20)
    const anchoMax = Math.min(movil ? W - 32 : cx * 2 * 0.55, 760);
    let ancho = altoMax * ratio + MARGEN, alto = altoMax + MARGEN;
    if (ancho > anchoMax) { ancho = anchoMax; alto = (ancho - MARGEN) / ratio + MARGEN; }
    ancho = Math.max(ancho, Math.min(anchoMax, 300));
    const paso = Math.max(70, Math.min(150, W / 11));
    const hueco = ancho / 2 + paso;
    const escala = paso / 150;

    $("#linea-eje").style.top = ejeY + "px";
    seccionLinea.style.clipPath = movil ? "none" : `inset(0 ${354 + 24}px 0 0)`;
    const vacia = !tiempo.orden.length;
    $("#linea-vacia").hidden = !vacia;
    fichaLinea.hidden = vacia;

    const enLinea = new Set(tiempo.orden);
    for (const [o, h] of hitos) {
      if (!enLinea.has(o)) { h.foto.classList.add("fuera"); h.marca.classList.add("fuera"); }
    }
    tiempo.orden.forEach((o, i) => {
      const h = hitos.get(o);
      const d = i - tiempo.foco, dist = Math.abs(d);
      const fuera = dist > RANGO_VISIBLE;
      h.foto.classList.toggle("fuera", fuera);
      h.marca.classList.toggle("fuera", fuera);
      h.foto.classList.toggle("centro", d === 0);
      h.foto.tabIndex = d === 0 ? 0 : -1;
      const x = d === 0 ? cx : cx + Math.sign(d) * (hueco + (dist - 1) * paso);
      h.marca.style.left = x + "px";
      h.marca.classList.toggle("centro", d === 0);
      if (fuera) { h.foto.style.left = (d < 0 ? -300 : W + 300) + "px"; return; }
      if (!h.cargada) { h.cargada = true; const f = h.fuentes.shift(); if (f) h.img.src = f; }
      const s = h.foto.style;
      if (d === 0) {
        Object.assign(s, { left: cx - ancho / 2 + "px", top: ejeY - alto * 0.6 + "px", width: ancho + "px", height: alto + "px", transform: "none", opacity: 1, zIndex: 50 });
      } else {
        const w = 150 * escala, hh = 115 * escala;
        Object.assign(s, {
          left: x - w / 2 + "px", top: ejeY - hh / 2 + 12 * escala + "px", width: w + "px", height: hh + "px",
          transform: `rotate(${-13 + ((i * 7) % 5) - 2}deg)`,
          opacity: Math.max(0.15, 0.72 - dist * 0.08),
          zIndex: 40 - dist,
        });
      }
    });

    const o = tiempo.orden[tiempo.foco];
    if (o) {
      Object.assign(fichaLinea.style, { left: cx - ancho / 2 + "px", top: ejeY - alto * 0.6 + alto + "px", width: ancho + "px" });
      fichaLinea.href = "obra.html?id=" + encodeURIComponent(o.Nro_Inventario);
      $("#linea-titulo").textContent = o.Titulo;
      $("#linea-autor").textContent = o.Autor || o.Autor_Display || "";
      $("#linea-anio").textContent = o.Anio ?? "";
    }
    $("#linea-pos").textContent = vacia ? "" : `${tiempo.foco + 1} / ${tiempo.orden.length}`;
    $("#linea-prev").disabled = tiempo.foco <= 0;
    $("#linea-next").disabled = tiempo.foco >= tiempo.orden.length - 1;
  }

  $("#linea-prev").addEventListener("click", () => enfocar(tiempo.foco - 1));
  $("#linea-next").addEventListener("click", () => enfocar(tiempo.foco + 1));

  // Rueda / trackpad
  let acumulado = 0, ultimaRueda = 0;
  seccionLinea.addEventListener("wheel", (e) => {
    e.preventDefault();
    const ahora = performance.now();
    if (ahora - ultimaRueda > 300) acumulado = 0;
    ultimaRueda = ahora;
    acumulado += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(acumulado) > 70) { enfocar(tiempo.foco + Math.sign(acumulado)); acumulado = 0; }
  }, { passive: false });

  // Arrastre / deslizar
  const arrastreLinea = { x: null, movido: false };
  seccionLinea.addEventListener("pointerdown", (e) => {
    if (e.target.closest("#linea-controles")) return;
    arrastreLinea.x = e.clientX; arrastreLinea.movido = false;
  });
  seccionLinea.addEventListener("pointermove", (e) => {
    if (arrastreLinea.x == null) return;
    const dx = e.clientX - arrastreLinea.x;
    if (Math.abs(dx) > 60) { enfocar(tiempo.foco - Math.sign(dx)); arrastreLinea.x = e.clientX; arrastreLinea.movido = true; }
  });
  const soltarLinea = () => { arrastreLinea.x = null; setTimeout(() => (arrastreLinea.movido = false), 0); };
  seccionLinea.addEventListener("pointerup", soltarLinea);
  seccionLinea.addEventListener("pointercancel", soltarLinea);
  seccionLinea.addEventListener("dragstart", (e) => e.preventDefault());

  // Teclado
  document.addEventListener("keydown", (e) => {
    if (document.body.dataset.vista !== "linea" || e.target.closest("input, select, textarea")) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); enfocar(tiempo.foco - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); enfocar(tiempo.foco + 1); }
  });
  window.addEventListener("resize", () => { if (document.body.dataset.vista === "linea") componerLinea(); });

  /* ---------- cambio de vista ---------- */
  function ponerVista(v) {
    if (!["mapa", "grilla", "linea"].includes(v)) v = "mapa";
    document.body.dataset.vista = v;
    document.querySelectorAll("#vistas button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vista === v)));
    tooltip.hidden = true;
    try {
      const url = new URL(location.href);
      if (v !== "mapa") url.searchParams.set("vista", v); else url.searchParams.delete("vista");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (_) {}
    try { localStorage.setItem("trasluz-vista", v); } catch (_) {}
    if (v === "mapa") programarRender();
    if (v === "linea") {
      // si había una obra elegida en el mapa, la línea se abre en ella
      const i = estado.seleccion ? tiempo.orden.indexOf(estado.seleccion) : -1;
      if (i >= 0) tiempo.foco = i;
      componerLinea();
      seccionLinea.focus({ preventScroll: true });
    }
  }
  document.querySelectorAll("#vistas button").forEach((b) => b.addEventListener("click", () => ponerVista(b.dataset.vista)));

  /* ---------- inicio ---------- */
  anchoPrevio = svg.clientWidth;
  encuadrar();
  for (const o of OBRAS) o.visible = true;
  calcularOffsets();
  svg.classList.add("sin-transicion");
  render();
  aplicar();
  requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove("sin-transicion")));
  if (window.innerWidth <= 760) panel.classList.add("cerrado"), toggle.setAttribute("aria-expanded", "false");
  let vistaGuardada = null;
  try { vistaGuardada = localStorage.getItem("trasluz-vista"); } catch (_) {}
  ponerVista(new URLSearchParams(location.search).get("vista") || vistaGuardada || "mapa");
  const consulta = new URLSearchParams(location.search).get("q");
  if (consulta) { busqueda.value = consulta; estado.q = consulta; aplicar(); }
  const enlace = location.hash.match(/obra=([^&]+)/);
  if (enlace) { const o = OBRAS.find((x) => x.Nro_Inventario === decodeURIComponent(enlace[1])); if (o && o.visible) seleccionar(o); }
  if (estado.seleccion && document.body.dataset.vista === "linea") enfocar(tiempo.orden.indexOf(estado.seleccion));
})();
