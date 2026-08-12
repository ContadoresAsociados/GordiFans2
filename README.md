# GordiFans2

Aplicación móvil hecha con **Expo / React Native** para una red social de creadoras de contenido: feed, perfiles, seguidores, comentarios, reacciones, monedas virtuales (coins), regalos, suscripciones/planes exclusivos y colaboraciones con marcas. El backend usa **Firebase** (Auth, Firestore y Storage).

## Requisitos previos

- [Node.js](https://nodejs.org/) 18 o superior
- npm (viene con Node)
- [Expo CLI](https://docs.expo.dev/versions/v54.0.0/) (se ejecuta con `npx`, no requiere instalación global)
- Para probar en un dispositivo físico: la app [Expo Go](https://expo.dev/go) (Android/iOS)
- Opcional: Android Studio (emulador Android) o Xcode (simulador iOS, solo macOS)

## Instalación

```bash
git clone https://github.com/ContadoresAsociados/GordiFans2.git
cd GordiFans2
npm install
```

## Configuración de Firebase

La configuración de Firebase (Auth, Firestore, Storage) se encuentra en `App.js`. El proyecto ya incluye una configuración funcional para desarrollo. Si necesitas apuntar a tu propio proyecto de Firebase, reemplaza el objeto `firebaseConfig` en `App.js` con las credenciales de tu consola de Firebase.

## Ejecutar el proyecto

```bash
npm start        # inicia el servidor de desarrollo de Expo
npm run android  # abre en un emulador/dispositivo Android
npm run ios      # abre en un simulador/dispositivo iOS (requiere macOS)
npm run web      # abre la versión web en el navegador
```

Al ejecutar `npm start` se abrirá Expo Dev Tools; puedes escanear el código QR con la app Expo Go para probar en tu teléfono.

## Pruebas

El proyecto usa [Jest](https://jestjs.io/) para pruebas unitarias (lógica en `utils/`):

```bash
npm test
```

## Estructura del proyecto

```
App.js              Componente principal de la app (pantallas y lógica)
index.js            Punto de entrada de Expo
app.json            Configuración de Expo (nombre, iconos, splash, EAS)
assets/             Íconos, splash screen y logo
utils/               Lógica auxiliar reutilizable (ej. socialLogic.js)
tests/              Pruebas unitarias (Jest)
docs/               Documentación pública (ej. página de privacidad)
.github/workflows/  Automatizaciones de CI/CD (GitHub Actions)
PRIVACY.md          Política de privacidad
```

## Documentación de Expo

Este proyecto usa Expo SDK 54. Consulta la documentación específica de esta versión antes de hacer cambios:
https://docs.expo.dev/versions/v54.0.0/

## Privacidad

Consulta [`PRIVACY.md`](./PRIVACY.md) para la política de privacidad de la aplicación.
