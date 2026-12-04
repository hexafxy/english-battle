# English Battle

Duel Business English bareng rekan kerja. Sepuluh level, satu room, satu juara.

Satu orang membuat room, teman bergabung dari HP masing-masing lewat link atau kode 5 karakter, lalu semua menjawab soal yang sama secara serentak. Ada timer, bonus kecepatan, combo, papan rank tiap level, dan podium di akhir.

## Main online

Game langsung bisa dimainkan online dari HP masing-masing tanpa setup. Koneksi antar pemain memakai server relay publik gratis (HiveMQ, cadangan test.mosquitto.org) yang sudah tertanam di game. Status koneksi tampil di halaman awal.

### Opsional: server sendiri dengan Firebase

Untuk koneksi yang lebih stabil dan privat:

1. Buat project di [Firebase Console](https://console.firebase.google.com), lalu buat **Realtime Database** (lokasi Singapore, mode locked).
2. Di tab **Rules**, tempel isi `database.rules.json`, lalu **Publish**.
3. Daftarkan aplikasi Web di **Project settings > Your apps**, salin nilai `firebaseConfig`.
4. Di repo ini, buka `config.js`, klik ikon pensil (Edit), tempel nilainya, lalu **Commit changes**. GitHub Pages memperbarui situs dalam 1 sampai 2 menit.

Panduan lengkap ada di `PANDUAN.txt`.

## Mengubah soal

Semua soal ada di `questions.js`. Edit langsung di GitHub dengan ikon pensil, lalu commit.

## Isi repo

| File | Fungsi |
|---|---|
| `index.html`, `style.css`, `app.js` | Game |
| `questions.js` | Bank soal dan daftar level |
| `config.js` | Konfigurasi Firebase |
| `database.rules.json` | Aturan keamanan untuk Firebase Realtime Database |
