# ⌨️ Monktyping

![macOS](https://img.shields.io/badge/macOS-14+-000000?logo=apple&logoColor=white)
![Swift](https://img.shields.io/badge/Swift-AppKit%20+%20WebKit-F05138?logo=swift&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![Dependencias](https://img.shields.io/badge/dependencias-0-success)
![Offline](https://img.shields.io/badge/100%25-offline-blueviolet)

**Un entrenador de mecanografía minimalista, rápido y 100 % offline para tu Mac.** Escribe, mide tus WPM y precisión en tiempo real, cambia entre 32 temas con vista previa en vivo, activa sonidos sintetizados al teclear y controla todo desde una paleta de comandos, sin cuentas, sin anuncios y sin internet.

Inspirada en la estética de Monkeytype, construida desde cero: un núcleo web **sin dependencias** (HTML + CSS + ES Modules, ~4.600 líneas) envuelto en una app nativa de macOS con AppKit + WKWebView, lista para llevar a iOS/iPadOS con SwiftUI o a Android/Windows con Capacitor.

## Ejecutar en tu Mac (Nativo)

Compila la app nativa (genera `Monktyping.app` en la raíz del proyecto) con `./build-macos.sh` y luego:
- Haz doble clic en **`Monktyping.app`** desde Finder, o
- Ejecuta en Terminal:
  ```bash
  open Monktyping.app
  ```

Si editas cualquier archivo en `web/` o `macos/`, recompila la app con:
```bash
./build-macos.sh
```

## Estructura del Proyecto

- `Monktyping.app/` — Aplicación nativa de macOS (AppKit + WKWebView + esquema `monktyping://`, barra de menús nativa y guardado automático en `~/Library/Application Support/Monktyping/state.json`).
- `web/` — Núcleo web modular sin dependencias (HTML5 + CSS3 + ES Modules) con el motor de escritura, 32 temas + editor personalizado, sintetizador de audio Web Audio API, keymap interactivo, gráficos SVG y paleta de comandos.
- `macos/` — Código fuente Swift (`Package.swift`, `main.swift`, generador de ícono `AppIcon.icns`).
- `apple/MonktypingUniversalApp.swift` — Wrapper SwiftUI universal listo para crear un target multiplataforma (macOS + iOS + iPadOS) en Xcode.
- `capacitor.config.json` y `package.json` — Configuración lista para envolver `web/` con Ionic/Capacitor si luego deseas compilar también para Android/Windows.

## Atajos de Teclado

- `Tab` (o `Tab` + `Enter`) — Reiniciar test
- `Esc` o `Cmd + Shift + P` (o `Cmd + K`) — Abrir Command Line (temas con vista previa en vivo, idiomas, modos, sonidos, funbox)
- `Cmd + R` — Nuevo test / `Cmd + Shift + R` — Repetir el mismo test
- `Cmd + ,` — Abrir Settings
- `Option + Backspace` — Borrar palabra actual
- `Shift + Enter` — Finalizar sesión en modo Zen
