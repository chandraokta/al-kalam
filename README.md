# Al-Kalam · القلم

> **Cukup ikuti — hafalan menyusul.**
> *Memorize the Qur'an without memorizing — just follow along.*

### [⬇️ Unduh APK Android (versi terbaru)](https://github.com/chandraokta/al-kalam/releases/latest)

Aplikasi siap pasang, tanpa Play Store. Aset dibundel di dalam APK; audio diunduh
per ayat dan disimpan untuk pemakaian offline.
[Riwayat versi](https://github.com/chandraokta/al-kalam/releases) · [Cara memasang](#cara-pasang-di-hp)

Pemutar murattal Qur'an berbasis web (PWA) berbentuk **MP3 player**: panel *now playing*
dengan cover, transport lengkap, dan **antrean** ayat di samping — plus mode **lirik layar
penuh** ala MiniLyrics. Ayat berperan sebagai "track", surah/juz/halaman sebagai konteks
album.

![Pemutar](preview-playing.png)

## Terinspirasi dari kitab “أسهل طريقة لحفظ القرآن الكريم”

Aplikasi ini dibangun di atas metode dari kitab kecil **أسهل طريقة لحفظ القرآن
الكريم** (*Cara termudah menghafal Al-Qur'an*) karya **Dr. Abdul Muhsin bin
Muhammad al-Qasim**, imam Masjid Nabawi.

Gagasan intinya sederhana: **hafalan tidak dibentuk dengan memaksa, tetapi
dengan pengulangan yang teratur.** Karena itu, bila menghafal terasa berat,
Anda tidak perlu memaksakan diri menghafal — **cukup ikuti** bacaan yang diulang
secara terstruktur, dan hafalan terbentuk dengan sendirinya.

Kitab itu mencontohkan satu halaman (8 ayat) dengan urutan: ayat 1–4 masing-masing
**20×**, lalu ayat 1–4 digabung **20×**, ayat 5–8 masing-masing **20×**, lalu
digabung **20×**, terakhir seluruh halaman **20×** — satu halaman per hari, tanpa
menambah sebelum kokoh.

Al-Kalam menjalankan urutan itu secara otomatis: pilih **Per halaman**, tekan
**Hafal Halaman Ini**, atur **Kelompok = 4 ayat** dan **Ulangan = 20×** (keduanya
default), lalu **Mulai hafalan**. Aplikasi yang menghitung putaran, menyorot kata
yang sedang dibaca, dan menampilkan sisa waktu — Anda tinggal mengikuti.

📖 **Penjelasan lengkap metode, jadwal muraja'ah, dan cara memakainya di
aplikasi: [docs/METODE-HAFALAN.md](docs/METODE-HAFALAN.md)**

## Status

Berjalan dan teruji: **82/82** pemeriksaan fungsional lulus lewat Chrome DevTools
Protocol (`node tools/cdp-test.cjs`).

## Menjalankan

```bash
node serve.cjs          # http://127.0.0.1:8787
```

Atau klik dua kali `start.cmd` (server + browser). Butuh Node.js; skrip memakai `.cjs`
karena `C:\package.json` menyetel `"type": "module"`. Tidak ada proses build.

## Tampilan

| Bagian | Isi |
|---|---|
| **Sidebar kiri** | brand, pustaka (per ayat / halaman / juz / setengah juz), pilihan qari, tampilan teks |
| **Tengah** | cover prosedural (nama surah + nomor ayat), judul trek, qari · juz · halaman, progres, transport, volume |
| **Kanan** | **Antrean**: nomor, potongan Arab, arti ringkas, durasi; baris aktif disorot & digulirkan |
| **Lirik layar penuh** | ayat aktif besar dipecah per kata dengan sorotan karaoke, ayat lain redup, terjemahan/transliterasi/arti perkata, progres, hint |

## Fitur

| Kebutuhan | Status |
|---|---|
| Putar per **ayat** | ya — antrean 20 ayat, diperpanjang otomatis |
| Putar per **halaman** (604) | ya |
| Putar per **juz** (30) | ya — juz 1 = 148 ayat |
| Putar **setengah juz** (hizb 1–60) | ya — hizb 1 = 81 ayat |
| Putar per **rubu'** (240 rub') | ya — rubu' 1 = 32 ayat (1:1 – 2:25) |
| Putar **rentang ayat** (pilih ayat & surat) | ya — surah + dari ayat + sampai ayat |
| Antrean bergaya playlist + durasi trek | ya — durasi diambil dari metadata audio, dimuat hanya untuk baris terlihat |
| Mode **Arab** / **arti** / **transliterasi** / **arti perkata** | ya — berlaku di antrean dan lirik |
| **Lirik layar penuh** ala MiniLyrics | ya — Fullscreen API, menutup seluruh layar |
| **Sorotan kata** di lirik | ya — memakai **timing resmi QUL** (segments per kata), bukan perkiraan |
| **Panggung mushaf** | ya — halaman Madani QCF (15 baris, glyph per kata) di panggung utama; kata yang dibaca tersorot emas; bisa kembali ke sampul lewat **Panggung utama → Sampul** |
| **Bar pemutar tetap** | ya — transport, progres, dan volume selalu terlihat di bawah, tidak ikut tergulir |
| **Tombol Menghafal selalu terlihat** | ya — ada di topbar, dan labelnya mengikuti cakupan aktif |
| **Lirik otomatis** (lebar, transparan, bisa digulir) | ya — tampil sendiri di atas panggung, tidak menutup kontrol |
| **Teks multi-pilih** | ya — Arab, terjemahan, transliterasi, arti perkata bisa aktif bersamaan |
| **Varian transliterasi** | ya — 3 ejaan (Indonesia/dz, akademik/dh, sederhana), default Indonesia |
| **Gaya font lirik** | ya — ukuran 70–200%, tebal, dan 6 pilihan warna (ala MiniLyrics) |
| **Metode hafalan** (program ulangan) | ya — mengikuti kitab *أسهل طريقة*: kelompok 4 ayat, 20× per langkah, resume |
| Navigasi berlabel + pemilih nomor | ya — tombol "Halaman/Ayat/Juz sebelumnya", pemilih 1–604 / 1–30 / 1–60 |
| Ulang 1×/2×/3×/∞, laju 0.75–1.5×, rentang A–B, volume | ya |
| Pilih qari (5 terverifikasi) | ya |
| PWA (bisa dipasang, shell offline) | ya |

### Pintasan

| Tombol | Aksi |
|---|---|
| `Spasi` | putar / jeda |
| `←` `→` | ayat sebelumnya / berikutnya |
| `F` atau `L` | buka / tutup lirik layar penuh |
| `Shift`+`Spasi` | (mode hafalan) langkah berikutnya |
| `T` | ganti mode teks (Arab → Terjemahan → Transliterasi → Perkata) |
| `Esc` | keluar dari lirik / tutup panel hafalan |

## Sinkronisasi kata (timing QUL)

Sorotan kata **tidak lagi diperkirakan** dari panjang kata. Sumbernya data timing
resmi yang juga dipakai quran.com:

```
GET https://api.qurancdn.com/api/qdc/audio/reciters/7/audio_files?chapter=2&segments=true
→ audio_files[0].audio_url                                   (satu file per surah)
→ audio_files[0].verse_timings[] = {
     verse_key, timestamp_from, timestamp_to,
     segments: [[kataKe, mulaiMs, selesaiMs], ...]            (ms absolut di file surah)
  }
```

Cara pakainya:

1. Sebelum memutar, aplikasi mengambil timing surah untuk qari aktif (di-cache).
2. Audio memakai **file surah** yang sama dengan sumber timing, lalu `seek` ke
   `timestamp_from` ayat. Jadi audio dan waktu kata berasal dari rekaman yang sama.
3. Kata aktif = segmen terakhir yang `mulai <= currentTime`, sehingga sorotan
   tepat pada kata yang sedang diucapkan (bukan estimasi).
4. Akhir ayat dipantau pada `timestamp_to` (bukan menunggu `ended`), lalu putaran
   ulang / langkah berikutnya berjalan seperti biasa.

Kesesuaian indeks kata sudah diverifikasi: jumlah kata quran.com (tanpa penanda
akhir ayat) sama dengan jumlah segmen QDC — 1:1 = 4, 2:2 = 7, 2:282 = 128.

Pemetaan qari: Alafasy 7, Husary 6, Minshawi 9, Abdul Basit 2, Al-Shatri 4.

**Fallback:** bila timing gagal diambil, aplikasi kembali ke audio per ayat
(`everyayah.com`) dan estimasi proporsi panjang kata — sorotan tetap ada, hanya
kurang presisi.

**Konsekuensi:** satu file audio per surah. Surah panjang (al-Baqarah ≈ 120 MB)
di-stream lewat HTTP range, jadi lompatan jauh di dalam surah butuh buffering
sesaat; aplikasi menunggu metadata lalu seek.

## Transliterasi: dh vs dz

Perbedaan **"innaladhi"** dan **"innaladzi"** bukan dua bacaan berbeda — itu **dua
ejaan untuk huruf yang sama**, ذ. Transliterasi akademik (quran.com) menulisnya
`dh` (`alladhīna`), ejaan Indonesia menulisnya `dz` (`alladziina`).

Tersedia tiga pilihan (sidebar → *Ejaan transliterasi*):

| Skema | Contoh (2:6) |
|---|---|
| **Indonesia (dz)** — default | `inna alladziina kafaruu sawaaon alayhim` |
| Akademik (dh) | `inna alladhīna kafarū sawāon ʿalayhim` |
| Sederhana (tanpa diakritik) | `inna alladziina kafaruu sawaaon alayhim` |

Varian diturunkan dari transliterasi per kata quran.com dengan aturan ejaan
(ذ=dz, ث=ts, ش=sy, ص=sh, ط=th, ظ=zh, vokal panjang aa/ii/uu). Pilihan berlaku di
antrean, lirik otomatis, dan lirik layar penuh, serta tersimpan.

## Gaya font lirik

Tombol **Aa** di lirik otomatis dan di lirik layar penuh membuka panel:

- **Ukuran** 70–200% (berlaku pada baris Arab, di layar penuh maupun dock)
- **Tebal** on/off
- **Warna** 6 pilihan: putih (default), emas, hijau, biru, merah, ungu
- **Kembalikan** untuk kembali ke default

Semua tersimpan di `localStorage`, jadi bertahan setelah reload.

## Lirik otomatis

Selain lirik layar penuh (`F`), ada **lirik otomatis**: panel kaca selebar area
panggung yang muncul sendiri saat aplikasi siap. Latar tembus pandang + blur,
jadi ayat tetap terbaca tanpa menutupi tombol pemutar, antrean, atau sidebar.

- Ayat aktif disorot, kata yang sedang diucapkan menyala di dalamnya.
- Bisa **digulir** untuk membaca ayat lain; auto-follow mati sementara dan
  menyala lagi 4 detik setelah berhenti menggulir (tombol `Ikuti`).
- Tombol `⛶` membuka lirik layar penuh, `✕` menyembunyikan panel (tidak muncul
  lagi otomatis sampai dibuka manual).

## Metode hafalan

Tiga metode tersedia dan **dipisahkan** — hanya satu yang berjalan pada satu waktu:

| Metode | Cara kerja | Cocok untuk |
|---|---|---|
| **Kitab 20×** | langkah ayat → gabungan → seluruh halaman, 20× per langkah (kitab *أسهل طريقة*) | menghafal halaman baru dalam satu duduk |
| **Ulangi bebas** | seluruh cakupan diputar ulang N kali: 1–5, 10, 15, 20, 25, atau tak hingga | mengulang hafalan yang sudah dikuasai |
| **Agenda 3 waktu** | **seluruh rentang diulang N putaran** pada sesi *sebelum tidur → Subuh → Ashar*; N dihitung dari jatah menit (15–60, bisa rentang), berhenti setelah putaran utuh (±5 menit) | menyicil hafalan sepanjang hari |

Pemilih metode ada di **atas sidebar** sebagai dua kartu utama; masing-masing membuka
panel sendiri. Panel metode lain tidak dirender, dan kartu metode yang tidak aktif
disembunyikan — jadi tombol tidak bertumpuk.

Keduanya hanya berbagi pemutar audio; mesin dan penyimpanannya terpisah
(`js/hafalan.js` + `alkalam:hafalan:v1`, `js/agenda.js` + `alkalam:agenda:v1`).

📖 Detail metode agenda: [docs/METODE-AGENDA.md](docs/METODE-AGENDA.md)

Pada mode **per ayat**, tombol *Hafal Ayat Ini* hanya mengulang **ayat yang sedang
aktif** (satu langkah), bukan seluruh jendela 20 ayat di antrean. Pada cakupan
halaman/juz/rubu'/rentang, seluruh ayat cakupan yang diulang.

Panel hafalan dan antrean memakai **satu sumber yang sama**: cakupan aktif.
Mengubah cakupan di panel (Per ayat / halaman / juz / setengah juz / rubu' /
pilih ayat & surat) langsung mengubah antrean beranda, dan sebaliknya.

**Keluar dari mode hafalan selalu dikonfirmasi.** Selama program berjalan,
menekan cakupan lain (sidebar, pemilih nomor, surah, tombol sebelumnya/berikutnya,
atau baris antrean) memunculkan dialog *"Keluar dari mode hafalan?"*.
Memilih **Tetap di hafalan** membatalkan perpindahan; **Ya, keluar** baru
menghentikan sesi dan mengganti cakupan.

Tombol di topbar berubah label sesuai cakupan yang aktif — *Hafal Ayat Ini*,
*Hafal Halaman Ini*, *Hafal Juz Ini*, *Hafal Setengah Juz Ini*, *Hafal Rubu' Ini*,
*Hafal Rentang Ini* — lalu menjalankan program pengulangan sesuai
`docs/LOGIKA-PEMUTAR-QURAN.md`. Di panel ada **pemilih target sendiri**, jadi
target hafalan tidak harus sama dengan cakupan beranda:

| Mode target | Pilihan |
|---|---|
| Per ayat | surah + nomor ayat |
| Per halaman | halaman 1–604 |
| Per juz | juz 1–30 |
| Per rubu' | rubu' 1–240 |
| Pilih ayat & surat | surah + dari ayat + sampai ayat |

Saat panel dibuka, target mengikuti cakupan beranda (setengah juz dipetakan ke
per juz karena tidak punya mode sendiri). Menekan **Mulai hafalan** memuat target
itu menjadi antrean aktif, sehingga daftar putar, sorotan ayat, dan lirik ikut
sinkron.

Langkah disusun dari target tersebut:

1. **Segmen** — ayat berurutan dalam satu surah.
2. **Langkah** — untuk tiap kelompok (2/4/6/8 ayat): masing-masing ayat diputar
   `N` kali, lalu gabungan kelompok itu `N` kali; bila segmen punya lebih dari
   satu kelompok, ditutup dengan langkah **seluruh segmen**.
3. **Putaran** — setiap langkah diulang `N` kali (5–30, default 20).
4. **Transisi** — jeda 800 ms lalu langkah berikutnya; sesi berhenti di langkah
   terakhir (tidak mengulang otomatis).
5. **Resume** — posisi langkah & putaran disimpan; tombol *Lanjutkan sesi* muncul
   bila cakupan dan qari masih sama.

Panel menampilkan pratinjau langkah, perkiraan total waktu, lalu status berjalan
(`Langkah 3/8 · putaran 7/20`) plus chip status di topbar. Kontrol: Jeda/Lanjut,
Ulang langkah, Langkah berikutnya, Selesai.

> **Deviasi yang disengaja:** spesifikasi memutar **satu file audio per surah**
> dengan timing QUL (`f`/`t`/`s`) dan `seek`. Aplikasi ini memakai **audio per
> ayat** (`everyayah.com`) yang sudah terverifikasi, sehingga tidak perlu data
> timing QUL dan seek. Algoritma langkah, penghitungan putaran, state machine,
> dan aturan resume tetap sama; yang berbeda hanya cara audio dimuat.

## Tautan langsung

```
/?page=42             halaman 42
/?scope=juz&juz=3     juz 3
/?scope=half&half=5   setengah juz (hizb) 5
/?scope=rub&rub=1     rubu' 1
/?modes=arab,arti     tampilan teks (boleh lebih dari satu)
/?scope=range&surah=2  rentang ayat (dengan #r=2:1-3)
/#lirik               langsung buka lirik layar penuh
```

## Sumber data

| Data | Sumber | Catatan |
|---|---|---|
| Teks Arab, arti perkata (Indonesia), transliterasi per kata, halaman/juz/hizb | `api.quran.com/api/v4` | `words=true&word_fields=text_uthmani,translation&language=id`; CORS `*` |
| Terjemahan per ayat | quran.com `translations=33` | Kemenag; penanda `<sup>` dibuang |
| Audio per ayat | `everyayah.com/data/<qari>/SSSAAA.mp3` | fallback bila timing resmi tidak tersedia |
| **Timing kata resmi** | `api.qurancdn.com/api/qdc/audio/reciters/<id>/audio_files?chapter=N&segments=true` | data QUL/QDC: satu file audio per surah + `verse_timings[].segments` = `[kata, mulaiMs, selesaiMs]` absolut |
| Audio per surah (mode timing) | `download.quranicaudio.com/qdc/<qari>/murattal/<surah>.mp3` | CORS `*`, HTTP range didukung |
| Durasi trek | metadata `Audio` (`preload=metadata`) | header `Range` tidak dipakai karena kena preflight CORS |

Cache: `localStorage` 7 hari untuk teks; durasi per qari disimpan terpisah.
Permintaan 4xx tidak diulang; permintaan per-ayat dibatasi jumlah ayat surah.

## Struktur

```
index.html            kerangka: sidebar · now playing · antrean · overlay lirik
css/styles.css        tema gelap player (token warna, grid layout)
js/api.js             data + cache + normalisasi ayat + URL audio
js/player.js          mesin audio: antrean, ulang, laju, A–B, volume, prefetch
js/render.js          baris antrean (track) + strip arti perkata
js/lyricdock.js       lirik otomatis: kaca transparan, gulir, auto-follow
js/hafalan.js         metode hafalan: buildSteps, sesi, putaran, resume
js/lyric.js           tampilan lirik layar penuh
js/app.js             state, navigasi, durasi lazy, keyboard, deep link, PWA
serve.cjs             server statis lokal
sw.js                 cache shell (bukan API/audio)
tools/cdp-test.cjs    uji fungsional end-to-end (14 pemeriksaan)
tools/build-figcraft.cjs   penyusun dokumen .figcraft
tools/render-figcraft.cjs  renderer verifikasi .figcraft → PNG
tools/make-icons.cjs  render ikon PWA presisi
dist/                 .figcraft + document.json + frame-*.png
```

## Desain (FigCraft)

`dist/al-kalam-player.figcraft` berisi 3 frame 1440×900:

1. **Pemutar · Gelap** — sidebar, cover, now playing, transport, antrean.
2. **Lirik · Layar penuh** — ayat aktif besar, terjemahan, progres, hint.
3. **Pemutar · Arti perkata** — strip kata aktif di bawah judul trek.
4. **Panel · Metode hafalan** — pratinjau langkah, kelompok/ulangan, estimasi.

`.figcraft` adalah ZIP berisi `document.json` (skema `figcraft` v1) dan `thumbnail.png`.
Dokumen disusun programatik (`tools/build-figcraft.cjs`) lalu **dirender sendiri** oleh
`tools/render-figcraft.cjs` untuk memverifikasi geometri.

> **Catatan jujur:** MCP FigCraft tidak terhubung di sesi ini, jadi file dibuat langsung
> dari skema, bukan lewat FigCraft. Renderer verifikasi meniru subset properti yang
> dipakai dan bukan pengganti renderer resmi — buka `.figcraft` di FigCraft untuk
> memastikan tampilan final dan mengeditnya.

## Batasan yang diketahui

- **Sinkronisasi kata masih perkiraan** (proporsi panjang kata terhadap durasi ayat);
  timing kata resmi tidak tersedia dari API.
- **Durasi trek dimuat bertahap** — baris yang belum terlihat masih menampilkan `—`.
- **Mushaf satu halaman per tampilan**; layout spread dua halaman belum dibuat meski
  `line_number` sudah tersedia.
- Tajwid, tafsir, dan unduh audio offline belum ada.
- Audio selalu dari jaringan.

## Verifikasi

```bash
node tools/cdp-test.cjs "http://127.0.0.1:8787/?page=2"
```

Memeriksa: antrean terender, teks Arab valid, URL audio, audio benar-benar berjalan,
durasi trek terisi, strip arti perkata, lirik buka/tutup, pergantian mode,
cakupan per ayat/juz/setengah juz, dan tidak ada error konsol.
Hasil mesin: `tools/cdp-result.json`; tangkapan layar: `preview-*.png`.

## Tampilan ponsel

Di layar ≤760px tata letaknya berubah:

- **Sidebar jadi laci** — tombol ☰ di topbar membuka pustaka/qari/ejaan; menutup
  lewat backdrop, `Esc`, atau otomatis setelah memilih cakupan.
- **Topbar dua baris** — baris 1: ☰ + pemilih surah & unit; baris 2: tombol
  Menghafal (lebar penuh) + panah sebelumnya/berikutnya.
- **Panel lirik berjalan** mengambil alih kolom kanan: ayat aktif besar & terpusat, kata menyala emas, ayat tetangga samar, menggulir sendiri (jeda 4 detik bila digulir manual).
- **Antrean ayat bisa dilipat** (default terlipat) — klik header ANTREAN AYAT ▾ untuk membuka daftar; pilihan tersimpan.
- **Cover kecil seperti album art** (66px, membulat) di samping judul — nuansa MP3 player
  mendapat ruang paling besar.
- **Bar pemutar ringkas** (114→152px) tetap di bawah; **lirik otomatis** menempel
  tepat di atasnya dengan lebar penuh dan tinggi maksimum 30vh.
- Antrean berupa kartu membulat (aktif bergradien hijau), bukan daftar bergaris.
- **Bar pemutar mengapung** (radius 22px, gradien, bayangan) dengan tombol bundar.
- FigCraft menyertakan frame **Ponsel · Pemutar** (390×844) di `dist/frame-5.png`.

Diuji otomatis pada **390×844**: tanpa geser samping (`overflowX = 0`), tombol
putar dan Menghafal terlihat, laci terbuka/tertutup benar.

## Info perulangan & estimasi waktu

Di atas antrean ada panel kecil yang selalu menjelaskan **apa yang akan diulang
dan berapa lama**:

```
PERULANGAN                        siap
8 langkah · tiap langkah 20× · 5 ayat + 2 grup + 1 penuh
≈ 39 menit 40 detik total
```

Saat berjalan, baris pertama berubah menjadi cakupan langkah aktif
(`2:3 · putaran 4/20`) dan sisa waktu dihitung ulang (`sisa ≈ 31 menit 20 detik`).

Mulai hafalan **langsung menutup panel pengaturan** (tidak lagi menutupi layar);
kontrol **Jeda / Berikutnya / Selesai** ada di kartu Perulangan, dan chip status
di topbar menunjukkan langkah berjalan.

Cara menghitung: setiap langkah = jumlah ayat pada langkah × 20 putaran, memakai
durasi audio tiap ayat (dari timing QUL; bila belum ada dipakai 8,5 detik/ayat).
Total = jumlah seluruh langkah; sisa = total − langkah yang sudah lewat.

## Lirik penuh di ponsel

Layar penuh (`F` / tombol *Lirik layar penuh*) pada ponsel menampilkan ayat Arab
berukuran besar (54–128px), kata aktif menyala emas, ayat sebelum/sesudah lebih
redup, terjemahan/transliterasi mengikuti pilihan mode teks. Kontrol diringkas:
`Aa` (ukuran/tebal/warna), mode teks, dan Tutup.

## APK Android

**[⬇️ Unduh APK terbaru](https://github.com/chandraokta/al-kalam/releases/latest)** ·
[riwayat versi](https://github.com/chandraokta/al-kalam/releases)

APK dibangun **tanpa Gradle**, memakai `aapt2` + `d8` + `apksigner` dari Android SDK.
Seluruh aset web (html/css/js/ikon) **dibundel di dalam APK** (`assets/www`), jadi
aplikasi terbuka tanpa internet; data ayat & audio diambil dari jaringan saat
dipakai lalu disimpan di perangkat.

| | |
|---|---|
| Versi terpasang di repo | **1.4.1** (versionCode 29) |
| Package | `com.chandraokta.alkalam` |
| minSdk / targetSdk | 24 / 35 |
| Ukuran APK | ±0,2 MB |
| Unduhan | [Releases](https://github.com/chandraokta/al-kalam/releases/latest) — aset `al-kalam-<versi>.apk` |

### Cara pasang di HP

1. Buka tautan **[Releases](https://github.com/chandraokta/al-kalam/releases/latest)**
   di HP, pilih aset `al-kalam-1.4.1.apk`.
2. Buka berkasnya → izinkan **"Instal aplikasi tak dikenal"** untuk Chrome/Files.
3. Jika Play Protect menampilkan peringatan, pilih **Tetap instal**
   (APK ditandatangani sendiri, bukan dari Play Store).

### Jika APK gagal dipasang ("Aplikasi tidak diinstal")

Pesan ini hampir selalu berasal dari perangkat, bukan dari berkasnya. Urutan
pemeriksaan:

1. **Hapus aplikasi lama dulu** — bila versi sebelumnya ditandatangani dengan kunci
   berbeda, Android menolak menimpa. Setelan → Aplikasi → Al-Kalam → *Copot pemasangan*.
2. **Izinkan sumber tak dikenal** untuk aplikasi yang membuka APK (Chrome/Files):
   Setelan → Aplikasi → Akses khusus → Instal aplikasi tak dikenal.
3. **Play Protect**: pada dialog peringatan pilih *Detail* → *Tetap instal*; bila
   masih diblokir, buka Play Store → profil → Play Protect → setelan → matikan
   *Pindai aplikasi* sementara. Di Samsung, matikan juga **Auto Blocker**.
4. **Pastikan unduhan utuh**: ukuran ±0,2 MB (207.237 byte). Bila ragu, unduh dari
   server lokal di jaringan yang sama (`http://<IP-komputer>:8787/dist/al-kalam.apk`)
   atau pasang lewat kabel:
   `adb install -r al-kalam-1.4.1.apk`.
### Membangun & merilis ulang

```bash
pwsh -File android/build.ps1        # bangun dist/al-kalam.apk
pwsh -File tools/publish-release.ps1  # buat Release GitHub + lampirkan APK
```

- Aset dimasukkan lewat 7-Zip karena `aapt2 -A` di Windows menulis separator
  backslash sehingga aset tak terbaca `AssetManager`; skrip build memverifikasi
  nama entri sebelum signing.
- Keystore: `android/alkalam.keystore` (lokal, tidak masuk repo; simpan agar
  versi baru bisa menimpa versi lama).

## Penyimpanan otomatis (offline)

Setiap kali sebuah halaman/juz diputar, data dan audionya langsung disimpan di
perangkat — pembukaan berikutnya tidak perlu internet lagi.

| Data | Tempat | Masa simpan |
|---|---|---|
| Teks ayat, terjemahan, transliterasi, arti perkata, timing kata | `localStorage` | **tidak kedaluwarsa** (versi cache `alkalam:v3`) |
| Berkas audio **per ayat** | **IndexedDB** `alkalam-media` | sampai batas 2 GB, berkas terlama dibuang otomatis |

Cara kerja:

1. Saat audio pertama kali diputar, berkasnya diunduh penuh di latar lalu disimpan
   ke IndexedDB; muncul notifikasi *"Audio tersimpan di perangkat"*.
2. Pada pemutaran berikutnya `player` melihat cache lebih dulu dan memakai object
   URL (`blob:`) — tidak ada permintaan jaringan.
3. Bila batas 2 GB terlampaui, berkas dengan waktu simpan paling lama dihapus
   (menyisakan 80% anggaran). Satu berkas dibatasi 200 MB.
4. Cache teks memakai kuota `localStorage`; bila penuh, sepertiga entri terlama
   dibuang, bukan semuanya.
5. Pemeriksaan otomatis: setelah memutar satu halaman lalu mematikan jaringan dan
   memuat ulang, antrean tetap tampil dan audio berbunyi dari `blob:`.

### Aturan unduhan audio

| Cakupan | Perilaku unduhan |
|---|---|
| Per halaman, setengah juz, rubu', pilih ayat & surat | **seluruh cakupan diunduh otomatis** saat dibuka (cukup kecil) |
| Per juz | mengikuti pemutaran (per ayat), karena satu juz terlalu besar |
| Per ayat | hanya ayat yang diputar |
| Tombol **Seluruh Qur'an** | mengunduh 6.236 berkas per ayat (±1,3 GB) dengan progres & bisa dibatalkan |

Panel **AUDIO OFFLINE** di sidebar menampilkan jumlah ayat dan ukuran yang sudah
tersimpan, tombol *Unduh cakupan ini*, *Seluruh Qur'an*, bilah progres, dan status
unduhan. Anggaran penyimpanan 2 GB dengan pembersihan berkas terlama.

## Skin tampilan

Tersedia pilihan skin di sidebar (**Skin tampilan**: Klasik · Vinyl · Kaset),
tersimpan di pengaturan dan bisa ditambah lewat CSS.

| Skin | Ciri |
|---|---|
| **Klasik** | tampilan bawaan (hijau-emas) |
| **Vinyl** | cover menjadi piringan hitam berputar (6 detik/rotasi) dengan label emas berisi nama surah dan lengan pick-up; berputar hanya saat audio diputar, berhenti saat jeda |
| **Kaset** | cover menjadi kaset tape: label nama surah, dua gulungan yang berputar berlawanan arah (2,6 detik/rotasi), jendela pita |

Palet aksen ikut berubah: vinyl hangat (amber), kaset retro (teal). Animasi
memakai kelas `is-playing` pada `body` yang disinkronkan dengan status pemutar,
sehingga benar-benar berhenti saat jeda.

Desain FigCraft menyertakan frame **Skin · Vinyl & Kaset** (`dist/frame-6.png`).

