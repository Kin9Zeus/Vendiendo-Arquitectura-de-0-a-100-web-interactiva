/**
 * Límite de peticiones por IP con ventana deslizante, en memoria. Las IP se
 * guardan solo como huella; al reiniciar se descarta todo.
 */
export function crearLimites({ huella, reloj = () => Date.now() }) {
  const marcas = new Map();
  return {
    /** true si la petición cabe. reglas: [[max, ventanaMs], …] */
    permitir(cubo, ip, reglas) {
      const clave = `${cubo}|${huella(ip)}`;
      const t = reloj();
      const mayor = Math.max(...reglas.map(([, v]) => v));
      const lista = (marcas.get(clave) || []).filter((m) => t - m < mayor);
      const cabe = reglas.every(([max, ventana]) => lista.filter((m) => t - m < ventana).length < max);
      if (cabe) lista.push(t);
      marcas.set(clave, lista);
      if (marcas.size > 50_000) for (const k of [...marcas.keys()].slice(0, 10_000)) marcas.delete(k);
      return cabe;
    },
    /** Cuántas marcas hay sin añadir una (para bloquear tras fallos). */
    contar(cubo, ip, ventana) {
      const t = reloj();
      return (marcas.get(`${cubo}|${huella(ip)}`) || []).filter((m) => t - m < ventana).length;
    },
  };
}
