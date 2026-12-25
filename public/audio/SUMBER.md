# Sumber bunyi

Semua rakaman di bawah berlesen **CC0** (bebas guna, tanpa syarat). Ia diambil satu demi satu daripada set data penyelidikan **FSD50K** (Fonseca dkk., Universitat Pompeu Fabra), yang mengumpul rakaman daripada Freesound bersama lesen dan nama pembuatnya. CC0 tidak mewajibkan nama pembuat disebut; kita sebut juga sebagai penghargaan.

Nombor ID ialah nombor rakaman di Freesound (`https://freesound.org/s/<ID>/`).

| Fail | Bunyi | ID | Tajuk asal | Pembuat |
|---|---|---|---|---|
| `kesan.mp3` | Tapak kaki di pasir dan tanah | 353799 | Footsteps_6_Dirt_shoe.wav | monte32 |
| `kesan.mp3` | Tapak kaki di batu | 431902 | Footsteps on concrete | callumgrgbrrgbrvb |
|  |  | 422756 | Footsteps_Stone_2.wav | KieranKeegan |
| `kesan.mp3` | Tapak kaki di karpet, dalam rumah dan masjid | 179714 | bare foot various carpet-mg.wav | martian |
| `kesan.mp3` | Tapak kuda | 173159 | Paso Fino Horse | AlecCorday |
| `kesan.mp3` | Dengus dan ringkik kuda | 397236 | Horse Snort.wav | black_trillium |
|  |  | 400702 | HORSE BLOWS FARM AMBIANCE.wav | ohmypro |
|  |  | 149024 | Horse_Whinny.wav | foxen10 |
| `kesan.mp3` | Kambing (dari jauh) | 200333 | Baby goat bleating | jsbarrett |
| `kesan.mp3` | Unta: rakaman lembu yang direndahkan dan dibentuk semula, kerana tiada rakaman unta CC0 | 233146 | Cow - Moan 2 - 96kHz.wav | JarredGibb |
|  |  | 401636 | cows_mooing_mono_4824.wav | Mystikuum |
| `kesan.mp3` | Pintu rumah dan gerbang | 216881 | opening squeaky wooden door.wav | CastIronCarousel |
|  |  | 216879 | squeaky wooden door solid close.wav | CastIronCarousel |
|  |  | 376477 | Opening old door in Spain | askeseverin |
|  |  | 402465 | Door Open Close Heavy Wooden Hard Loud Creak Seal Theatre | LampEight |
| `kesan.mp3` | Air dituang dan diceduk | 423488 | pouring water 1.wav | swordofkings128 |
|  |  | 195955 | bucket_splash.mp3 | minian89 |
| `kesan.mp3` | Duit dalam kain | 336575 | coins - in cloth 01.wav | Anthousai |
|  |  | 336578 | coins - in cloth 06.wav | Anthousai |
| `burung.mp3` | Burung | 369546 | Birds chirping | cafity |
|  |  | 414710 | Morning birds | fauzansensei |
|  |  | 389739 | Birds2 Clean.wav | BoredtoInsanity |
|  |  | 389742 | Birds! Clean.wav | BoredtoInsanity |
| `burung.mp3` | Merpati | 271038 | Cooing Doves | FairhavenCollection |
| `daun.mp3` | Angin pada daun | 371719 | F8_wind leaves.mp3 | Iamgiorgio |
| `cengkerik.mp3` | Cengkerik malam | 146033 | Crickets | thedogryan420 |
| `air.mp3` | Air mengalir | 412748 | creek.MP3 | imagiatv |
| `api.mp3` | Unggun api | 370938 | fire-crackling.wav | jmehlferber |
| `pasar.mp3` | Riuh pasar: tiga rakaman orang ramai disatukan dan dikaburkan sehingga tiada satu perkataan pun jelas | 266191 | chattering crowd.wav | cognito perceptu |
|  |  | 399070 | Crowd Waiting Menin Gate 2016.wav | Stitlown |
|  |  | 340968 | Crowd noise at parade | SoundsAreGr8 |
| `senja.mp3` | Suara dengung lelaki: satu nada sahaja setiap rakaman; melodi dibina daripadanya oleh kod | 84913 | test.aif | emilpetersen |
|  |  | 156554 | Singing one note II | davidkyoku |
|  |  | 213258 | Man Sings "Looo" | maurolupo |
|  |  | 213260 | Man sings "Lololo" | maurolupo |

Bukan rakaman:
- `angin.mp3` (angin) dan sentuhan butang dibentuk sepenuhnya oleh kod (`tools/bunyi/dunia.py`, `src/audio/mixer.ts`).

## Lagu "Senja di Madinah" (`senja.mp3`)

Lagu asli, digubah untuk RAWI (25 Dis 2026) dengan skrip `tools/muzik/senja.py`; tiada melodi lagu sedia ada yang disalin. Bunyinya hanya dengung suara beberapa orang lelaki: tiada perkataan, tiada alat muzik, tiada kompang atau gendang (pilihan pemilik).

## Yang sengaja tidak ada

- **Azan dan bacaan al-Quran.** Tidak sekali-kali dijana oleh komputer. Permainan senyap di bahagian ini sehingga ada rakaman suara manusia yang ada izin (keputusan pemilik, 25 Dis 2026).
  Bila rakaman itu ada: letak sebagai `public/audio/azan.mp3`, isi `AZAN.src` dalam `src/audio/azan.ts`, dan catat di sini siapa yang melaungkannya serta izinnya. Ia berbunyi sekali setiap lawatan, ketika siang bertukar senja; muzik berhenti dan pasar merendahkan suara sepanjang azan.
- Laman yang tidak membenarkan muat turun automatik (BigSoundBank, Kenney, OpenGameArt, Freesound secara terus) tidak digunakan.

## Cara dihasilkan semula

```bash
python -I tools/bunyi/dunia.py <folder rakaman .wav> <folder .wav> src/audio/klip.json
bash tools/bunyi/mampat.sh <folder .wav> public/audio
python -I tools/muzik/senja.py <folder suara .wav> <folder keluar>
```
Fail rakaman dinamakan `<dev|eval>-<ID>.wav`.
