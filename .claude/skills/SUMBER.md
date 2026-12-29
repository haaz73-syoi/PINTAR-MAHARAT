# Sumber skill

Semua skill di folder ini diambil dari GitHub dan disemak sebelum dipasang (9 Disember 2026).

| Skill | Sumber | Lesen |
|---|---|---|
| grill-me, grilling | github.com/mattpocock/skills | MIT |
| frontend-design, webapp-testing | github.com/anthropics/skills | lihat LICENSE.txt dalam folder skill |
| web-design-guidelines, react-best-practices | github.com/vercel-labs/agent-skills | MIT |
| three-best-practices, r3f-best-practices | github.com/emalorenzo/three-agent-skills | MIT |
| firebase-basics, firebase-auth-basics, firebase-firestore, firestore-rules-creation, firebase-security-rules-auditor, firebase-hosting-basics | github.com/firebase/agent-skills | Apache 2.0 |
| test-driven-development, systematic-debugging, verification-before-completion | github.com/obra/superpowers | MIT |
| blender-core, blender-scene-setup, blender-hardsurface-modeling, blender-retopology-uv, blender-pbr-materials, blender-texturing, blender-texture-baking, blender-geometry-nodes, blender-environment-kits, blender-character-rigging, blender-animation, blender-game-optimization, blender-export-pipelines, blender-asset-qa, blender-workflow-recipes | github.com/EL4CTEO/blender-skills (commit 6a3a46f, ditambah 10 Disember 2026) | MIT |

Nota Blender: skill ini memerlukan Blender 5.2+. Pemilik tidak perlu memasang apa-apa: bila diperlukan, Claude memasang Blender sebagai modul Python (`pip install bpy`) dalam bekas kerjanya sendiri. 13 skill Blender lain dalam repo sumber (video, cuaca, rambut, pakaian, simulasi dan lain-lain) sengaja tidak dipasang kerana tidak relevan dengan RAWI.

## Skill Meng To (ditambah 11 Disember 2026, atas permintaan pemilik)

| Skill | Sumber | Lesen |
|---|---|---|
| Semua 285 skill dalam `agent-skills/` (3d, game-development, game-combat, web-design, ui, procedural-film, mac-development, illustration, media, codex, video-editing, workflow), diratakan ke `.claude/skills/<nama>/` | github.com/mengto/skills (commit 05c9baf) | MIT (salinan `LICENSE` dalam setiap folder) |

Pemilik menemui sumber ini melalui tutorial Meng To "I Built a 3D Smart Home App with Claude Code" (youtu.be/aSYzO2FGMpU), yang ditulis sebagai skill `build-mac-app-with-threejs`. Hanya fail teks di bawah 300 KB disalin; gambar, video dan aset binari besar ditinggalkan supaya repo kekal ringan. Semakan keselamatan: tiada arahan tersembunyi atau kod berbahaya. Skill video (`project-to-tutorial-film`, `sponsored-tutorial-film`) ada skrip pemasangan untuk pelayan GPU sewaan; ia tidak dipakai untuk RAWI.

## Skill pemilik (ditambah 16 Disember 2026)

| Skill | Sumber | Lesen |
|---|---|---|
| rawi-game-dev | Ditulis oleh pemilik untuk RAWI (fail `rawi-game-dev.zip`, satu `SKILL.md`) | Milik pemilik |

Dipanggil secara manual sahaja (`/rawi-game-dev rancang|bina|semak|istilah …`), kerana `disable-model-invocation: true`. Semakan keselamatan: satu fail teks, tiada skrip, tiada pautan luar. Bahagian "Bab 1 Madinah" ialah reka bentuk sasaran, bukan ciri yang sudah wujud; angka harga dan upah ialah imbangan permainan, bukan fakta sejarah.

## Skill Meng To dan alat watak 3D (ditambah 22 Disember 2026, atas permintaan pemilik)

| Skill | Sumber | Lesen |
|---|---|---|
| 25 skill Meng To yang belum ada (antaranya character-rig, simulate-character-cloth, video-to-animations, aaa-realism-persistence, game-vfx), disalin penuh | github.com/mengto/skills (commit e822e1e) | MIT |
| humanoit dan 12 skill humanoit-* | github.com/azakhary/humanoit (commit c00e220) | MIT (kod dan dokumen); model watak ada syarat sendiri, lihat LICENSES.md dalam repo itu |
| charbaby-director | github.com/directed-games/charbaby (commit cc93f62) | MIT |

