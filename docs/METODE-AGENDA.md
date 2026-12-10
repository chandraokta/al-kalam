# Metode "Agenda 3 Waktu"

Metode kedua di Al-Kalam. Berbeda dari **Kitab 20×** yang menghabiskan satu
halaman dalam satu duduk, metode ini **menyicil target ke tiga waktu** dalam
sehari sehingga hafalan terbentuk lewat tiga sentuhan pendek, bukan satu sesi
panjang.

## Gagasan

Hafalan mudah lepas bila hanya disentuh sekali. Agenda 3 waktu membagi target
menjadi tiga bagian dan menempatkannya pada waktu-waktu yang sudah menempel
pada rutinitas harian:

| Urutan | Sesi | Saran waktu |
|---|---|---|
| 1 | Sebelum tidur | setelah isya, sebelum tidur |
| 2 | Setelah Subuh | setelah shalat Subuh |
| 3 | Setelah Ashar | setelah shalat Ashar |

Tiga waktu itu **saran kami**, bukan jadwal yang mengikat: Anda bebas memakai
satupun sesi kapan saja, dan boleh mengulang sesi yang sama.

Sesi **ketiga adalah final** — di situlah target dinyatakan tuntas untuk hari itu.
Bila ingin memulai dari sesi lain, pilih **Mulai sesi dari** di panel (hanya
mengatur urutan tampil, bukan kewajiban waktu).
Urutannya mengikuti sesi awal yang dipilih:

- mulai **Malam** → Malam, Subuh, Ashar (final Ashar)
- mulai **Subuh** → Subuh, Ashar, Malam (final Malam)
- mulai **Ashar** → Ashar, Malam, Subuh (final Subuh)

## Cara mengulang: rentang penuh × N putaran

Setiap sesi memutar **seluruh rentang target** (mis. satu halaman penuh)
berulang-ulang. Tidak ada pemotongan di tengah berkas: sesi berhenti hanya
setelah satu putaran benar-benar selesai.

Jumlah putaran dihitung dari jatah menit dibagi perkiraan durasi rentang:

```
putaran = bulatkan(jatah menit ÷ durasi satu putaran)
```

Contoh: satu halaman butuh 2 menit 35 detik, jatah 20 menit → **8 putaran**
(≈ 20 menit 40 detik). Bila 7 putaran ≈ 18 menit, hasilnya masih dalam
toleransi ±5 menit. Karena itu sesi bisa sedikit lebih lama atau lebih cepat
dari jatah — yang penting **berkas selesai diputar**, bukan terpotong timer.

Jatah menit tiap sesi tetap bisa diatur: **15, 20, 30, 45, 60 menit**, atau
rentang seperti **15–30** (putaran dihitung dari batas atas, sesi boleh
ditandai selesai lebih awal).

## Cara memakai

1. Pilih cakupan di sidebar (halaman, juz, setengah juz, rubu', atau rentang).
2. Buka sidebar → **Metode hafalan** → **Agenda 3 waktu**.
3. Tentukan **Mulai dari**, **Ulangan per ayat**, dan **durasi** tiap sesi.
4. Periksa ringkasan: pembagian ayat per sesi + sesi final.
5. Tekan **Buat agenda**. Kartu **AGENDA 3 WAKTU** muncul di atas antrean.
6. Saat waktunya tiba, tekan **Mulai sesi** — aplikasi memutar seluruh rentang
   berulang sesuai jumlah putaran, lalu berhenti sendiri setelah putaran terakhir
   selesai.
7. **Selesai sesi** menandai sesi tuntas lebih awal dan berpindah ke sesi berikutnya.
8. **Tutup** menghapus agenda hari itu.

Agenda disimpan di perangkat (`alkalam:agenda:v1`) dan berlaku untuk hari itu;
besoknya dimulai dari awal.

## Pemisahan dari metode lain

Kedua metode tidak berbagi panel maupun kartu:

| | Kitab 20× | Agenda 3 waktu |
|---|---|---|
| Modul | `js/hafalan.js` | `js/agenda.js` |
| Satuan kerja | langkah (ayat → gabungan → penuh) | sesi waktu |
| Panel | *Susun program ulangan* | *Agenda 3 waktu* |
| Kartu | **Perulangan** | **Agenda 3 waktu** |
| State | `alkalam:hafalan:v1` | `alkalam:agenda:v1` |

Saat satu metode berjalan, kartu metode lain disembunyikan dan panelnya menolak
dibuka sampai sesi itu ditutup — sehingga tombol tidak pernah bertumpuk.

## Jeda & lanjut (data tidak hilang)

Saat menekan **Jeda** (atau menutup tab), aplikasi menyimpan:

- jumlah putaran yang sudah selesai,
- ayat terakhir yang sedang diputar,
- detik terakhir pada ayat itu,
- total waktu yang sudah berjalan.

Tombol berubah menjadi **Lanjutkan** dan sesi melanjutkan tepat dari ayat & detik
tersebut — bukan dari awal halaman. Posisi juga bertahan setelah halaman dimuat
ulang atau aplikasi ditutup, selama masih hari yang sama.