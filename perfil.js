/* Perfil de usuario: colecciones (tableros). Cada una abre su tablero en tablero.html */
(() => {
  "use strict";
  const $id = (s) => document.getElementById(s);
  const { larga, haceCuanto, cantidad } = window.FECHAS;
  const porInventario = new Map((window.OBRAS || []).map((o) => [o.Nro_Inventario, o]));
  const usuario = window.USUARIO || {};
  // incluye las colecciones nuevas y las obras guardadas o quitadas en este navegador
  const colecciones = window.GUARDADO.colecciones().map((c) => ({
    ...c,
    editado: window.GUARDADO.editado(c),
    obras: window.GUARDADO.obras(c).map((n) => porInventario.get(n)).filter(Boolean),
  }));

  /* ---------- usuario ---------- */
  $id("nombre").textContent = usuario.nombre || "";
  $id("alias").textContent = usuario.usuario || "";
  $id("bio").textContent = usuario.bio || "";
  const guardadas = new Set(colecciones.flatMap((c) => c.obras)).size;
  $id("cifras").textContent =
    `${colecciones.length} colecciones · ${cantidad(guardadas)} guardadas${usuario.desde ? ` · desde ${usuario.desde}` : ""}`;

  function imagen(o) {
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    const fuentes = [o.Archivo_Imagen, o.URL_Imagen].filter(Boolean);
    img.addEventListener("error", () => { const f = fuentes.shift(); if (f) img.src = f; else img.remove(); });
    img.src = fuentes.shift() || "";
    return img;
  }

  /* ---------- colecciones ---------- */
  const lista = $id("pestanas");
  for (const c of colecciones) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.className = "pestana";
    a.href = "tablero.html?c=" + encodeURIComponent(c.id);
    const collage = document.createElement("div");
    collage.className = "collage";
    for (let k = 0; k < 3; k++) {
      const celda = document.createElement("span");
      if (c.obras[k]) celda.appendChild(imagen(c.obras[k]));
      collage.appendChild(celda);
    }
    const ver = document.createElement("span");
    ver.className = "abrir";
    ver.textContent = "Abrir tablero →";
    collage.appendChild(ver);
    const h = document.createElement("h3");
    h.textContent = c.nombre;
    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = `${cantidad(c.obras.length)} · ${haceCuanto(c.editado)}`;
    meta.title = "Última edición: " + larga(c.editado);
    a.append(collage, h, meta);
    li.appendChild(a);
    lista.appendChild(li);
  }

  // Nueva colección: lugar reservado, todavía sin funcionalidad
  const nueva = document.createElement("li");
  nueva.className = "pestana nueva";
  nueva.setAttribute("aria-hidden", "true");
  nueva.innerHTML = '<div class="collage">+</div><h3>Nueva colección</h3><p class="meta">próximamente</p>';
  lista.appendChild(nueva);
})();
