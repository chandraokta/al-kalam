# Metode Menghafal Al-Qur'an di Al-Kalam

Aplikasi ini **terinspirasi dari kitab**:

> **أسهل طريقة لحفظ القرآن الكريم**
> *“Cara termudah menghafal Al-Qur'an”*
> Dr. Abdul Muhsin bin Muhammad al-Qasim — imam Masjid Nabawi, Madinah.

Kitab kecil itu menjelaskan satu metode yang sangat sederhana: **ulangi, jangan
paksa**. Al-Kalam mengubah metode tersebut menjadi tombol dan langkah otomatis,
supaya Anda tinggal **mengikuti** bacaan.

---

## 1. Gagasan dasarnya

Banyak orang gagal menghafal karena mencoba **memaksa** hafalan sekaligus:
membaca satu halaman berulang-ulang tanpa struktur, lalu merasa tidak hafal.

Kitab itu menawarkan jalan lain:

> Hafalan tidak dibentuk dengan memaksa, tetapi dengan **pengulangan yang
> teratur** — satu ayat dulu sampai lekat, baru disambung, lalu digabung.

Karena itulah tagline aplikasi ini:

> **“Memorize the Qur'an without memorizing — just follow along.”**
> *Menghafal Qur'an tanpa harus memaksa menghafal — cukup ikuti.*

Anda tidak perlu menatap teks dan menghafal mati-matian. Anda cukup **memutar
dan mengikuti**; pengulangan yang sama, dengan sorotan kata dan suara qari,
membentuk hafalan dengan sendirinya.

---

## 2. Metode asli (satu halaman = 8 ayat)

Kitab itu mencontohkan Surah Al-Jumu'ah. Urutannya:

| Langkah | Yang diulang | Putaran |
|---|---|---|
| 1 | Ayat 1 | 20× |
| 2 | Ayat 2 | 20× |
| 3 | Ayat 3 | 20× |
| 4 | Ayat 4 | 20× |
| 5 | **Ayat 1–4** (disambung) | 20× |
| 6 | Ayat 5 | 20× |
| 7 | Ayat 6 | 20× |
| 8 | Ayat 7 | 20× |
| 9 | Ayat 8 | 20× |
| 10 | **Ayat 5–8** | 20× |
| 11 | **Seluruh halaman (1–8)** | 20× |

Prinsip penting dari kitab:

- **Satu halaman per hari** — jangan menambah sebelum benar-benar kokoh.
- Sebelum masuk halaman baru, **baca halaman sebelumnya** dari awal sampai akhir
  20× agar tidak lepas.
- Jangan terburu-buru menambah jumlah; yang penting hafalan **melekat**.

---

## 3. Muraja'ah (menjaga hafalan)

Kitab itu membagi Al-Qur'an menjadi tiga bagian:

1. **Bagian I** — An-Nas → Al-Ankabut
2. **Bagian II** — Al-Qasas → Yunus
3. **Bagian III** — At-Taubah → Al-Baqarah

Jadwal yang disarankan:

- Setelah hafal **10 juz** (Bagian I): berhenti sebulan untuk muraja'ah,
  **setengah juz per hari**.
- Lalu Bagian II sebulan: setengah juz per hari **+ 8 halaman Bagian I**.
- Lalu Bagian III sebulan: setengah juz per hari **+ 1 juz dari An-Nas → Yunus**.
- Setelah khatam: baca **2 juz tiga kali sehari** → khatam setiap dua minggu.
  Dengan begitu, dalam **setahun** hafalan menjadi kokoh.

Sebagai variasi, kitab itu juga memberi jadwal 7 hari:

| Hari | Bacaan |
|---|---|
| 1 | Al-Fatihah → An-Nisa |
| 2 | Al-Ma'idah → At-Taubah |
| 3 | Yunus → An-Nahl |
| 4 | Al-Isra → Al-Furqan |
| 5 | Asy-Syu'ara → Yasin |
| 6 | Ash-Shaffat → Al-Hujurat |
| 7 | Qaf → An-Nas |

---

## 4. Menerapkannya di Al-Kalam

Semua langkah di atas sudah menjadi **program otomatis**.

### Langkah demi langkah

1. Buka **http://127.0.0.1:8787** (atau APK di HP).
2. Di sidebar, pilih **Per halaman** dan tentukan halaman yang ingin dihafal.
   (Bisa juga **Per rubu'** atau **Per juz** untuk muraja'ah.)
3. Tekan tombol **◎ Hafal Halaman Ini** di topbar.
4. Di panel yang muncul, set:
   - **Kelompok** = **4 ayat** (default),
   - **Ulangan per langkah** = **20×** (default).
5. Perhatikan daftar langkahnya — persis urutan kitab:
   ayat 1–4 masing-masing 20×, **gabungan 4 ayat** 20×, ayat 5–8 masing-masing
   20×, **gabungan** 20×, lalu **seluruh halaman** 20×.
6. Tekan **Mulai hafalan**. Panel menutup; kontrol pindah ke kartu **Perulangan**.

### Selama berjalan

- **Lirik berjalan** menyorot kata yang sedang diucapkan (timing resmi QUL),
  jadi mata dan telinga mengikuti kata yang sama.
- Kartu **Perulangan** menampilkan `langkah 3/8`, `2:3 · putaran 4/20`, serta
  **estimasi sisa waktu**.
- Tombol **Jeda**, **Berikutnya**, **Selesai** ada di kartu itu.
- Chip di topbar (`Hafalan 3/8 · 4/20`) menunjukkan posisi.

### Agar bisa dipakai tanpa internet

- Membuka satu halaman otomatis mengunduh audio halaman itu (per ayat).
- Untuk persiapan panjang, gunakan **Audio offline → Seluruh Qur'an**.
- Setelah tersimpan, halaman bisa dibuka dan diputar tanpa jaringan.

### Muraja'ah dengan aplikasi

- Gunakan cakupan **Per juz** (atau **Setengah juz** = 1A/1B) untuk mengulang
  bagian yang sudah dihafal.
- Untuk hafalan lama, cukup tekan putar dan ikuti — tanpa perlu menyusun
  program baru.

---

## 5. Mengapa “cukup ikuti” bisa bekerja

1. **Pengulangan terstruktur** — 20× per ayat jauh lebih efektif daripada
   membaca satu halaman berulang tanpa fokus.
2. **Dua jalur ingatan** — suara qari (auditori) dan sorotan kata (visual)
   masuk bersamaan.
3. **Beban dipindahkan ke mesin** — Anda tidak perlu menghitung putaran atau
   mengingat langkah; aplikasi yang menghitung.
4. **Konsisten, bukan memaksa** — satu halaman sehari, tanpa menambah sebelum
   kokoh, sesuai nasihat kitab.

---

## 6. Kredit

- Metode: **Dr. Abdul Muhsin bin Muhammad al-Qasim**, kitab
  *أسهل طريقة لحفظ القرآن الكريم*.
- Teks ayat & terjemahan: [quran.com](https://quran.com) API.
- Audio: [everyayah.com](https://everyayah.com).
- Timing kata: data QUL/QDC.
- Al-Kalam adalah proyek pribadi, **tidak berafiliasi** dengan penulis kitab
  maupun layanan di atas.
