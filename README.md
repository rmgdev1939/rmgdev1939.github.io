# R/DEV /NEXO

Sistema de R/DEV para negocios: web, marca y asistente virtual con KAI como agente.

- **Web pública:** https://rmgdev1939.github.io/nexo/
- **App (cuenta + admin):** https://rmgdev1939.github.io/nexo/app.html
- La raíz del sitio (`index.html`) redirige a `/nexo/`.

## Estructura

- `index.html` — redirección a `/nexo/` (página reversible).
- `nexo/index.html` — landing pública (precios y trabajos se hidratan desde Supabase).
- `nexo/app.html`, `nexo/app.js`, `nexo/config.js` — app: cuenta por usuario y clave, feed, explorar, chat con KAI, ideas, trabajos, contrataciones (pago + entrega) y panel admin.
- `nexo/vendor/supabase.js` — supabase-js v2 vendorizado.
- `cuenta.html`, `chamba/`, `demos/` — archivos heredados de la web anterior; no se enlazan ni se mantienen.

## Datos

- Supabase `rdev-nexo`: `profiles, services, posts, likes, follows, hires, works, ideas, messages, kai_settings` + bucket `works`.
- Precios en `services` (fuente única): Web $30 · Branding $15 · Asistente virtual $5/mes.
- La `anon key` es pública (va en `nexo/config.js`); la seguridad real está en RLS. No subir tokens ni claves privadas.

## Publicar

Push a `main` en `rmgdev1939/rmgdev1939.github.io`; GitHub Pages publica el sitio.
