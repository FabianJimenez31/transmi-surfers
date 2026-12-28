#!/usr/bin/env bash
# Genera todos los modelos GLB en paralelo. Requiere Blender 5.x (BLENDER=ruta para cambiarla).
set -euo pipefail
cd "$(dirname "$0")/.."
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
mkdir -p tools/out public/models
pids=()
for f in ${1:-characters bus buildings street vehicles}; do
  ( "$B" -b --factory-startup -P "tools/blender/$f.py" > "tools/out/$f.build.log" 2>&1
    case $f in buildings) n=city;; *) n=$f;; esac
    npx gltf-transform meshopt "tools/out/${n}_raw.glb" "public/models/$n.glb" --level medium \
      --quantize-position 14 --quantize-normal 10 --quantize-color 12 --quantize-texcoord 12 --quantize-weight 8 >> "tools/out/$f.build.log" 2>&1 ) &
  pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
grep -h EXPORT tools/out/*.build.log; ls -la public/models
