/* Perfil de usuario y sus colecciones.
   DATOS DE EJEMPLO: hasta que exista el guardado real, el usuario y sus colecciones son simulados.
   Cada colección guarda los números de inventario de sus obras y la fecha de su última edición (AAAA-MM-DD). */
window.USUARIO = {
  nombre: "Verónica Camblor",
  usuario: "@usuario",
  bio: "Estudiante de arte.",
  desde: 2025,
};

window.COLECCIONES = [
  { id: "antologia", nombre: "Antología · N° 12", editado: "2026-11-17", obras: ["11950", "11563", "11606", "11608", "11780"] },
  { id: "retratos", nombre: "Retratos", editado: "2026-11-02", obras: ["3681","1889","8652","1962","6104","6855","6653","5073","1900","5875","2778","10696","8555","1761","11058","11793-12-12","11123","11880"] },
  { id: "rio-y-costa", nombre: "Río y costa", editado: "2026-10-21", obras: ["2247","2275","5073","6833","8294","11604","11946","10921","11769","11617","11646"] },
  { id: "buenos-aires", nombre: "Buenos Aires", editado: "2026-09-30", obras: ["8502","6412","9406","2259","11112","11672","9909","11002","9852","9945","11777","11614","11708"] },
  { id: "abstraccion", nombre: "Abstracción", editado: "2026-08-14", obras: ["7844","7299","7501","7167","7985","7830","7839","11099","9333"] },
];
