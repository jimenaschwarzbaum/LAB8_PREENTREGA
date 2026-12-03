/* Tablero de una colección (tablero.html?c=<id>).
   Obras dispuestas libremente + herramientas: nota, texto, flecha, lápiz y agregar obra.
   Todo lo que se hace en el tablero se guarda en este navegador (localStorage). */
(() => {
  "use strict";
  const $id = (s) => document.getElementById(s);
  const NS = "http://www.w3.org/2000/svg";
  const { larga, haceCuanto, cantidad } = window.FECHAS;
  const OBRAS = window.OBRAS || [];
  const porInventario = new Map(OBRAS.map((o) => [o.Nro_Inventario, o]));
  const colecciones = window.GUARDADO ? window.GUARDADO.colecciones() : (window.COLECCIONES || []);
  const pedida = new URLSearchParams(location.search).get("c");
  const c = colecciones.find((x) => x.id === pedida) || colecciones[0];

  const tablero = $id("tablero");
  const lienzo = $id("lienzo");
  const mundo = $id("mundo");

  if (!c) {
    lienzo.innerHTML = '<p class="vacio">No encontramos ese tablero. <a href="perfil.html">Volver al perfil</a></p>';
    return;
  }
  document.title = `${c.nombre} · Tablero · trasluz`;
  $id("nombre").textContent = c.nombre;

  const FLECHA = '<svg viewBox="0 0 32 17" aria-hidden="true"><path d="M0 8.39063L31 8.39063" stroke-miterlimit="10"/><path d="M22.994 0.00284594C22.994 6.27822 30.9492 8.4897 30.9492 8.4897C30.9492 8.4897 22.994 11.1543 22.994 16.9766" stroke-linejoin="bevel"/></svg>';
  // punta de la flecha del sitio, con la punta en (0,0) apuntando hacia +x
  const PUNTA = "M-7.955 -8.487C-7.955 -2.21 0 0 0 0C0 0 -7.955 2.664 -7.955 8.487";
  const fichaDe = (o) => "obra.html?id=" + encodeURIComponent(o.Nro_Inventario);
  const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const azar = (semilla) => { const x = Math.sin(semilla * 9301 + 49297) * 233280; return x - Math.floor(x); };

  /* ---------- estado guardado ---------- */
  const CLAVE = "trasluz-tablero-" + c.id;
  const est = (() => {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(CLAVE) || "{}") || {}; } catch (_) { d = {}; }
    if (!d.pos && !d.elems && !d.extra && !d.quitadas) d = { pos: d }; // formato anterior: solo posiciones
    return { pos: d.pos || {}, elems: d.elems || [], extra: d.extra || [], quitadas: d.quitadas || [], editado: d.editado || null };
  })();
  function guardar() {
    est.editado = hoyISO();
    try { localStorage.setItem(CLAVE, JSON.stringify(est)); } catch (_) {}
    actualizarMeta();
  }

  /* ---------- aviso ---------- */
  const aviso = $id("aviso");
  let esperaAviso = 0;
  function avisar(texto) {
    aviso.textContent = texto;
    aviso.classList.add("visible");
    clearTimeout(esperaAviso);
    esperaAviso = setTimeout(() => aviso.classList.remove("visible"), 2600);
  }

  /* ---------- vista (desplazamiento y zoom) ---------- */
  const vista = { x: 0, y: 0, k: 1 };
  function aplicarVista(suave) {
    mundo.classList.toggle("suave", !!suave);
    mundo.style.transform = `translate(${vista.x}px, ${vista.y}px) scale(${vista.k})`;
    // grilla de puntos: 30px de base; al alejarse se duplica para no quedar nunca a menos de 22px en pantalla
    let paso = 30 * vista.k;
    while (paso < 22) paso *= 2;
    lienzo.style.backgroundSize = `${paso}px ${paso}px`;
    lienzo.style.backgroundPosition = `${vista.x}px ${vista.y}px`;
    $id("porcentaje").textContent = Math.round(vista.k * 100) + "%";
  }
  function zoomEn(px, py, factor) {
    const k = Math.min(2.5, Math.max(0.2, vista.k * factor));
    vista.x = px - (px - vista.x) * (k / vista.k);
    vista.y = py - (py - vista.y) * (k / vista.k);
    vista.k = k;
    aplicarVista();
  }
  const aMundo = (e) => {
    const r = lienzo.getBoundingClientRect();
    return [(e.clientX - r.left - vista.x) / vista.k, (e.clientY - r.top - vista.y) / vista.k];
  };

  /* ---------- capa de dibujo (flechas y lápiz) ---------- */
  const trazos = document.createElementNS(NS, "svg");
  trazos.classList.add("trazos");
  mundo.appendChild(trazos);
  const svgEl = (tag, attrs = {}, padre) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (padre) padre.appendChild(n);
    return n;
  };

  /* ---------- obras ---------- */
  let capa = 1;
  const piezas = [];
  function crearPieza(o) {
    const el = document.createElement("div");
    el.className = "pieza";
    const marco = document.createElement("div");
    marco.className = "marco";
    const img = document.createElement("img");
    img.alt = o.Titulo;
    img.draggable = false;
    const fuentes = [o.Archivo_Imagen, o.URL_Imagen].filter(Boolean);
    img.addEventListener("error", () => { const f = fuentes.shift(); if (f) img.src = f; else img.style.height = "150px"; });
    img.src = fuentes.shift() || "";
    const ir = document.createElement("a");
    ir.className = "ir";
    ir.href = fichaDe(o);
    ir.title = "Ver ficha técnica";
    ir.setAttribute("aria-label", `Ver ficha técnica de ${o.Titulo}`);
    ir.innerHTML = FLECHA;
    const rotulo = document.createElement("div");
    rotulo.className = "rotulo";
    rotulo.innerHTML = "<strong></strong><span></span>";
    rotulo.firstChild.textContent = o.Titulo;
    rotulo.lastChild.textContent = [o.Autor_Display || o.Autor, o.Anio].filter(Boolean).join(" · ");
    marco.append(img, ir, rotulo);
    el.appendChild(marco);
    mundo.insertBefore(el, trazos);
    const p = { tipo: "obra", o, el, x: 0, y: 0, img };
    const pos = est.pos[o.Nro_Inventario];
    if (pos) moverA(p, pos[0], pos[1]);
    piezas.push(p);
    return p;
  }
  function moverA(p, x, y) {
    p.x = x; p.y = y;
    p.el.style.left = x + "px";
    p.el.style.top = y + "px";
  }

  /* ---------- notas, textos, flechas y trazos ---------- */
  const elementos = [];
  function crearElemento(d) {
    const it = { tipo: "elem", d, el: null };
    if (d.tipo === "nota" || d.tipo === "texto") {
      const el = document.createElement("div");
      el.className = d.tipo === "nota" ? "el-nota" : "el-texto";
      el.dataset.elem = d.id;
      const contenido = document.createElement("div");
      contenido.className = "contenido";
      contenido.textContent = d.texto || "";
      contenido.addEventListener("blur", () => terminarEdicion(it));
      contenido.addEventListener("paste", (e) => {
        e.preventDefault();
        document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text/plain"));
      });
      el.appendChild(contenido);
      el.style.left = d.x + "px";
      el.style.top = d.y + "px";
      el.style.zIndex = ++capa;
      mundo.insertBefore(el, trazos);
      it.el = el;
      it.contenido = contenido;
    } else {
      const g = svgEl("g", { class: d.tipo === "flecha" ? "flecha-trazo" : "trazo", "data-elem": d.id }, trazos);
      it.hit = svgEl("path", { class: "hit" }, g);
      it.ver = svgEl("path", { class: "ver" }, g);
      if (d.tipo === "flecha") it.punta = svgEl("path", { class: "ver", d: PUNTA }, g);
      it.el = g;
      redibujar(it);
    }
    elementos.push(it);
    return it;
  }
  function redibujar(it) {
    const d = it.d;
    if (d.tipo === "flecha") {
      const ang = Math.atan2(d.y2 - d.y1, d.x2 - d.x1);
      const linea = `M${d.x1},${d.y1}L${d.x2},${d.y2}`;
      it.hit.setAttribute("d", linea);
      it.ver.setAttribute("d", linea);
      it.punta.setAttribute("transform", `translate(${d.x2},${d.y2}) rotate(${(ang * 180) / Math.PI}) scale(1.4)`);
    } else if (d.tipo === "trazo") {
      const camino = d.puntos.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join("");
      it.hit.setAttribute("d", camino);
      it.ver.setAttribute("d", camino);
    }
  }
  function moverElemento(it, dx, dy) {
    const d = it.d;
    if (d.tipo === "nota" || d.tipo === "texto") {
      d.x += dx; d.y += dy;
      it.el.style.left = d.x + "px";
      it.el.style.top = d.y + "px";
    } else if (d.tipo === "flecha") {
      d.x1 += dx; d.y1 += dy; d.x2 += dx; d.y2 += dy;
      redibujar(it);
    } else {
      d.puntos.forEach((p) => { p[0] += dx; p[1] += dy; });
      redibujar(it);
    }
  }
  function quitarElemento(it) {
    it.el.remove();
    elementos.splice(elementos.indexOf(it), 1);
    est.elems = est.elems.filter((d) => d !== it.d);
    if (seleccion === it) seleccion = null;
    guardar();
  }

  /* ---------- edición de notas y textos ---------- */
  function editar(it) {
    it.el.classList.add("editando");
    it.contenido.contentEditable = "true";
    it.contenido.focus();
    const r = document.createRange();
    r.selectNodeContents(it.contenido);
    r.collapse(false);
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }
  function terminarEdicion(it) {
    if (!it.el.classList.contains("editando")) return;
    it.el.classList.remove("editando");
    it.contenido.contentEditable = "false";
    const texto = it.contenido.innerText.replace(/\n+$/, "");
    if (!texto.trim() && it.d.tipo === "texto") { quitarElemento(it); return; }
    it.d.texto = texto;
    if (!est.elems.includes(it.d)) est.elems.push(it.d);
    guardar();
  }

  /* ---------- selección ---------- */
  let seleccion = null;
  function seleccionar(x, centrar) {
    seleccion = x;
    piezas.forEach((p) => p.el.classList.toggle("elegida", p === x));
    elementos.forEach((it) => it.el.classList.toggle("elegida", it === x));
    renderSeleccionLista();
    if (!x) return;
    if (x.tipo === "obra" || x.d.tipo === "nota" || x.d.tipo === "texto") x.el.style.zIndex = ++capa;
    if (centrar && x.tipo === "obra") {
      const W = lienzo.clientWidth, H = lienzo.clientHeight;
      vista.x = W / 2 - (x.x + x.el.offsetWidth / 2) * vista.k;
      vista.y = H / 2 - (x.y + x.el.offsetHeight / 2) * vista.k;
      aplicarVista(true);
    }
  }

  /* ---------- herramientas ---------- */
  let herramienta = null;
  const botones = [...document.querySelectorAll("#herramientas [data-herramienta]")];
  const AYUDA = {
    nota: "Nota: hacé clic en el tablero para pegarla",
    texto: "Texto: hacé clic donde quieras escribir",
    flecha: "Flecha: arrastrá en el tablero para dibujarla",
    lapiz: "Lápiz: arrastrá para dibujar · Esc para terminar",
  };
  function ponerHerramienta(h) {
    herramienta = h;
    botones.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.herramienta === h)));
    if (h) lienzo.dataset.herramienta = h; else delete lienzo.dataset.herramienta;
    if (h && AYUDA[h]) avisar(AYUDA[h]);
  }
  botones.forEach((b) => b.addEventListener("click", () => {
    const h = b.dataset.herramienta;
    if (h === "obra") { abrirAgregar(); return; }
    ponerHerramienta(herramienta === h ? null : h);
    if (seleccion && seleccion.el && seleccion.el.classList.contains("editando")) seleccion.contenido.blur();
  }));

  /* ---------- gestos sobre el lienzo ---------- */
  let gesto = null;
  lienzo.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest(".ir") || e.target.closest(".editando")) return;
    const editando = document.querySelector(".editando .contenido");
    if (editando) editando.blur();
    const [mx, my] = aMundo(e);

    // pegar nota o texto
    if (herramienta === "nota" || herramienta === "texto") {
      e.preventDefault();
      const nota = herramienta === "nota";
      const d = { id: nuevoId(), tipo: herramienta, x: Math.round(mx - (nota ? 90 : 8)), y: Math.round(my - (nota ? 30 : 16)), texto: "" };
      if (nota) est.elems.push(d);
      const it = crearElemento(d);
      ponerHerramienta(null);
      seleccionar(it);
      editar(it);
      return;
    }

    lienzo.setPointerCapture(e.pointerId);

    // dibujar flecha o trazo
    if (herramienta === "flecha" || herramienta === "lapiz") {
      const d = herramienta === "flecha"
        ? { id: nuevoId(), tipo: "flecha", x1: mx, y1: my, x2: mx, y2: my }
        : { id: nuevoId(), tipo: "trazo", puntos: [[mx, my]] };
      gesto = { tipo: "dibujo", it: crearElemento(d) };
      return;
    }

    const piezaEl = e.target.closest(".pieza");
    const elemEl = e.target.closest("[data-elem]");
    if (piezaEl) {
      const p = piezas.find((q) => q.el === piezaEl);
      seleccionar(p);
      piezaEl.classList.add("arrastrando");
      gesto = { tipo: "mover", obj: p, x: e.clientX, y: e.clientY, movido: false };
    } else if (elemEl) {
      const it = elementos.find((q) => q.d.id === elemEl.dataset.elem);
      const yaElegido = seleccion === it;
      seleccionar(it);
      gesto = { tipo: "mover", obj: it, x: e.clientX, y: e.clientY, movido: false, yaElegido };
    } else {
      gesto = { tipo: "lienzo", x: e.clientX, y: e.clientY, movido: false };
      lienzo.classList.add("paneando");
    }
  });

  lienzo.addEventListener("pointermove", (e) => {
    if (!gesto) return;
    if (gesto.tipo === "dibujo") {
      const [mx, my] = aMundo(e);
      const d = gesto.it.d;
      if (d.tipo === "flecha") { d.x2 = mx; d.y2 = my; }
      else {
        const ult = d.puntos[d.puntos.length - 1];
        if (Math.hypot(mx - ult[0], my - ult[1]) > 2 / vista.k) d.puntos.push([mx, my]);
      }
      redibujar(gesto.it);
      return;
    }
    const dx = e.clientX - gesto.x, dy = e.clientY - gesto.y;
    gesto.x = e.clientX; gesto.y = e.clientY;
    if (dx || dy) gesto.movido = true;
    if (gesto.tipo === "mover") {
      const o = gesto.obj;
      if (o.tipo === "obra") moverA(o, o.x + dx / vista.k, o.y + dy / vista.k);
      else moverElemento(o, dx / vista.k, dy / vista.k);
    } else {
      vista.x += dx; vista.y += dy;
      aplicarVista();
    }
  });

  const soltar = () => {
    if (!gesto) return;
    const g = gesto;
    gesto = null;
    if (g.tipo === "dibujo") {
      const d = g.it.d;
      const corta = d.tipo === "flecha" ? Math.hypot(d.x2 - d.x1, d.y2 - d.y1) < 12 : d.puntos.length < 2;
      if (corta) { g.it.el.remove(); elementos.splice(elementos.indexOf(g.it), 1); return; }
      if (d.tipo === "trazo") d.puntos = d.puntos.map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
      est.elems.push(d);
      guardar();
      return;
    }
    if (g.tipo === "mover") {
      const o = g.obj;
      if (o.tipo === "obra") {
        o.el.classList.remove("arrastrando");
        if (g.movido) { est.pos[o.o.Nro_Inventario] = [Math.round(o.x), Math.round(o.y)]; guardar(); }
      } else if (g.movido) {
        guardar();
      } else if (g.yaElegido && (o.d.tipo === "nota" || o.d.tipo === "texto")) {
        editar(o); // segundo clic sobre una nota o texto: editar
      }
      return;
    }
    lienzo.classList.remove("paneando");
    if (!g.movido) seleccionar(null);
  };
  lienzo.addEventListener("pointerup", soltar);
  lienzo.addEventListener("pointercancel", soltar);
  lienzo.addEventListener("dblclick", (e) => {
    const elemEl = e.target.closest(".el-nota, .el-texto");
    if (!elemEl) return;
    const it = elementos.find((q) => q.el === elemEl);
    if (it && !elemEl.classList.contains("editando")) editar(it);
  });

  // Rueda: desplaza; con Ctrl / pellizco en el trackpad, hace zoom
  lienzo.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = lienzo.getBoundingClientRect();
    if (e.ctrlKey) zoomEn(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.01));
    else { vista.x -= e.deltaX; vista.y -= e.deltaY; aplicarVista(); }
  }, { passive: false });

  const centro = () => [lienzo.clientWidth / 2, lienzo.clientHeight / 2];
  $id("acercar").addEventListener("click", () => zoomEn(...centro(), 1.25));
  $id("alejar").addEventListener("click", () => zoomEn(...centro(), 1 / 1.25));
  $id("encuadrar").addEventListener("click", () => encuadrar(true));

  /* ---------- teclado ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select, [contenteditable='true']")) {
      if (e.key === "Escape" && e.target.isContentEditable) e.target.blur();
      return;
    }
    if (!$id("agregar").hidden) return;
    if (e.key === "Escape") { ponerHerramienta(null); seleccionar(null); }
    if ((e.key === "Delete" || e.key === "Backspace") && seleccion) {
      e.preventDefault();
      if (seleccion.tipo === "obra") quitarObra(seleccion);
      else quitarElemento(seleccion);
    }
  });

  /* ---------- lista lateral ---------- */
  const ol = $id("lineas");
  let lineas = [];
  function renderLista() {
    ol.innerHTML = "";
    lineas = piezas.map((p, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "linea";
      b.innerHTML = '<span class="n"></span><strong></strong><small></small>';
      b.children[0].textContent = String(i + 1).padStart(2, "0");
      b.children[1].textContent = p.o.Titulo;
      b.children[2].textContent = [p.o.Autor_Display || p.o.Autor, p.o.Anio, p.o.Clasificacion_Disciplina].filter(Boolean).join(" · ");
      b.title = "Ubicar en el tablero";
      b.addEventListener("click", () => seleccionar(p, true));
      const ir = document.createElement("a");
      ir.className = "linea-ir";
      ir.href = fichaDe(p.o);
      ir.title = "Ver ficha técnica";
      ir.setAttribute("aria-label", `Ver ficha técnica de ${p.o.Titulo}`);
      ir.innerHTML = FLECHA;
      li.append(b, ir);
      ol.appendChild(li);
      return li;
    });
    renderSeleccionLista();
    actualizarMeta();
  }
  function renderSeleccionLista() {
    lineas.forEach((li, i) => li.classList.toggle("elegida", piezas[i] === seleccion));
  }
  function actualizarMeta() {
    const editado = est.editado && est.editado > c.editado ? est.editado : c.editado;
    $id("meta").textContent = `${cantidad(piezas.length)} · ${haceCuanto(editado)}`;
    $id("meta").title = "Última edición: " + larga(editado);
    $id("lista-total").textContent = cantidad(piezas.length);
  }

  const verLista = $id("ver-lista");
  function mostrarLista(si) {
    tablero.classList.toggle("sin-lista", !si);
    verLista.setAttribute("aria-expanded", String(si));
    verLista.setAttribute("aria-label", si ? "Ocultar lista de obras" : "Mostrar lista de obras");
    verLista.title = si ? "Ocultar lista" : "Mostrar lista";
  }
  verLista.addEventListener("click", () => mostrarLista(tablero.classList.contains("sin-lista")));

  /* ---------- quitar y agregar obras ---------- */
  function quitarObra(p) {
    const n = p.o.Nro_Inventario;
    p.el.remove();
    piezas.splice(piezas.indexOf(p), 1);
    est.extra = est.extra.filter((x) => x !== n);
    if (c.obras.includes(n) && !est.quitadas.includes(n)) est.quitadas.push(n);
    delete est.pos[n];
    seleccion = null;
    renderLista();
    guardar();
    avisar(`“${p.o.Titulo}” se quitó del tablero`);
  }

  const dialogo = $id("agregar");
  const busqueda = $id("agregar-busqueda");
  const resultados = $id("agregar-resultados");
  function abrirAgregar() {
    ponerHerramienta(null);
    botones.find((b) => b.dataset.herramienta === "obra").setAttribute("aria-pressed", "true");
    dialogo.hidden = false;
    busqueda.value = "";
    listarResultados();
    busqueda.focus();
  }
  function cerrarAgregar() {
    dialogo.hidden = true;
    botones.find((b) => b.dataset.herramienta === "obra").setAttribute("aria-pressed", "false");
  }
  function listarResultados() {
    const enTablero = new Set(piezas.map((p) => p.o.Nro_Inventario));
    const partes = norm(busqueda.value).trim().split(/\s+/).filter(Boolean);
    const lista = OBRAS.filter((o) => !enTablero.has(o.Nro_Inventario))
      .filter((o) => { const t = norm(`${o.Titulo} ${o.Autor_Display} ${o.Autor} ${o.Anio}`); return partes.every((p) => t.includes(p)); })
      .slice(0, 40);
    resultados.innerHTML = "";
    if (!lista.length) { resultados.innerHTML = '<li class="sin-resultados">No hay obras que coincidan.</li>'; return; }
    for (const o of lista) {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      const img = document.createElement("img");
      img.alt = "";
      img.loading = "lazy";
      const fuentes = [o.Archivo_Imagen, o.URL_Imagen].filter(Boolean);
      img.addEventListener("error", () => { const f = fuentes.shift(); if (f) img.src = f; else img.remove(); });
      img.src = fuentes.shift() || "";
      const txt = document.createElement("span");
      txt.innerHTML = "<strong></strong><small></small>";
      txt.firstChild.textContent = o.Titulo;
      txt.lastChild.textContent = [o.Autor_Display || o.Autor, o.Anio].filter(Boolean).join(" · ");
      b.append(img, txt);
      b.addEventListener("click", () => agregarObra(o));
      li.appendChild(b);
      resultados.appendChild(li);
    }
  }
  function agregarObra(o) {
    const n = o.Nro_Inventario;
    est.quitadas = est.quitadas.filter((x) => x !== n);
    if (!c.obras.includes(n) && !est.extra.includes(n)) est.extra.push(n);
    const p = crearPieza(o);
    const [cx, cy] = centro();
    moverA(p, Math.round((cx - vista.x) / vista.k - 100 + (Math.random() - 0.5) * 60), Math.round((cy - vista.y) / vista.k - 120 + (Math.random() - 0.5) * 60));
    est.pos[n] = [p.x, p.y];
    renderLista();
    seleccionar(p);
    guardar();
    cerrarAgregar();
    avisar(`“${o.Titulo}” se agregó al tablero`);
  }
  busqueda.addEventListener("input", listarResultados);
  $id("agregar-cerrar").addEventListener("click", cerrarAgregar);
  dialogo.addEventListener("click", (e) => { if (e.target === dialogo) cerrarAgregar(); });
  dialogo.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); cerrarAgregar(); } });

  /* ---------- encuadre y disposición inicial ---------- */
  function limites() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const sumar = (a, b, c2, d) => { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c2); y1 = Math.max(y1, d); };
    for (const p of piezas) sumar(p.x, p.y, p.x + p.el.offsetWidth, p.y + p.el.offsetHeight);
    for (const it of elementos) {
      const d = it.d;
      if (d.tipo === "flecha") sumar(Math.min(d.x1, d.x2), Math.min(d.y1, d.y2), Math.max(d.x1, d.x2), Math.max(d.y1, d.y2));
      else if (d.tipo === "trazo") d.puntos.forEach((q) => sumar(q[0], q[1], q[0], q[1]));
      else sumar(d.x, d.y, d.x + it.el.offsetWidth, d.y + it.el.offsetHeight);
    }
    return x0 === Infinity ? null : [x0, y0, x1, y1];
  }
  function encuadrar(suave) {
    const l = limites();
    if (!l) return;
    const [x0, y0, x1, y1] = l;
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    const izq = 90, sup = 100, margen = 40; // deja libres herramientas y título
    const k = Math.min(1.2, (W - izq - margen) / Math.max(1, x1 - x0), (H - sup - margen) / Math.max(1, y1 - y0));
    vista.k = Math.max(0.2, k);
    vista.x = izq + (W - izq - margen - (x1 - x0) * vista.k) / 2 - x0 * vista.k;
    vista.y = sup + (H - sup - margen - (y1 - y0) * vista.k) / 2 - y0 * vista.k;
    aplicarVista(suave);
  }
  // Las obras que todavía no se movieron se acomodan en columnas sueltas según su alto real
  function disponer() {
    const COLS = Math.max(2, Math.ceil(Math.sqrt(piezas.length * 1.2)));
    const altos = new Array(COLS).fill(0);
    piezas.forEach((p, i) => {
      if (est.pos[p.o.Nro_Inventario]) return;
      const col = altos.indexOf(Math.min(...altos));
      moverA(p, Math.round(col * 260 + (azar(i + 1) - 0.5) * 36), Math.round(altos[col] + (azar(i + 7) - 0.5) * 30 + (col % 2) * 40));
      altos[col] += p.el.offsetHeight + 46;
    });
  }

  /* ---------- inicio ---------- */
  const inventarios = [...c.obras, ...est.extra.filter((n) => !c.obras.includes(n))].filter((n) => !est.quitadas.includes(n));
  inventarios.map((n) => porInventario.get(n)).filter(Boolean).forEach(crearPieza);
  est.elems.forEach(crearElemento);
  renderLista();

  mostrarLista(window.innerWidth > 820);

  // Se acomoda y encuadra cuando las imágenes ya tienen su alto real
  let pendientes = piezas.length;
  const listo = () => { if (--pendientes === 0) { disponer(); encuadrar(false); } };
  piezas.forEach((p) => {
    const img = p.img;
    if (img.complete && img.naturalWidth) { listo(); return; }
    let t = 0;
    const fin = () => { img.removeEventListener("load", fin); clearTimeout(t); listo(); };
    img.addEventListener("load", fin);
    t = setTimeout(fin, 6000);
  });
  if (!piezas.length) encuadrar(false);
  disponer();
  encuadrar(false);
})();
