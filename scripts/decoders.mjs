// Keep WASM utilities matched to the installed Three.js version and stage AR models.
import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
for (const [target, source, files] of [
  ['models/draco', 'draco/gltf', ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']],
  ['textures/basis', 'basis', ['basis_transcoder.js', 'basis_transcoder.wasm']],
]) {
  const dir = 'public/assets/' + target
  await mkdir(dir, { recursive: true })
  for (const file of files)
    await copyFile('node_modules/three/examples/jsm/libs/' + source + '/' + file, dir + '/' + file)
}
if (existsSync('exports')) {
  const arDir = 'public/assets/ar'
  await mkdir(arDir, { recursive: true })
  for (const file of await readdir('exports')) {
    if (/\.(glb|usdz)$/.test(file)) await copyFile('exports/' + file, arDir + '/' + file)
  }
}
