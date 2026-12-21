import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import fs from 'fs'; import path from 'path'
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const [src, dst] = process.argv.slice(2)
fs.mkdirSync(dst, { recursive: true })
for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.glb'))) {
  const doc = await io.read(path.join(src, f))
  for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression' || e.extensionName === 'EXT_meshopt_compression') e.dispose()
  await io.write(path.join(dst, f), doc)
  console.log(f, fs.statSync(path.join(dst, f)).size)
}
