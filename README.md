# CRM Demo – Gestión de mostrador

Demo interactiva y genérica de un CRM de mostrador para registrar ventas, controlar stock y hacer cierre de caja.

- **Tipo:** demo 100% estática (HTML/CSS/JS). No usa servidor ni base de datos real.
- **Datos:** todo se guarda solo en el navegador de quien la usa. No se envía información a ningún lado.

## Probar la demo

1. Abrí `index.html` en el navegador (o publicala con GitHub Pages).
2. Iniciá sesión con:
   - **Usuario:** `admin`
   - **Contraseña:** `buffet2026`

Podés cargar ventas, anular tickets, ajustar stock, registrar gastos y hacer cierres de caja. Todo es de ejemplo.

## Restablecer

Usá el botón **“Restablecer demo”** (franja superior) para volver al estado inicial. También se puede borrar el almacenamiento del navegador.

## Publicar en GitHub Pages (para compartir un enlace)

1. Creá un repositorio nuevo en GitHub (por ejemplo `crm-demo`).
2. Subí el contenido de esta carpeta a la rama `main`.
3. En GitHub: **Settings → Pages → Deploy from a branch → main / (root)**.
4. El enlace quedará como `https://<tu-usuario>.github.io/crm-demo/`.

## Desarrollo

```bash
npm test
```

## Estructura

- `index.html` – interfaz
- `assets/styles.css` – estilos
- `js/config.js` – configuración (modo demo activado)
- `js/core.js` – lógica pura (precios, fechas, KPIs, carrito)
- `js/mock.js` – datos de ejemplo y almacenamiento local
- `js/api.js` – cliente de datos (usa el mock en modo demo)
- `js/app.js` – UI
- `tests/` – tests (`node --test`)
