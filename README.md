# Tenique

App de recetas web, responsive y instalable (PWA): en el móvil se comporta como una app nativa con barra de pestañas, y en escritorio pasa a barra lateral con buscador arriba.

## Arrancar

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # comprueba tipos y genera dist/ con el service worker
npm run preview   # sirve dist/ para probar la PWA
npm run lint      # oxlint
npm run format    # oxfmt (formatea todo el proyecto)
npm run format:check
```

## Stack

- **Vite 8 + React 19 + TypeScript**
- **oxlint** + **oxfmt** para lint y formato
- **React Router** (rutas en `src/app/router.tsx`)
- **vite-plugin-pwa**: manifiesto, iconos y service worker con precarga (funciona sin conexión)
- CSS propio con tokens (`src/styles/tokens.css`), modo claro/oscuro automático con `light-dark()`
- Fuentes Inter e Inter Tight servidas desde el propio proyecto (`@fontsource-variable`)

## Estructura (por funcionalidad)

```
src/
  app/                 router y esqueleto (AppShell: tabbar móvil / sidebar escritorio)
  features/
    home/              "Para ti"
    search/            buscador con filtros y recetas ocultas por alergias
    recipes/           dominio (tipos, formato de cantidades), datos de ejemplo, tarjeta y ficha
    cooking/           modo cocina paso a paso (mantiene la pantalla encendida)
    chef/              chat con el Chef IA (Gemini vía la Edge Function chef-chat)
    shopping-list/     lista de la compra (se guarda en el dispositivo)
    my-kitchen/        guardadas, mis recetas y colecciones
    profile/           perfil (alergias, favoritos) y onboarding de alergias
  shared/
    mascot/            Robot Chef: <tenique-chef> + envoltorio React <RobotChef>
    ui/                iconos y foto provisional
    hooks/
```

El código, los nombres de archivos, carpetas y rutas están en inglés. Los textos que ve el usuario están en español.

El punto de corte entre móvil y escritorio está en **900 px**.

## Mascota: Robot Chef

`src/shared/mascot/chef-robot.js` es el Web Component `<tenique-chef>` (imagen WebP por estado + capas CSS/SVG). En React se usa así:

```tsx
<RobotChef state="think" size="160px" />
```

Las imágenes están en `public/chef/`, una por estado (lienzo 1024×1024, fondo transparente): `idle` (reposo), `wave` (saluda), `listen` (escucha), `think` (piensa), `talk` (habla), `perfect` (¡perfecto!), `serve` (sirve el plato), `stir` (remueve), `cool` (chulo), `love` (le encanta) y `alert` (aviso de alergia).

Para cambiar una, genera la imagen con el mismo encuadre sobre el fondo teal liso, quítale el fondo y guárdala como `public/chef/<state>.webp`.

## Backend: Supabase + Cloudflare R2

- **Supabase** (plan Free): base de datos Postgres, cuentas (email y contraseña, Google, recuperar contraseña) y perfil.
- **Cloudflare R2**: fotos (perfil y, más adelante, recetas). La app pide una URL firmada a la Edge Function `r2-upload-url` y sube la foto directamente a R2; las claves de R2 nunca llegan al navegador.
- Sin claves en `.env.local` la app funciona en **modo invitado**: todo se guarda en el dispositivo.
- Al entrar por primera vez en un dispositivo, sus favoritos (y, en una cuenta nueva, sus preferencias) se suben a la cuenta.
- **Chef IA**: la app llama a la Edge Function `chef-chat`, que pregunta a **Google Gemini** con la clave guardada como secreto. Le pasa la conversación, las alergias y la dieta del perfil y el catálogo, y devuelve el texto y las recetas que sugiere (la app vuelve a quitar las que choquen con las alergias). Hay 10 mensajes al día por usuario, contados en `chef_usage` (vuelven a las 00:00, hora de Canarias). Sin sesión, el chef responde con recetas del catálogo sin IA.
- Las alergias son datos de salud (RGPD art. 9): van en `user_health`, solo visibles para su dueño, y solo se suben si el usuario lo acepta en su perfil.

```
supabase/
  migrations/           esquema (profiles, user_health, favorites, media) con RLS
  functions/
    r2-upload-url/      firma subidas a R2 para usuarios con sesión
    chef-chat/          Chef IA con Gemini (límite diario en chef_usage)
  config.toml
src/
  shared/lib/supabase.ts       cliente (null si no hay claves)
  shared/media/uploadImage.ts  comprime a WebP y sube a R2
  features/auth/               sesión, entrar, registro, recuperar y nueva contraseña
  features/profile/            ProfileContext (sincroniza con Supabase) y ProfilePage
```

### Configurar

1. Copia `.env.example` a `.env.local` y pon la URL y la clave publicable de Supabase.
2. Aplica el esquema y despliega la función:
   ```bash
   npx supabase login
   npx supabase link --project-ref <id-del-proyecto>
   npx supabase db push
   npx supabase functions deploy r2-upload-url
   npx supabase functions deploy chef-chat
   ```
3. Secretos de las funciones (Supabase > Edge Functions > Secrets): los de `supabase/functions/.env.example`. Para el chef, `GEMINI_API_KEY` (de [Google AI Studio](https://aistudio.google.com/apikey)) y, si quieres otro modelo, `GEMINI_MODEL`.
4. En Supabase > Authentication > URL Configuration: _Site URL_ con la URL de la app y, en _Redirect URLs_, `http://localhost:5173/**` y la URL de producción con `/**`.

## Pendiente

- Recetas, lista de la compra y colecciones en la nube; ahora las recetas son las de los mockups.
- Gemini: el plan gratuito sirve para desarrollar, pero para abrir la app a usuarios del EEE/Reino Unido/Suiza las condiciones de Google piden usar el plan de pago (activar facturación en AI Studio).
- RGPD: borrar la cuenta (con sus fotos de R2) y exportar los datos.
- Fotos reales de las recetas (ahora son degradados provisionales).
- Editor de recetas, comparador de precios y moderación.
