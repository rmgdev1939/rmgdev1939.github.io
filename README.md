# R/DEV /NEXO

Sistema de R/DEV para negocios: web, marca y asistente virtual con KAI como agente.

- **Web pública:** https://nxo.qd.je/
- **App (cuenta + admin):** https://nxo.qd.je/app.html
- Dominio propio en `CNAME` (`nxo.qd.je`); el sitio se sirve en la raíz.

## Estructura

- `index.html` — landing pública (precios y trabajos se hidratan desde Supabase).
- `app.html`, `app.js`, `config.js` — app: cuenta por usuario y clave, feed, explorar, chat con KAI, ideas, trabajos, contrataciones (pago + entrega) y panel admin.
- `assets/`, `vendor/supabase.js` — imágenes del sitio y supabase-js v2 vendorizado.
- `nexo/index.html`, `nexo/app.html` — redirecciones desde las direcciones viejas (`/nexo/…`) a la nueva raíz.
- `cuenta.html`, `chamba/`, `demos/` — archivos heredados de la web anterior; no se enlazan ni se mantienen.

## Datos

- Supabase `rdev-nexo`: `profiles, services, posts, likes, follows, hires, works, ideas, messages, kai_settings` + bucket `works`.
- Precios en `services` (fuente única): Web $30 · Branding $15 · Asistente virtual $5/mes.
- La `anon key` es pública (va en `config.js`); la seguridad real está en RLS. No subir tokens ni claves privadas.

## Publicar

Push a `main` en `rmgdev1939/rmgdev1939.github.io`; GitHub Pages publica el sitio en https://nxo.qd.je/.