Semakan keselamatan: tiada arahan tersembunyi, muat turun automatik atau akses kelayakan dalam fail skill. Skill humanoit perlukan editor Humanoit yang dibuka; charbaby-director perlukan charbaby. Alat penuh (Handcraft, Mesh2Hair, Humanoit, charbaby) dipasang oleh `tools/alat-luar.sh` ke `alat-luar/`, yang tidak masuk repo kerana saiznya. Semak lesen aset sebelum apa-apa daripada alat ini masuk ke dalam game.

## Alat gerakan watak (ditambah 27 Disember 2026, atas permintaan pemilik)

Daripada siaran Meng To (threads.com/@mengto/post/Dhco-iGTPPP): empat alat, setiap satu dibaca dan disemak dahulu.

| Alat | Sumber | Lesen | Keputusan |
|---|---|---|---|
| Gait Motion | github.com/na-bey/gait-motion (commit 2f1475b) | MIT | Dipasang: `gait-motion/` (SKILL.md ditulis oleh Claude, kod asal tidak diubah) |
| Conceptual Smooth Rigging | github.com/gokayfem/conceptual-smooth-rigging (commit 82c346f) | Panduan tiada fail lesen; alat Blender di dalamnya GPL-3.0 | Tidak disalin ke repo awam ini kerana tiada lesen. Dipasang ke `~/.claude/skills/` komputer sendiri dengan satu arahan: `bash tools/skill/pasang.sh`. Alat ukurnya dipakai melalui `tools/gerak/audit.py` |
| Motion Lab | patch.gg/blendi/motion-lab (tag v1.0.0, commit 7fc0425) | MIT untuk kod; model dan klip tertakluk pada syarat lain | Dipasang: `motion-lab/` (kod `fit/` asal tidak diubah, SKILL.md ditulis oleh Claude). Model contoh (Meshy) dan datanya **tidak** masuk repo (`.gitignore`); ambil ke komputer sendiri dengan `bash tools/skill/pasang.sh motion-lab`. Model pengesan badan (405-774 MB) belum dimuat turun |
| Scenario for Blender | github.com/scenario-labs/blender-plugin (commit d3889f5) | GPL-3.0 | **Tidak dipasang:** perlukan akaun dan kredit berbayar, dan menghantar model ke pelayan mereka |

Semakan keselamatan: tiada muat turun automatik, tiada penghantaran data, tiada akses kelayakan dalam yang dipasang. `motion-lab/fit/tracking/fetch.py` memuat turun model hanya jika dijalankan sendiri, dan menyemak SHA-256.

**Apa yang benar-benar dipakai untuk gerakan dalam game (semakan jujur, 27 Dis 2026):**
- Gait Motion: jadual jalan orang (`JALAN` dalam `tools/blender/gerak/langkah.py`) sama tepat dengan jadual `WALK` skill itu. Jalan laju, lari dan lari berjubah ialah jadual sendiri dalam format yang sama. Skill itu untuk makhluk dua kaki, jadi kuda dan unta dibuat dengan kod sendiri.
- Conceptual Smooth Rigging: pada mulanya hanya panduannya diikut. Kemudian alat ukurnya dijalankan pada klip lama dan baharu; ia menjumpai kuku kuda yang meluncur rendah sebelum memijak, dan itu dibaiki.
- Motion Lab: tidak dipakai untuk mana-mana gerakan dalam game setakat ini. Ia menunggu rakaman video sebenar daripada pemilik.

## Realisme watak RAWI (28 Disember 2026)

`rawi-realisme` ialah skill projek asal untuk semakan dan kerja watak utama serta NPC. Cuba `/rawi-realisme semak Hamzah dan Imran`. Senarai sumber, versi, ujian dan had alat ada dalam [panduan realisme](../../tools/realisme/README.md). Three Procedural Locomotion, Yuka, TalkingHead dan Three.js kekal dalam persekitaran ujian berasingan di `tools/realisme`.
