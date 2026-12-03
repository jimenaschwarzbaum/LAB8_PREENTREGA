/* Flecha de regreso: vuelve a la página anterior (con su estado: búsqueda, vista, obra elegida).
   Si la página se abrió directamente, usa el href del enlace como destino. */
document.querySelectorAll("a.volver").forEach((a) => {
  a.addEventListener("click", (e) => {
    if (history.length > 1) {
      e.preventDefault();
      history.back();
    }
  });
});
