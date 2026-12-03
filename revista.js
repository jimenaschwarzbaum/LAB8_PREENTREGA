/* Revista: hemeroteca de números anteriores. Los datos están en data/revistas.js */
(() => {
  "use strict";

  const NUMEROS = window.REVISTAS || [];

  // grises levemente distintos para diferenciar las tapas
  const GRISES = ["#c4bfb0", "#b9b4a5", "#cdc8ba", "#aea99b", "#bfbaab", "#d3cec1"];

  const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  const lista = document.getElementById("numeros");
  const recientes = [...NUMEROS].sort((a, b) => b.n - a.n);

  recientes.forEach((r, i) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.className = "numero";
    a.href = "numero.html?n=" + r.n;
    a.setAttribute("aria-label", `Revista número ${r.n}, ${r.mes} de ${r.anio}, ${r.paginas} páginas`);
    a.innerHTML = `
      <div class="tapa" style="--gris-tapa:${GRISES[i % GRISES.length]}">
        ${r.tapa ? `<img src="${r.tapa}" alt="Tapa del número ${r.n}" loading="lazy">` : ""}
        <span class="ver">Ver número →</span>
      </div>
      <h2>N° ${r.n}</h2>
      <p class="anio">${mayuscula(r.mes)} ${r.anio}</p>
      <p class="paginas">${r.paginas} páginas</p>`;
    li.appendChild(a);
    lista.appendChild(li);
  });

  const primero = recientes[recientes.length - 1], ultimo = recientes[0];
  document.getElementById("resumen").textContent =
    `${NUMEROS.length} números · ${primero.mes} ${primero.anio} – ${ultimo.mes} ${ultimo.anio}`;

  /* ---------- buscador lateral: obras de cada número ---------- */
  const porInventario = new Map((window.OBRAS || []).map((o) => [o.Nro_Inventario, o]));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const sinAcentos = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  // Resalta la búsqueda sin distinguir acentos ni mayúsculas, conservando el texto original
  function resaltar(texto, q) {
    texto = String(texto ?? "");
    let plano = "";
    const origen = []; // posición en el texto original de cada letra del texto normalizado
    for (let i = 0; i < texto.length; i++) {
      const n = sinAcentos(texto[i]);
      for (const ch of n) { plano += ch; origen.push(i); }
    }
    let html = "", desde = 0, i = plano.indexOf(q);
    while (q && i >= 0) {
      const a = origen[i], b = origen[i + q.length - 1] + 1;
      html += esc(texto.slice(desde, a)) + "<mark>" + esc(texto.slice(a, b)) + "</mark>";
      desde = b;
      i = plano.indexOf(q, i + q.length);
    }
    return html + esc(texto.slice(desde));
  }

  // Fragmento corto alrededor de la coincidencia, para palabras que no están en título ni autor
  function fragmento(texto, q) {
    const i = sinAcentos(texto).indexOf(q);
    if (i < 0) return null;
    const a = Math.max(0, i - 28), b = Math.min(texto.length, i + q.length + 40);
    return (a > 0 ? "…" : "") + texto.slice(a, b).trim() + (b < texto.length ? "…" : "");
  }

  const tarjetas = new Map([...lista.querySelectorAll(".numero")].map((a, i) => [recientes[i].n, a]));
  const campo = document.getElementById("buscar-revista");
  const conteo = document.getElementById("conteo");
  const resultados = document.getElementById("resultados");

  function buscar() {
    const q = sinAcentos(campo.value).trim();
    resultados.innerHTML = "";
    if (q.length < 2) {
      conteo.textContent = "";
      tarjetas.forEach((a) => a.classList.remove("atenuada"));
      return;
    }
    let total = 0;
    const numerosConResultados = new Set();
    for (const r of recientes) {
      for (const inv of r.obras || []) {
        const o = porInventario.get(inv);
        if (!o) continue;
        const autor = o.Autor_Display || o.Autor || "";
        const enTitulo = sinAcentos(o.Titulo).includes(q);
        const enAutor = sinAcentos(autor).includes(q) || sinAcentos(o.Autor).includes(q);
        let extra = null;
        if (!enTitulo && !enAutor) {
          const otros = [o.Tecnica, (o.Tags_Relacion || []).join(", "), o.Descripcion_Obra].filter(Boolean);
          for (const t of otros) { extra = fragmento(t, q); if (extra) break; }
          if (!extra) continue;
        }
        total++;
        numerosConResultados.add(r.n);
        const li = document.createElement("li");
        li.innerHTML = `
          <a class="resultado" href="numero.html?n=${r.n}">
            <span class="res-n">N° ${r.n}</span>
            <span class="res-cuerpo">
              <strong>${resaltar(o.Titulo, q)}</strong>
              <span>${resaltar(autor, q)}${o.Anio ? " · " + esc(o.Anio) : ""}</span>
              ${extra ? `<em>${resaltar(extra, q)}</em>` : ""}
              <small>${esc(mayuscula(r.mes))} ${esc(r.anio)}</small>
            </span>
          </a>`;
        resultados.appendChild(li);
      }
    }
    conteo.textContent = total
      ? `${total} ${total === 1 ? "resultado" : "resultados"} en ${numerosConResultados.size} ${numerosConResultados.size === 1 ? "número" : "números"}`
      : "Sin resultados en los números";
    tarjetas.forEach((a, n) => a.classList.toggle("atenuada", !numerosConResultados.has(n)));
  }
  campo.addEventListener("input", buscar);
  const inicial = new URLSearchParams(location.search).get("b");
  if (inicial) { campo.value = inicial; buscar(); }
})();
