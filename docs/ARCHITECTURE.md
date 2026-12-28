# Arquitectura — Transmi Surfers

## Decisiones base
- **Escala comprimida 1:8 en espacio y en tiempo.** 1 m físico = 8 m virtuales; 1 s real = 8 s virtuales.
  Las velocidades quedan coherentes (un bus a 14 m/s físicos son ~50 km/h virtuales) y 10 km virtuales
  equivalen a 1.250 m de mundo recorrible. Todo sale de `shared/dims.json` y `src/config/game.ts`.
- **Red ficticia inspirada en Bogotá.** Los portales llevan los nombres pedidos; estaciones, servicios,
  distancias y tarifas son inventados. No se usan datos ni marcas oficiales.
- **Mundo por corredores.** Polilíneas suavizadas (`transport/geometry`), estaciones en el separador central,
  buses con puertas a la izquierda, tráfico mixto, ciclovía, andén y edificios. Se carga por sectores de 80 m.
- **Marco local de corredor:** X = avance, Y = arriba, Z = derecha. Buses y vehículos miran a +X; personajes a +Z.
- **Interior del bus en un "escenario" físico aparte.** Los colliders del interior viven quietos en y = -500.
  Al abordar, el jugador pasa a coordenadas locales del bus y se dibuja con la matriz de la sección en la que va.
  Así no hay problemas de física sobre plataformas móviles.
- **Física a paso fijo (60 Hz)** separada del render, con interpolación.
- **Ciudad en `BatchedMesh`** (un material, color + AO horneado por vértice, culling por objeto).
  **Multitud en `InstancedMesh`** con animación horneada en textura de huesos.
- **Modelos propios** generados con Blender por script (`tools/blender`), exportados a GLB.
- **Sin audio.** Se retiró por decisión del usuario (2026-12-26). El juego sigue emitiendo eventos `sfx` y `say` por `core/events`;
  `Game.sound` es el punto de conexión si algún día se agrega. Los avisos salen como subtítulos.
- **Caras de los modelos.** `tools/blender/lib.py` (`orient`) voltea las piezas cerradas con volumen negativo antes de hornear el AO:
  el motor descarta las caras traseras y una pieza invertida se ve hueca y oscura.

## Capas
| Carpeta | Responsabilidad |
|---|---|
| `config/` | Balance, tarifas, dificultades, perfiles, objetos, historia |
| `core/` | RNG con semilla, bus de eventos, utilidades |
| `transport/` | Red, geometría, planificador (Dijkstra), flota autónoma. Sin Three ni DOM |
| `mission/` | Generación de misiones y puntaje. Sin Three ni DOM |
| `events/` | Director de eventos y catálogo |
| `physics/` | Rapier: mundo, controlador, rayos |
| `world/` | Sectores, vías, estaciones, tráfico, clima, cielo |
| `render/` | Motor, cámara, personajes, multitud, buses, partículas |
| `game/` | Orquestador de una partida |
| `state/` | Zustand: perfil guardado y estado de sesión para la UI |
| `ui/` | React: menús, HUD, celular, táctil |
