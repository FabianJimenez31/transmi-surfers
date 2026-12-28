# Transmi Surfers

**Bogotá no espera.** Videojuego 3D en tercera persona para navegador: sales de un portal, cruzas una Bogotá de ficción en bus articulado y llegas a tu cita antes de la hora límite.

## Jugar

Requiere Node 20 o superior y un navegador con WebGL 2.

```bash
npm install
npm run dev        # http://localhost:5179
npm run build      # revisa tipos y compila en dist/
npm run preview    # sirve dist/ en http://localhost:5180
```

Para probarlo en un celular de la misma red: `npm run dev -- --host`. `dist/` es estático y sirve en cualquier alojamiento web.

| Tecla | Acción | Tecla | Acción |
|---|---|---|---|
| W A S D | Moverse | Tab | Celular |
| Ratón | Cámara | M | Mapa |
| Shift | Correr | 1 2 3 | Decidir en imprevistos |
| Espacio | Saltar | Z X C V | Usar objetos |
| E | Interactuar | Esc | Pausa |
| F | Agarrarse o preguntar | | |

En pantallas táctiles hay palanca, cámara con el dedo y botones de correr, saltar, interactuar, agarrarse, celular, mapa y pausa.

## Estado de las funciones

**Operativo**

- Menú con ciudad animada, historia de 8 capítulos, desafíos diarios, personajes, personalización, logros, ranking local, configuración, tutorial y continuar partida.
- 2 personajes por 4 perfiles, con estadísticas y misiones propias.
- 5 dificultades que cambian margen de tiempo, pasajeros, plata, frecuencia, trancón y eventos.
- Portal Suba completo, con red de 9 portales, expresos, corrientes y transbordos.
- Buses autónomos con puertas, interior recorrible, sillas, barandas y frenazos.
- Tarjeta, recarga, torniquetes, tiendas, objetos e historial de viajes.
- 23 eventos con decisiones y consecuencias, lluvia, hora del día, tráfico y peatones.
- Navegación con recálculo, celular, mapa y minimapa. Guardado en el navegador.

**Parcial**

- Los otros 8 portales se pueden jugar de principio a fin, pero comparten el modelo de estación y no tienen misiones propias. En el selector dicen «en prueba».
- El rendimiento se midió en un Mac de escritorio (60 FPS a 1024×576 y 1280×720). Los controles táctiles se probaron con emulación, no en un celular físico.

**Desactivado**

- Sonido y música. El juego es silencioso; los avisos y diálogos salen como subtítulos.

**Futuro**

- Escenarios y misiones propias para los otros portales.

## Estructura

```
shared/        medidas comunes a los modelos y al juego
public/models  modelos GLB
src/config     dificultad, perfiles, objetos, historia, logros
src/transport  red, rutas, planificador y flota
src/world      vías, ciudad, estaciones, clima, tráfico
src/npc        peatones, filas y pasajeros
src/player     entrada, movimiento y cámara
src/physics    Rapier e interior del bus
src/events     imprevistos
src/mission    generación de misiones y puntaje
src/game       orquestador, navegación, tutorial, recompensas
src/render     motor, materiales, personajes, buses
src/state      sesión y perfil guardado
src/ui         pantallas, HUD y controles táctiles
tools/         modelos por script (Blender 5, solo para regenerarlos)
tests/         unitarias y partidas completas en navegador
```

El detalle técnico está en [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Pruebas

```bash
npm test                                  # red, flota, misiones y física
npm run dev                               # en otra terminal
npm run test:e2e                          # criterios de aceptación en Chrome, sin sonido
node tests/e2e/run.mjs victoria tactil    # solo algunos escenarios
```

Los nombres de estaciones, rutas y servicios son de ficción. El proyecto no tiene relación con el operador real del sistema.
