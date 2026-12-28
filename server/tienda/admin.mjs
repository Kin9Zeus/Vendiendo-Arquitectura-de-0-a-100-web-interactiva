/**
 * Panel mínimo de UVA (protegido con usuario y clave): ventas, datos de envío,
 * descargas en CSV y estado de las PQR. Sin JavaScript; solo lo necesario.
 */
import { esc } from './correos.mjs';
import { pesos, TIPOS_PQR } from './catalogo.mjs';

const fecha = (ms) => (ms ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bogota' }).format(ms) : '—');

export const CSP_ADMIN = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

export function paginaAdmin({ estado, pedidos, pqr }) {
  // Los totales cuentan solo el modo actual; la tabla muestra todo, con su etiqueta
  const pagados = pedidos.filter((p) => p.estado === 'pagado' && Boolean(p.prueba) === estado.prueba);
  const filas = [...pedidos].reverse().filter((p) => p.estado !== 'creado').map((p) => `<tr>
<td><b>${esc(p.pedido)}</b>${p.prueba ? ' <i>prueba</i>' : ''}${p.sobrecupo ? ' <i>sobre cupo</i>' : ''}</td>
<td>${esc(fecha(p.pagado ?? p.creado))}</td><td>${esc(p.estado)}</td>
<td>${esc(p.nombre ?? '—')}<br><small>${esc(p.correo)}</small></td>
<td>${p.direccion ? `${esc(p.direccion)} ${esc(p.complemento)}<br><small>${esc(p.ciudad)}, ${esc(p.departamento)} · ${esc(p.telefono)}</small>` : '<i>sin datos todavía</i>'}</td>
<td>${esc(p.dedicatoria_para ?? '')}<br><small>${esc(p.dedicatoria_nota ?? '')}</small></td></tr>`).join('');
  const solicitudes = [...pqr].reverse().map((f) => `<tr>
<td><b>${esc(f.radicado)}</b><br><small>${esc(fecha(f.fecha))}</small></td>
<td>${esc(TIPOS_PQR.find(([k]) => k === f.tipo)?.[1] ?? f.tipo)}</td>
<td>${esc(f.nombre)}<br><small>${esc(f.correo)}</small></td>
<td>${esc(f.mensaje)}</td>
<td>${esc(new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' }).format(f.vence))}</td>
<td><b>${esc(f.estado)}</b><form method="post" action="/api/tienda/admin/pqr"><input type="hidden" name="radicado" value="${esc(f.radicado)}">
<button name="estado" value="en trámite">En trámite</button> <button name="estado" value="respondida">Respondida</button></form></td></tr>`).join('');

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Ventas · UVA Libros</title>
<style>body{font:15px/1.45 system-ui,sans-serif;margin:0;background:#fff7cc;color:#0d0d0d}header{background:#6f3ff0;color:#fff;padding:20px 24px;border-bottom:3px solid #0d0d0d}h1{margin:0;font-size:24px}h2{margin:28px 24px 10px}main{padding-bottom:40px}.k{display:flex;flex-wrap:wrap;gap:12px;margin:20px 24px}.k div{background:#fff;border:2px solid #0d0d0d;box-shadow:4px 4px 0 #0d0d0d;padding:12px 18px}.k b{display:block;font-size:28px}.t{margin:0 24px;overflow-x:auto;background:#fff;border:2px solid #0d0d0d}table{border-collapse:collapse;width:100%;min-width:760px}th,td{text-align:left;vertical-align:top;padding:9px 11px;border-bottom:1px solid #d9d9d4}th{font-size:11px;letter-spacing:.1em;text-transform:uppercase}a.b,button{display:inline-block;background:#c6f134;border:2px solid #0d0d0d;color:#0d0d0d;font-weight:700;padding:6px 12px;cursor:pointer;text-decoration:none;font-size:13px}form{margin-top:6px}i{color:#b31d0d}</style></head><body>
<header><h1>Preventa · Vendiendo arquitectura de 0 a 100</h1></header><main>
<div class="k"><div><b>${pagados.length}</b>pagados (de ${esc(estado.cupo)})</div><div><b>${esc(pesos(pagados.reduce((s, p) => s + p.total, 0)))}</b>recaudado</div><div><b>${pagados.filter((p) => !p.nombre).length}</b>sin datos de envío</div><div><b>${pqr.filter((f) => f.estado !== 'respondida').length}</b>PQR abiertas</div></div>
<div class="k"><a class="b" href="/api/tienda/admin/pedidos.csv">Descargar pedidos (Excel/CSV)</a> <a class="b" href="/api/tienda/admin/pqr.csv">Descargar PQR</a></div>
<h2>Pedidos</h2><div class="t"><table><thead><tr><th>Pedido</th><th>Fecha</th><th>Estado</th><th>Comprador</th><th>Envío</th><th>Dedicatoria</th></tr></thead><tbody>${filas || '<tr><td colspan="6">Todavía no hay pedidos.</td></tr>'}</tbody></table></div>
<h2>Peticiones, quejas y reclamos</h2><div class="t"><table><thead><tr><th>Radicado</th><th>Tipo</th><th>Quién</th><th>Mensaje</th><th>Responder antes del</th><th>Estado</th></tr></thead><tbody>${solicitudes || '<tr><td colspan="6">No hay solicitudes.</td></tr>'}</tbody></table></div>
</main></body></html>`;
}
