/* Inicio: diez obras al azar, amontonadas, para recorrer y remezclar */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const OBRAS = (window.OBRAS || []).filter((o) => o.URL_Imagen || o.Archivo_Imagen);
  const CANTIDAD = 10;

  const mesa = $("#mesa");
  const pila = $("#pila");
  const datos = $("#datos");
  let mazo = [];   // [{o, el, rot, dx, dy, ratio}]
  let orden = [];  // índices de mazo; orden[0] es la obra de arriba
  let ocupado = false;

  const azar = (a, b) => a + Math.random() * (b - a);
  const fichaDe = (o) => "obra.html?id=" + encodeURIComponent(o.Nro_Inventario);

  function elegir() {
    const copia = OBRAS.slice();
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia.slice(0, CANTIDAD);
  }

  function medidas(ratio) {
    const W = mesa.clientWidth, H = mesa.clientHeight;
    const maxW = Math.min(520, W * 0.72), maxH = Math.min(600, H * 0.62);
    return ratio > maxW / maxH ? [maxW, maxW / ratio] : [maxH * ratio, maxH];
  }

  function transformar(c, extra = "") {
    return `translate(-50%, -50%) translate(${c.dx}px, ${c.dy}px) rotate(${c.rot}deg) ${extra}`;
  }

  function crearCarta(o) {
    const el = document.createElement("div");
    el.className = "obra";
    el.style.setProperty("--brillo", Math.round(azar(95, 150)) + "deg");
    el.dataset.inv = "inv. " + o.Nro_Inventario;
    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    const fuentes = [o.Archivo_Imagen, o.URL_Imagen].filter(Boolean);
    const c = { o, el, rot: azar(-22, 22), dx: azar(-55, 55), dy: azar(-35, 35), ratio: 0.8 };
    img.addEventListener("error", () => {
      const f = fuentes.shift();
      if (f) img.src = f; else { img.remove(); el.classList.add("sin-imagen"); }
    });
    img.addEventListener("load", () => {
      c.ratio = img.naturalWidth / img.naturalHeight || 0.8;
      dimensionar(c);
    });
    img.src = fuentes.shift();
    el.appendChild(img);
    dimensionar(c);
    return c;
  }

  function dimensionar(c) {
    const [w, h] = medidas(c.ratio);
    c.el.style.width = w + "px";
    c.el.style.height = h + "px";
  }

  /* ---------- disposición de la pila ---------- */
  function componer() {
    orden.forEach((i, k) => {
      const c = mazo[i];
      const arriba = k === 0;
      c.el.classList.toggle("arriba", arriba);
      c.el.style.zIndex = String(50 - k);
      c.el.style.transform = transformar(c);
      // Todas en baja opacidad para que los datos se lean encima
      c.el.style.opacity = arriba ? (mesa.classList.contains("foco") ? 0.6 : 0.46) : Math.max(0.1, 0.3 - k * 0.022);
    });
    const top = mazo[orden[0]];
    if (top) {
      $("#titulo").textContent = top.o.Titulo;
      $("#anio").textContent = top.o.Anio ?? "";
      $("#autor").textContent = top.o.Autor || top.o.Autor_Display || "";
      datos.href = fichaDe(top.o);
      datos.setAttribute("aria-label", `${top.o.Titulo}, ${top.o.Autor_Display || ""}. Ver ficha técnica`);
    }
    $("#posicion").textContent = mazo.length ? `${(orden[0] ?? 0) + 1} / ${mazo.length}` : "";
    if (typeof actualizarGuardar === "function") actualizarGuardar();
  }

  function conPausa(fn, ms) {
    ocupado = true;
    mesa.classList.add("cambiando");
    setTimeout(() => { fn(); mesa.classList.remove("cambiando"); ocupado = false; }, ms);
  }

  /* ---------- recorrer ---------- */
  function siguiente(direccion = -1) {
    if (ocupado || mazo.length < 2) return;
    const c = mazo[orden[0]];
    c.el.style.transform = transformar(c, `translate(${direccion * mesa.clientWidth * 0.7}px, 0) rotate(${direccion * 28}deg)`);
    c.el.style.opacity = 0;
    conPausa(() => {
      orden.push(orden.shift());
      componer();
    }, 620);
  }

  function anterior() {
    if (ocupado || mazo.length < 2) return;
    const i = orden.pop();
    const c = mazo[i];
    c.el.classList.add("sin-transicion");
    c.el.style.zIndex = "60";
    c.el.style.transform = transformar(c, `translate(${-mesa.clientWidth * 0.7}px, 0) rotate(-28deg)`);
    c.el.style.opacity = 0;
    void c.el.offsetWidth;
    c.el.classList.remove("sin-transicion");
    orden.unshift(i);
    conPausa(() => {}, 600);
    componer();
  }

  /* ---------- remezclar ---------- */
  function repartir(conAnimacion) {
    const nuevas = elegir().map(crearCarta);
    for (const c of nuevas) {
      if (conAnimacion) {
        c.el.classList.add("sin-transicion");
        c.el.style.transform = transformar(c, `translate(${azar(-400, 400)}px, ${azar(300, 600)}px) rotate(${azar(-60, 60)}deg)`);
        c.el.style.opacity = 0;
      }
      pila.appendChild(c.el);
    }
    mazo = nuevas;
    orden = mazo.map((_, i) => i);
    if (conAnimacion) {
      void pila.offsetWidth;
      mazo.forEach((c, k) => {
        c.el.classList.remove("sin-transicion");
        c.el.style.transitionDelay = (mazo.length - 1 - k) * 55 + "ms"; // la de arriba llega última
      });
      setTimeout(() => mazo.forEach((c) => (c.el.style.transitionDelay = "")), 1600);
    }
    componer();
  }

  function remezclar() {
    if (ocupado) return;
    mazo.forEach((c, k) => {
      c.el.style.transitionDelay = k * 30 + "ms";
      c.el.style.transform = transformar(c, `translate(${azar(-900, 900)}px, ${azar(-700, -400)}px) rotate(${azar(-90, 90)}deg)`);
      c.el.style.opacity = 0;
    });
    const viejas = mazo.map((c) => c.el);
    conPausa(() => {
      viejas.forEach((el) => el.remove());
      repartir(true);
    }, 760);
  }

  /* ---------- interacción ---------- */
  $("#siguiente").addEventListener("click", () => siguiente(-1));
  $("#anterior").addEventListener("click", anterior);
  $("#remezclar").addEventListener("click", remezclar);

  /* ---------- guardar la obra de arriba en una colección ---------- */
  const guardar = $("#guardar");
  const panelGuardar = $("#guardar-panel");
  const listaGuardar = $("#gp-lista");
  const G = window.GUARDADO;
  const { cantidad } = window.FECHAS;
  const ICONO_GUARDADA = '<svg viewBox="0 0 19 23" aria-hidden="true"><path d="M9.14605 13.9099C9.14605 13.9099 7.02315 21.5464 0.999133 21.5464L0.99914 0.999999L17.293 1L17.293 21.5464C11.7039 21.5464 9.14605 13.9099 9.14605 13.9099Z"/></svg>';
  const ICONO_GUARDAR = '<svg viewBox="0 0 19 23" aria-hidden="true"><path d="M0.999133 21.5464C7.02315 21.5464 9.14605 13.9099 9.14605 13.9099C9.14605 13.9099 11.7039 21.5464 17.293 21.5464L17.293 1L0.99914 1L0.999133 21.5464Z"/></svg>';
  const obraArriba = () => (mazo[orden[0]] || {}).o;

  let esperaAviso = 0;
  function avisar(texto) {
    const a = $("#aviso");
    a.textContent = texto;
    a.classList.add("visible");
    clearTimeout(esperaAviso);
    esperaAviso = setTimeout(() => a.classList.remove("visible"), 2600);
  }

  // El ícono se rellena si la obra de arriba ya está en alguna colección
  function actualizarGuardar() {
    const o = obraArriba();
    guardar.setAttribute("aria-pressed", String(!!(o && G.guardadaEnAlguna(o.Nro_Inventario))));
    if (!panelGuardar.hidden) listarColecciones();
  }

  function listarColecciones() {
    const o = obraArriba();
    if (!o) return;
    listaGuardar.innerHTML = "";
    for (const c of G.colecciones()) {
      const esta = G.contiene(c, o.Nro_Inventario);
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gp-item";
      b.setAttribute("aria-pressed", String(esta));
      b.innerHTML = `${esta ? ICONO_GUARDADA : ICONO_GUARDAR}<span><strong></strong><small></small></span>`;
      b.querySelector("strong").textContent = c.nombre;
      b.querySelector("small").textContent = cantidad(G.obras(c).length);
      b.title = esta ? `Quitar de “${c.nombre}”` : `Guardar en “${c.nombre}”`;
      b.addEventListener("click", () => {
        if (esta) { G.quitar(c, o.Nro_Inventario); avisar(`Se quitó de “${c.nombre}”`); }
        else { G.agregar(c, o.Nro_Inventario); avisar(`Guardada en “${c.nombre}”`); }
        actualizarGuardar();
      });
      li.appendChild(b);
      listaGuardar.appendChild(li);
    }
  }

  function abrirGuardar() {
    panelGuardar.hidden = false;
    guardar.setAttribute("aria-expanded", "true");
    listarColecciones();
    const primero = listaGuardar.querySelector("button");
    if (primero) primero.focus();
  }
  function cerrarGuardar(devolverFoco) {
    if (panelGuardar.hidden) return;
    panelGuardar.hidden = true;
    guardar.setAttribute("aria-expanded", "false");
    if (devolverFoco) guardar.focus();
  }
  guardar.addEventListener("click", () => (panelGuardar.hidden ? abrirGuardar() : cerrarGuardar(false)));
  $("#gp-cerrar").addEventListener("click", () => cerrarGuardar(true));
  document.addEventListener("pointerdown", (e) => {
    if (!panelGuardar.hidden && !e.target.closest("#guardar-panel, #guardar")) cerrarGuardar(false);
  });
  panelGuardar.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); cerrarGuardar(true); } });

  // Nueva colección: se crea y la obra se guarda ahí
  $("#gp-nueva").addEventListener("submit", (e) => {
    e.preventDefault();
    const campo = $("#gp-nombre");
    const nombre = campo.value.trim();
    const o = obraArriba();
    if (!nombre || !o) { campo.focus(); return; }
    const c = G.crear(nombre);
    G.agregar(c, o.Nro_Inventario);
    campo.value = "";
    avisar(`Se creó “${c.nombre}” y se guardó la obra`);
    actualizarGuardar();
  });

  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select")) return;
    if (e.key === "ArrowRight") siguiente(-1);
    if (e.key === "ArrowLeft") anterior();
  });

  // Hover sobre la obra de arriba o sus datos: se aclara y aparece el acceso a la ficha
  const enfocar = (si) => { mesa.classList.toggle("foco", si); componer(); };
  pila.addEventListener("pointerover", (e) => { if (e.target.closest(".obra.arriba")) enfocar(true); });
  pila.addEventListener("pointerout", (e) => { if (e.target.closest(".obra.arriba") && !datos.matches(":hover")) enfocar(false); });
  datos.addEventListener("pointerenter", () => enfocar(true));
  datos.addEventListener("pointerleave", () => enfocar(false));
  datos.addEventListener("focus", () => enfocar(true));
  datos.addEventListener("blur", () => enfocar(false));

  // Arrastrar la obra de arriba: a la izquierda pasa a la siguiente, a la derecha vuelve a la anterior.
  // Un clic sin arrastre abre la ficha.
  let arrastre = null;
  pila.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".obra.arriba");
    if (!el || ocupado) return;
    arrastre = { x: e.clientX, y: e.clientY, dx: 0, c: mazo[orden[0]] };
    el.setPointerCapture(e.pointerId);
    el.classList.add("arrastrando");
  });
  pila.addEventListener("pointermove", (e) => {
    if (!arrastre) return;
    arrastre.dx = e.clientX - arrastre.x;
    const dy = e.clientY - arrastre.y;
    arrastre.c.el.style.transform = transformar(arrastre.c, `translate(${arrastre.dx}px, ${dy * 0.3}px) rotate(${arrastre.dx * 0.04}deg)`);
  });
  const soltar = () => {
    if (!arrastre) return;
    const { dx, c } = arrastre;
    arrastre = null;
    c.el.classList.remove("arrastrando");
    if (dx < -110) siguiente(-1);
    else if (dx > 110) { componer(); anterior(); }
    else if (Math.abs(dx) < 6) location.href = fichaDe(c.o);
    else componer();
  };
  pila.addEventListener("pointerup", soltar);
  pila.addEventListener("pointercancel", soltar);

  window.addEventListener("resize", () => { mazo.forEach(dimensionar); componer(); });

  repartir(true);
})();
