import * as THREE from 'three'

/*
 * What the things on the mission table are made of. A model brings its own colour and soft shade in the
 * vertices; here each kind of matter gets its grain over that, from pictures the world has already
 * fetched, divided by their own mean so they change the pattern and not the colour.
 */
const DIR = '/textures/madinah/'
export const MEJA_TEX = {
  kayu: `${DIR}rough_wood_diff.webp`,
  kayuN: `${DIR}rough_wood_nor_gl.webp`,
  papan: `${DIR}weathered_brown_planks_diff.webp`,
  papanN: `${DIR}weathered_brown_planks_nor_gl.webp`,
  kainN: `${DIR}khemah_kain_nrm.webp`,
  dinding: `${DIR}clay_plaster_diff.webp`,
  dindingN: `${DIR}clay_plaster_nor_gl.webp`,
  pasirN: `${DIR}pasir_lembut_nrm.webp`,
  kulit: '/hud/kulit.webp',
  kertas: '/hud/perkamen.webp',
}
export type MejaTex = Record<keyof typeof MEJA_TEX, THREE.Texture>

/** Average colour of a picture in straight (linear) numbers. */
function purata(t: THREE.Texture): [number, number, number] {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(t.image as CanvasImageSource, 0, 0, 32, 32)
  const p = ctx.getImageData(0, 0, 32, 32).data
  const n = [0, 0, 0]
  for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) n[k] += (p[i + k] / 255) ** 2.2
  return n.map((v) => Math.max(0.02, v / (p.length / 4))) as [number, number, number]
}

const ulang = (t: THREE.Texture, warna: boolean) => {
  const c = t.clone()
  c.wrapS = c.wrapT = THREE.RepeatWrapping
  c.colorSpace = warna ? THREE.SRGBColorSpace : THREE.NoColorSpace
  c.anisotropy = 8
  c.needsUpdate = true
  return c
}

interface Resipi {
  /** Pattern, how many of it to a metre, how much of it, and whether it runs across. */
  corak?: THREE.Texture
  kali: number
  kuat?: number
  silang?: boolean
  normal?: THREE.Texture
  dalam?: number
  /** The normal picture keeps height with shade in its blue (the world's sands, sand.ts). */
  tinggi?: boolean
  kasar: number
  logam?: number
}

export type Bahan = ReturnType<typeof bahanMeja>

/** With some of the pictures only, the rest is plain: the furniture out in the world takes just the wood. */
export function bahanMeja(tex: Partial<MejaTex>) {
  const semua: THREE.Material[] = []
  const gambar: THREE.Texture[] = []
  const pakai = (t: THREE.Texture, warna: boolean) => {
    const c = ulang(t, warna)
    gambar.push(c)
    return c
  }

  function buat(r: Resipi, warna = '#ffffff', bucu = true) {
    const m = new THREE.MeshStandardMaterial({ color: warna, vertexColors: bucu, roughness: r.kasar, metalness: r.logam ?? 0 })
    if (r.normal) {
      const n = pakai(r.normal, false)
      n.repeat.set(r.kali, r.kali)
      if (r.silang) n.rotation = Math.PI / 2
      m.normalMap = n
      m.normalScale.setScalar(r.dalam ?? 0.6)
      if (r.tinggi) {
        m.onBeforeCompile = (sh) => {
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy)));\n\tmapN.xy *= normalScale;'))
            .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb *= mix(0.62, 1.2, texture2D(normalMap, vNormalMapUv).b);')
        }
        m.customProgramCacheKey = () => 'tinggi'
      }
    }
    if (r.corak) {
      const corak = { value: pakai(r.corak, true) }
      const [a, b, c] = purata(r.corak)
      const inti = /* glsl */ `
        vec3 corak = texture2D(uCorak, vCorak).rgb / vec3(${a.toFixed(4)}, ${b.toFixed(4)}, ${c.toFixed(4)});
        diffuseColor.rgb *= mix(vec3(1.0), corak, ${(r.kuat ?? 1).toFixed(3)});`
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uCorak = corak
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vCorak;')
          .replace('#include <uv_vertex>', `#include <uv_vertex>\nvCorak = ${r.silang ? 'vec2(uv.y, uv.x)' : 'uv'} * ${r.kali.toFixed(3)};`)
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vCorak;\nuniform sampler2D uCorak;')
          .replace('#include <color_fragment>', `#include <color_fragment>\n${inti}`)
      }
      m.customProgramCacheKey = () => `corak-${inti}-${r.kali}-${r.silang}`
      // The pattern lies on uv, so uv must be there even without a plain map.
      m.defines = { ...m.defines, USE_UV: '' }
    }
    semua.push(m)
    return m
  }

  const RESIPI: Record<string, Resipi> = {
    kayu: { corak: tex.kayu, kali: 1.7, kuat: 0.85, silang: true, normal: tex.kayuN, dalam: 0.5, kasar: 0.62 },
    kulit: { corak: tex.kulit, kali: 4, kuat: 0.55, kasar: 0.55 },
    kertas: { corak: tex.kertas, kali: 3, kuat: 0.4, kasar: 0.9 },
    kain: { normal: tex.kainN, kali: 7, dalam: 0.55, kasar: 0.93 },
    tali: { normal: tex.kainN, kali: 14, dalam: 0.7, kasar: 0.95 },
    logam: { kali: 1, kasar: 0.34, logam: 0.82 },
    tanah: { corak: tex.dinding, kali: 2.2, kuat: 0.3, normal: tex.dindingN, dalam: 0.25, kasar: 0.72 },
    daun: { kali: 1, kasar: 0.6 },
    lilin: { kali: 1, kasar: 0.32 },
  }
  const simpan = new Map<string, THREE.MeshStandardMaterial>()
  /** A matter by its name in the model, dyed if asked. */
  const ambil = (nama: string, warna?: string) => {
    const kunci = `${nama}|${warna ?? ''}`
    let m = simpan.get(kunci)
    if (!m) {
      m = buat(RESIPI[nama] ?? { kali: 1, kasar: 0.8 }, warna)
      simpan.set(kunci, m)
    }
    return m
  }
  /** A found thing's outline on the tray, before it is found. */
  const bayang = new THREE.MeshBasicMaterial({ color: '#0d0603', transparent: true, opacity: 0.5 })
  semua.push(bayang)
  const PERMUKAAN = {
    meja: { r: { corak: tex.papan, kali: 0.95, kuat: 1, normal: tex.papanN, dalam: 0.8, kasar: 0.6 }, w: '#7d5a3e' },
    lantai: { r: { corak: tex.papan, kali: 0.8, kuat: 0.9, normal: tex.papanN, dalam: 0.8, kasar: 0.75 }, w: '#75563f' },
    dinding: { r: { corak: tex.dinding, kali: 0.55, kuat: 0.9, normal: tex.dindingN, dalam: 0.7, kasar: 0.95 }, w: '#d6c7ac' },
    pasir: { r: { normal: tex.pasirN, tinggi: true, kali: 0.62, dalam: 0.9, kasar: 0.98 }, w: '#cda673' },
  }
  const luas = new Map<string, THREE.MeshStandardMaterial>()
  const permukaan = (nama: keyof typeof PERMUKAAN) => {
    let m = luas.get(nama)
    if (!m) luas.set(nama, (m = buat(PERMUKAAN[nama].r, PERMUKAAN[nama].w, false)))
    return m
  }
  return {
    ambil,
    bayang,
    permukaan,
    buang: () => {
      for (const m of semua) m.dispose()
      for (const t of gambar) t.dispose()
    },
  }
}
