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
    chef/              chat con el chef (respuestas simuladas hasta conectar la IA)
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

## Pendiente

- Backend (recetas, usuarios) y la IA real del chef; ahora los datos son los de los mockups.
- Fotos reales de las recetas (ahora son degradados provisionales).
- Editor de recetas, comparador de precios y moderación.
