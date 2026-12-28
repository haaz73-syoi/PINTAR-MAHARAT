# Semakan watak RAWI untuk Claude Code

Gunakan `/rawi-realisme semak Hamzah dan Imran` atau `/rawi-realisme bina Baiki langkah Hamzah ketika belok`. Skill projek boleh dipilih oleh Claude berdasarkan keterangan. Ujian pertama memerlukan Node.js dan npm serta rangkaian untuk muat turun pakej. Diuji dengan Node 24.

Dari akar repo, jalankan arahan pertama untuk persediaan atau selepas lockfile berubah. Arahan kedua untuk semakan seterusnya secara luar talian.

```sh
npm --prefix tools/realisme run mula
npm --prefix tools/realisme run semak
```

Arahan mula menjalankan npm ci yang menggantikan node_modules setempat dalam tools/realisme sahaja. Skrip pemasangan pihak ketiga dimatikan. TypeScript menukar sumber gerakan kepada JS tanpa semakan jenis. Ujian Node membaca fail di public/models, melangkau gambar dan tidak mengubah GLB atau game. Tiada kunci API, penghantaran data watak atau TTS.

## Tafsiran hasil

- clips mengira klip yang disenaraikan dalam semak.mjs. samples mengira pose yang disemak pada kira-kira 30 sampel sesaat. Skrip mengesan animasi yang hilang, tidak sah dan matriks tulang yang tidak terhingga.
- morphs ialah bilangan maksimum morph target per primitive dalam satu GLB. Semak nama sasaran sebelum menggunakannya untuk ekspresi.
- IK mengira sasaran statik yang lulus pada kaki kiri dan kanan. Sasaran digerakkan 7% ke arah pinggul. maxIKError ialah ralat posisi maksimum dalam unit model. Ujian ini tidak menilai sentuhan tanah, arah lutut semasa bergerak atau kelancaran.
- Yuka menguji satu simulasi tiba ke sasaran. TalkingHead hanya disemak melalui import dan API pandangan. Tiada avatar dimuatkan. Uji ekspresi sebenar di pelayar secara berasingan.

## Sumber

Pakej berikut untuk pembangunan sahaja. Kekalkan pemasangan berasingan daripada bundle Vite. Jangan pindah objek Three.js antara salinan r186 dan r187.

| Komponen | Peranan |
|---|---|
| [Three.js](https://github.com/mrdoob/three.js) r187 · MIT | GLTFLoader, MeshoptDecoder dan AnimationMixer. [Contoh wajah](https://threejs.org/examples/webgl_morphtargets_face.html) |
| [Three Procedural Locomotion](https://github.com/PabloMesquida/three-procedural-locomotion/tree/55513e46e0998af456953eefc95942ba53b1b90c) 0.12.0 · MIT | Ujian TwoBoneIK pada rangka asal. Versi GitHub dikunci kepada commit dalam package-lock.json |
| [Yuka](https://github.com/Mugen87/yuka) 0.7.8 · MIT | ArriveBehavior dan [contoh pengelakan](https://mugen87.github.io/yuka/examples/) |
| [TalkingHead](https://github.com/met4citizen/TalkingHead) 1.8.2 · MIT untuk kod | Pandangan dan kelipan. Menggunakan Three.js r186 secara berasingan. Semak lesen avatar dan harga perkhidmatan jika mahu menggunakannya |
| [IK-test](https://github.com/MULUALEM-TEKLE/IK-test) | Rujukan konsep sahaja. Lesen umum belum disahkan, tiada kod atau aset disalin |
| [MPFB](https://github.com/makehumancommunity/mpfb2) | Sambungan Blender pilihan untuk anatomi. Tidak diperlukan untuk semakan dan tidak dipasang oleh arahan ini |
| [FreeMoCap](https://github.com/freemocap/freemocap) | Aplikasi rakaman gerak pilihan. Gunakan secara tempatan dengan rakaman yang diizinkan. Tidak dipasang oleh arahan ini |

Untuk menilai rupa dan prestasi gunakan kamera dalam game. Pemasangan alat ini sendiri tidak menukar visual atau animasi.
