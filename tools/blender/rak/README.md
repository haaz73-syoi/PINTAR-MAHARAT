# Rak kasut Masjid Nabawi

```bash
python tools/blender/rak/rak_kasut.py rak.glb
npx @gltf-transform/cli@4 optimize rak.glb public/models/masjid/rak-kasut-v1.glb --compress meshopt --texture-compress webp --simplify false --join false --flatten false --instance false --palette false
```

Tiga model: `RakRendah`, `RakTinggi`, `Kasut`. Nombor, kedudukan dan kasut di atas rak diatur dalam `src/world/madinah/shoes.ts` dan `ShoeRacks.tsx`.
