# Entrenagochy v2 — Migración a Cloudflare Workers + D1

Esta rama (`v2-cloudflare`) adapta **Entrenagochy** para ejecutarse íntegramente en el plan **Free** de **Cloudflare Workers + Static Assets + D1 + Cron Triggers** (`0 €/mes` sin límite de créditos de despliegue ni de ancho de banda estático).

La rama `main` permanece intacta para Netlify mientras preparas y pruebas esta v2.

---

## Qué incluye esta arquitectura v2

- **Frontend estático (`dist/`)**: servido por Cloudflare Workers Static Assets con `not_found_handling: "single-page-application"` y ancho de banda estático ilimitado gratuito.
- **API en Cloudflare Worker (`worker/index.ts`)**: atiende tanto `/api/*` como `/.netlify/functions/*` (retrocompatibilidad automática con el frontend):
  - `mvp-state`, `mvp-vote`
  - `push-config`, `push-subscribe`, `push-unsubscribe`, `push-heartbeat`, `push-test`
  - `dev-telemetry`, `dev-export`
- **Base de datos compartida en Cloudflare D1 (`DB`)**: sustituye a Netlify Blobs (`mvp_votes`, `push_subscriptions`, `dev_logs`, `dev_players`). Las tablas se crean automáticamente al primer uso (y también están definidas en `worker/schema.sql`).
- **Recordatorios automáticos (Cron Trigger `0 * * * *`)**: cada hora revisa en zona horaria `Europe/Madrid` si toca enviar recordatorios Push:
  - Lunes a partir de las 10:00 → aviso de apertura de votaciones MVP de la semana.
  - Jugadoras inactivas ≥ 22 horas desde su último heartbeat → aviso diario de entreno (máx. 1 cada 22 horas).

---

## Pasos para desplegar desde GitHub en Cloudflare

### 1. Crear la base de datos D1 en Cloudflare
1. Entra en el panel de Cloudflare → **Storage & Databases** → **D1 SQL Database** → **Create**.
2. Nombre: `entrenagochy-db`.
3. Copia el **Database ID** que te genera Cloudflare.
4. En esta rama `v2-cloudflare`, actualiza `PARA_SUBIR_GITHUB/wrangler.jsonc` sustituyendo:
   ```jsonc
   "database_id": "REEMPLAZAR_CON_TU_D1_DATABASE_ID"
   ```
   por tu ID real (o bien ejecuta `npx wrangler d1 create entrenagochy-db` desde tu ordenador).
5. *(Opcional, porque el Worker crea las tablas solo la primera vez)*: puedes ejecutar el esquema manualmente con:
   ```bash
   npx wrangler d1 execute entrenagochy-db --remote --file=worker/schema.sql
   ```

### 2. Conectar el repositorio GitHub en Cloudflare Workers
1. Ve a **Compute (Workers)** → **Create** → **Import a repository** (conecta `ismacer95/Entrenagochy`).
2. Selecciona la rama **`v2-cloudflare`** (así no afecta a tu web actual en Netlify de `main`).
3. Configura los ajustes de compilación (**Workers Builds**):
   - **Root directory**: `PARA_SUBIR_GITHUB`
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`

### 3. Añadir variables secretas (Secrets) en el Worker
En Cloudflare → tu Worker `entrenagochy` → **Settings** → **Variables and Secrets** → añade como **Secret** (texto cifrado):

- `VAPID_PUBLIC_KEY`: clave pública VAPID (Base64URL).
- `VAPID_PRIVATE_KEY`: clave privada VAPID (Base64URL).
- `VAPID_SUBJECT`: por ejemplo `mailto:entrenagochy@futurvilamarxant.es`.
- `DEV_EXPORT_PASSWORD` *(opcional)*: si quieres sobrescribir la contraseña por defecto del panel Dev Export.

> Consejo: usa exactamente las mismas claves VAPID que ya tenías en Netlify para que los dispositivos ya suscritos mantengan su suscripción sin errores al cambiar de dominio o al reinstalar la PWA.

### 4. Comandos locales útiles (desde `PARA_SUBIR_GITHUB`)
```bash
npm install
npm run lint        # Comprueba TypeScript de frontend y Worker
npm run build       # Compila el frontend en dist/
npx wrangler dev    # Prueba local con D1 simulado
npx wrangler deploy # Despliegue manual desde terminal
```
