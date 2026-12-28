/**
 * En Railway el volumen se monta como root. Si el proceso arranca como root,
 * prepara la carpeta de datos y baja a un usuario sin privilegios antes de
 * abrir puertos o archivos.
 */
import { mkdirSync, readdirSync, chownSync } from 'node:fs';
import { join } from 'node:path';

const NODE_UID = 1000; // usuario «node» de la imagen oficial

export function soltarPrivilegios(env = process.env) {
  if (process.getuid?.() !== 0) return false;
  const dir = env.DATA_DIR || env.RAILWAY_VOLUME_MOUNT_PATH;
  if (dir) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    chownSync(dir, NODE_UID, NODE_UID);
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      if (f.isFile()) chownSync(join(dir, f.name), NODE_UID, NODE_UID);
    }
  }
  process.setgroups([NODE_UID]);
  process.setgid(NODE_UID);
  process.setuid(NODE_UID);
  return true;
}
