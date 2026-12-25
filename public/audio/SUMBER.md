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
| `jual.mp3` | Peniaga memanggil pembeli di pasar, dari jauh: suara direndahkan, diredupkan dan dipantulkan di lorong sehingga tiada satu perkataan pun jelas | 210734 | 'Gas' seller screaming in Mexico City | felix.blume |
|  |  | 13647 | foodmarket_1.aif | Heigh-hoo |
|  |  | 364897 | Japan_Tokyo_Shinjuku_Street_Promoter_Yelling_City.wav | RutgerMuller |

Bukan rakaman:
- `angin.mp3` (angin) dan sentuhan butang dibentuk sepenuhnya oleh kod (`tools/bunyi/dunia.py`, `src/audio/mixer.ts`).

## Lagu

`menuju.mp3`, **"Menuju Madinah"**: lagu asli untuk RAWI dalam gaya *hida'*, nyanyian penunggang unta di jalan. Seorang lelaki mendengungkan satu baris, yang lain menyahut, di atas dengung rendah dan rentak langkah unta. Suara sahaja: tiada perkataan, tiada alat muzik, tiada gendang. Rentaknya tetap dari awal hingga akhir dan tiada seruan panjang, supaya tidak disangka azan atau bacaan. Lagu, susunan dan bunyinya ditulis dalam kod (`tools/muzik/menuju.py`, `suara.py`); warna suaranya daripada lima potongan rakaman CC0 (FSD50K) seorang menyanyi satu nada:

| ID | Tajuk asal | Pembuat |
|---|---|---|
| 84913 | test.aif | emilpetersen |
| 156554 | Singing one note II | davidkyoku |
| 213260 | Man sings "Lololo" | maurolupo |
| 213258 | Man Sings "Looo" | maurolupo |

Ia dimainkan hanya di skrin sebelum masuk ke dunia: menu utama, pilih watak dan skrin memuat (pemilik, 25 Dis 2026). Di dalam dunia tiada lagu, hanya bunyi tempat. Cubaan pertama, "Senja di Madinah" (`tools/muzik/senja.py`), ditarik balik kerana tidak kena.

## Azan dan bacaan al-Quran

**Tidak sekali-kali dijana oleh komputer** (keputusan pemilik, 25 Dis 2026): hanya rakaman suara manusia yang ada izin.

Azan berkumandang apabila masuk waktu solat di tempat pemain (`src/solat/`, `src/audio/azan.ts`). Rakamannya ialah `public/audio/azan.mp3`. **Fail itu belum ada dalam repo.** Permainan yang dibina tanpanya tetap memaparkan pop-up waktu solat, tetapi senyap.

Rakaman yang pemilik berikan (25 Dis 2026): "Adzan Madinah Al-Munawwarah - Syaikh Muhammad Marwan Qassas (Full Version)", https://www.youtube.com/watch?v=UUbdzFWd6r4. Tiada izin atau lesen dinyatakan di situ. Repo dan laman ini terbuka kepada umum, jadi ia hanya dimasukkan selepas pemilik memutuskannya. Apabila dimasukkan, catat izinnya di sini.

Subuh hanya diberitahu tanpa bunyi: azan Subuh ada tambahan "الصلاة خير من النوم", jadi ia memerlukan rakaman sendiri.

## Yang sengaja tidak ada

- Laman yang tidak membenarkan muat turun automatik (BigSoundBank, Kenney, OpenGameArt, Freesound secara terus) tidak digunakan.

## Cara dihasilkan semula

```bash
python -I tools/bunyi/dunia.py <folder rakaman .wav> <folder .wav> src/audio/klip.json
bash tools/bunyi/mampat.sh <folder .wav> public/audio
python -I tools/muzik/menuju.py <folder suara .wav> <folder keluar>
ffmpeg -i <folder keluar>/menuju.wav -codec:a libmp3lame -b:a 80k -map_metadata -1 public/audio/menuju.mp3
```
Fail rakaman dinamakan `<dev|eval>-<ID>.wav`. Selepas lagu ditukar, betulkan panjangnya dalam `TRACKS` (`src/audio/music.ts`).
