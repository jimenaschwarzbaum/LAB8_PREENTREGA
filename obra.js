/* Ficha técnica de una obra: obra.html?id=<Nro_Inventario> */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nombreLugar = (s) => String(s ?? "").split(" · ")[0].replace(/, Buenos Aires$/, "");

  const id = new URLSearchParams(location.search).get("id");
  const o = (window.OBRAS || []).find((x) => x.Nro_Inventario === id);

  if (!o) {
    $("#obra").innerHTML = `<p class="no-encontrada">No encontramos esa obra. <a href="index.html">Volver al archivo</a></p>`;
    return;
  }

  document.title = `${o.Titulo} · trasluz`;

  /* ---------- texto ---------- */
  $("#titulo").textContent = o.Titulo;
  $("#autor").textContent = o.Autor || o.Autor_Display || "Autor desconocido";
  $("#anio").textContent = o.Anio ?? "";
  $("#descripcion").textContent = o.Descripcion_Obra || "";

  const medidas = o.Alto_cm && o.Ancho_cm
    ? `${String(o.Alto_cm).replace(".", ",")} x ${String(o.Ancho_cm).replace(".", ",")}${o.Prof_cm ? " x " + String(o.Prof_cm).replace(".", ",") : ""} cm`.replace(/,0(?=\D)/g, "")
    : (o.Medidas_Texto_MNBA || "").replace(/\.$/, "");
  const datos = [
    ["Técnica", o.Tecnica],
    ["Soporte", o.Soporte],
    ["Medidas", medidas],
  ].filter(([, v]) => v);
  $("#datos").innerHTML = datos.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");

  /* ---------- cronología ---------- */
  const eventos = Array.isArray(o.Eventos) ? o.Eventos : [];
  $("#cronologia").innerHTML = eventos.map((e) => {
    const lugar = nombreLugar(e.Hasta);
    const texto = `${e.Tipo_Evento}${lugar ? " — " + lugar : ""}.`;
    return `<li title="${esc(e.Nota)}"><span class="anio">${esc(e.Anio)}</span><span class="texto">${esc(texto)}</span></li>`;
  }).join("");
  const crono = $("#cronologia");
  $("#crono-mas").addEventListener("click", () => {
    const fin = crono.scrollLeft + crono.clientWidth >= crono.scrollWidth - 4;
    crono.scrollTo({ left: fin ? 0 : crono.scrollLeft + 171 * 2 });
  });

  /* ---------- voces ---------- */
  const vocesBtn = $("#voces-btn");
  vocesBtn.addEventListener("click", () => {
    const abierto = vocesBtn.getAttribute("aria-expanded") === "true";
    vocesBtn.setAttribute("aria-expanded", String(!abierto));
    $("#voces").hidden = abierto;
  });

  /* ---------- imagen con zoom ---------- */
  const marco = $("#marco");
  const img = $("#imagen");
  img.alt = `${o.Titulo}, ${o.Autor_Display || ""}`;
  const fuentes = [o.Archivo_Imagen, o.URL_Imagen].filter(Boolean);
  const area = $("#area");
  const probar = () => {
    const f = fuentes.shift();
    if (f) img.src = f;
    else { img.remove(); marco.classList.add("sin-imagen", "lista"); marco.dataset.inv = "Imagen no disponible · inv. " + o.Nro_Inventario; }
  };
  img.addEventListener("error", probar);

  // El marco toma la proporción exacta de la obra: sin recortes ni bandas a los lados
  let ratio = 0;
  function ajustarMarco() {
    if (!ratio) return;
    area.classList.remove("completa");
    const cs = getComputedStyle(area);
    const total = area.clientWidth, ah = area.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const libre = total - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let w = ah * ratio;
    if (w > libre) {
      // obra ancha: sangra hacia el borde izquierdo, como en el modelo
      area.classList.add("completa");
      w = Math.min(w, total);
    }
    marco.style.width = w + "px";
    marco.style.height = w / ratio + "px";
    aplicar();
  }
  img.addEventListener("load", () => {
    ratio = img.naturalWidth / img.naturalHeight;
    ajustarMarco();
    marco.classList.add("lista");
  });
  probar();

  const z = { k: 1, x: 0, y: 0 };
  const aplicar = () => {
    const w = marco.clientWidth, h = marco.clientHeight;
    z.x = Math.min(0, Math.max(w - w * z.k, z.x));
    z.y = Math.min(0, Math.max(h - h * z.k, z.y));
    img.style.transform = `translate(${z.x}px, ${z.y}px) scale(${z.k})`;
    marco.classList.toggle("zoom", z.k > 1);
    $("#alejar").disabled = z.k <= 1;
    $("#acercar").disabled = z.k >= 4;
  };
  const zoom = (f, cx = marco.clientWidth / 2, cy = marco.clientHeight / 2) => {
    const k = Math.min(4, Math.max(1, z.k * f));
    z.x = cx - (cx - z.x) * (k / z.k);
    z.y = cy - (cy - z.y) * (k / z.k);
    z.k = k;
    aplicar();
  };
  $("#acercar").addEventListener("click", () => zoom(1.5));
  $("#alejar").addEventListener("click", () => zoom(1 / 1.5));

  let arrastre = null;
  marco.addEventListener("pointerdown", (e) => {
    if (z.k <= 1) return;
    arrastre = [e.clientX, e.clientY];
    marco.setPointerCapture(e.pointerId);
    marco.classList.add("arrastrando");
  });
  marco.addEventListener("pointermove", (e) => {
    if (!arrastre) return;
    z.x += e.clientX - arrastre[0]; z.y += e.clientY - arrastre[1];
    arrastre = [e.clientX, e.clientY];
    aplicar();
  });
  const soltar = () => { arrastre = null; marco.classList.remove("arrastrando"); };
  marco.addEventListener("pointerup", soltar);
  marco.addEventListener("pointercancel", soltar);
  window.addEventListener("resize", ajustarMarco);
  aplicar();
})();
