/*
  KONFIGURASI FIREBASE (OPSIONAL)

  Tanpa diisi pun game sudah bisa dimainkan online dari HP masing-masing,
  memakai server relay publik gratis (HiveMQ) yang sudah tertanam di game.

  Isi bagian ini hanya jika ingin server sendiri yang lebih stabil dan privat:
  1. Firebase Console > Project settings > General > Your apps > SDK setup and configuration > Config
  2. Salin nilai-nilainya ke bawah ini (apiKey, authDomain, databaseURL, dst).
  3. Pastikan databaseURL terisi. Kalau kosong, buat Realtime Database dulu lalu salin ulang config-nya.
*/
window.FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  databaseURL: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
