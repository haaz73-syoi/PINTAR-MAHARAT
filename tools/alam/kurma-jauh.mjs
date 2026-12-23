// Pokok kurma jauh: batang dan pelepah yang sama, segi tiga dikurangkan. node kurma-jauh.mjs <asal> <hasil>
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dequantize, simplifyPrimitive, weldPrimitive, prune } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const d = await io.read(process.argv[2]); await d.transform(dequantize())
for (const n of d.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue
  if (['buah', 'tandan'].includes(n.getName())) { n.dispose(); m.dispose(); continue }
  for (const p of m.listPrimitives()) { const a = p.getIndices().getCount() / 3; weldPrimitive(p, {}); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: n.getName() === 'batang' ? 0.16 : 0.3, error: 0.03, lockBorder: false }); console.log(n.getName(), a, '->', p.getIndices().getCount() / 3) } }
// Tekstur dipasang oleh permainan, jadi simpan peta UV; tanpa mampatan supaya skala nod kekal 1.
await d.transform(prune({ keepAttributes: true })); await io.write(process.argv[3], d)
