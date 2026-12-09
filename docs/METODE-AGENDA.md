# Metode "Agenda 3 Waktu"

Metode kedua di Al-Kalam. Berbeda dari **Kitab 20×** yang menghabiskan satu
halaman dalam satu duduk, metode ini **menyicil target ke tiga waktu** dalam
sehari sehingga hafalan terbentuk lewat tiga sentuhan pendek, bukan satu sesi
panjang.

## Gagasan

Hafalan mudah lepas bila hanya disentuh sekali. Agenda 3 waktu membagi target
menjadi tiga bagian dan menempatkannya pada waktu-waktu yang sudah menempel
pada rutinitas harian:

| Urutan | Sesi | Waktu |
|---|---|---|
| 1 | Sebelum tidur | setelah isya, sebelum tidur |
| 2 | Setelah Subuh | setelah shalat Subuh |
| 3 | Setelah Ashar | setelah shalat Ashar |

Sesi **ketiga adalah final** — di situlah target dinyatakan tuntas untuk hari itu.
Urutannya mengikuti sesi awal yang dipilih:

- mulai **Malam** → Malam, Subuh, Ashar (final Ashar)
- mulai **Subuh** → Subuh, Ashar, Malam (final Malam)
- mulai **Ashar** → Ashar, Malam, Subuh (final Subuh)

## Jatah waktu

Tiap sesi punya durasi sendiri: **15, 20, 30, 45, atau 60 menit**, atau berupa
**rentang** (15–30, 20–45, 30–60). Pada mode rentang, batas atas dipakai sebagai
penghenti otomatis; pengguna boleh menandai sesi selesai lebih awal.

Ulangan per ayat juga bisa diatur: **5×, 10×, atau 20×**. Selama jatah waktu
belum habis, antrean sesi diulang terus dari ayat pertama.

## Cara memakai

1. Pilih cakupan di sidebar (halaman, juz, setengah juz, rubu', atau rentang).
2. Buka sidebar → **Metode hafalan** → **Agenda 3 waktu**.
3. Tentukan **Mulai dari**, **Ulangan per ayat**, dan **durasi** tiap sesi.
4. Periksa ringkasan: pembagian ayat per sesi + sesi final.
5. Tekan **Buat agenda**. Kartu **AGENDA 3 WAKTU** muncul di atas antrean.
6. Saat waktunya tiba, tekan **Mulai sesi** — aplikasi memutar bagian sesi itu,
   menghitung mundur, dan berhenti sendiri saat jatah habis.
7. **Selesai sesi** menandai sesi tuntas dan berpindah ke sesi berikutnya.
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
