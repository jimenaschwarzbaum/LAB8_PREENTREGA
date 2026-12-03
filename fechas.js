/* Fechas en castellano, compartidas por perfil.js y tablero.js */
window.FECHAS = (() => {
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const aFecha = (s) => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); };
  const larga = (s) => { const f = aFecha(s); return `${f.getDate()} de ${MESES[f.getMonth()]} de ${f.getFullYear()}`; };
  function haceCuanto(s) {
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const dias = Math.round((hoy - aFecha(s)) / 86400000);
    if (dias <= 0) return "editada hoy";
    if (dias === 1) return "editada ayer";
    if (dias < 14) return `editada hace ${dias} días`;
    if (dias < 60) return `editada hace ${Math.round(dias / 7)} semanas`;
    const meses = Math.round(dias / 30);
    return meses < 12 ? `editada hace ${meses} meses` : `editada el ${larga(s)}`;
  }
  const cantidad = (n) => `${n} ${n === 1 ? "obra" : "obras"}`;
  return { larga, haceCuanto, cantidad };
})();
