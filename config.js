/*
  KONFIGURASI FIREBASE
  1. Buka Firebase Console > Project settings > General > Your apps > SDK setup and configuration > Config
  2. Salin nilai-nilainya ke bawah ini (apiKey, authDomain, databaseURL, dst).
  3. Pastikan databaseURL terisi. Kalau kosong, buat Realtime Database dulu lalu salin ulang config-nya.

  Selama apiKey atau databaseURL masih kosong, game berjalan dalam Mode Demo
  (multiplayer hanya antar tab di satu perangkat, cocok untuk mencoba).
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
