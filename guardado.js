/* Guardado de obras en colecciones (compartido por inicio.js, perfil.js y tablero.js).
   Las colecciones base están en data/colecciones.js; las nuevas y los cambios se guardan en este navegador.
   Cada tablero guarda su estado en "trasluz-tablero-<id>": { pos, elems, extra, quitadas, editado }. */
window.GUARDADO = (() => {
  const CLAVE_NUEVAS = "trasluz-colecciones-nuevas";
  const leer = (k, porDefecto) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return v ?? porDefecto; } catch (_) { return porDefecto; }
  };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };
  const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const slug = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "coleccion";

  const claveTablero = (id) => "trasluz-tablero-" + id;
  function estado(id) {
    const d = leer(claveTablero(id), {}) || {};
    if (!d.pos && !d.elems && !d.extra && !d.quitadas) return { pos: d, elems: [], extra: [], quitadas: [], editado: null }; // formato anterior
    return { pos: d.pos || {}, elems: d.elems || [], extra: d.extra || [], quitadas: d.quitadas || [], editado: d.editado || null };
  }
  function guardarEstado(id, est) { est.editado = hoy(); escribir(claveTablero(id), est); }

  const nuevas = () => leer(CLAVE_NUEVAS, []) || [];
  const colecciones = () => [...(window.COLECCIONES || []), ...nuevas()];
  const buscar = (id) => colecciones().find((c) => c.id === id);

  /** Números de inventario de las obras de una colección, con lo agregado y quitado en este navegador */
  function obras(c) {
    const e = estado(c.id);
    return [...c.obras, ...e.extra.filter((n) => !c.obras.includes(n))].filter((n) => !e.quitadas.includes(n));
  }
  function editado(c) { const e = estado(c.id); return e.editado && e.editado > c.editado ? e.editado : c.editado; }
  const contiene = (c, inv) => obras(c).includes(inv);
  const guardadaEnAlguna = (inv) => colecciones().some((c) => contiene(c, inv));

  function agregar(c, inv) {
    const e = estado(c.id);
    e.quitadas = e.quitadas.filter((x) => x !== inv);
    if (!c.obras.includes(inv) && !e.extra.includes(inv)) e.extra.push(inv);
    guardarEstado(c.id, e);
  }
  function quitar(c, inv) {
    const e = estado(c.id);
    e.extra = e.extra.filter((x) => x !== inv);
    if (c.obras.includes(inv) && !e.quitadas.includes(inv)) e.quitadas.push(inv);
    delete e.pos[inv];
    guardarEstado(c.id, e);
  }
  function crear(nombre) {
    const lista = nuevas();
    const c = { id: slug(nombre) + "-" + Date.now().toString(36).slice(-4), nombre: String(nombre).trim(), editado: hoy(), obras: [] };
    lista.push(c);
    escribir(CLAVE_NUEVAS, lista);
    return c;
  }

  return { colecciones, buscar, obras, editado, contiene, guardadaEnAlguna, agregar, quitar, crear };
})();
