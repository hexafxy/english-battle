/*
  English Battle: bank soal & daftar level
  Mau menambah soal? Cukup tambahkan baris baru dengan format yang sama di kelompok yang sesuai.
  Setiap kelompok idealnya punya minimal 14 soal agar Final Mix tetap bervariasi.
*/

window.EB_LEVELS = [
  { type: "vocab",    name: "Vocab Blitz",            desc: "Pilih arti kata bisnis yang tepat.",                 time: 15 },
  { type: "emoji",    name: "Emoji Idioms",           desc: "Tebak idiom kantor dari rangkaian emoji.",           time: 15 },
  { type: "synant",   name: "Synonym & Antonym",      desc: "Cari padanan atau lawan kata.",                      time: 15 },
  { type: "scramble", name: "Word Scramble",          desc: "Ketuk huruf untuk menyusun kata yang benar.",        time: 30 },
  { type: "spelling", name: "Spelling Bee",           desc: "Dengarkan kata, lalu ketik ejaannya.",               time: 30 },
  { type: "grammar",  name: "Grammar Fix",            desc: "Lengkapi kalimat dengan bentuk yang benar.",         time: 20 },
  { type: "tf",       name: "True or False",          desc: "Kalimatnya benar atau salah? Putuskan cepat.",       time: 10 },
  { type: "builder",  name: "Sentence Builder",       desc: "Ketuk kata sesuai urutan kalimat yang benar.",       time: 40 },
  { type: "idiom",    name: "Idioms & Phrasal Verbs", desc: "Ungkapan yang sering muncul di email dan meeting.",  time: 15 },
  { type: "mix",      name: "Final Mix",              desc: "Campuran semua jenis soal. Penentuan juara.",        time: 0 }
];

window.EB_BANK = {

  /* Level 1: kata bisnis, pilih arti dalam Bahasa Indonesia */
  vocab: [
    { w: "Reimburse",   a: "Mengganti uang yang sudah dikeluarkan karyawan", o: ["Memotong gaji karyawan", "Menunda pembayaran tagihan", "Menagih utang ke klien"] },
    { w: "Stakeholder", a: "Pihak yang berkepentingan atas suatu proyek",    o: ["Pemegang saham mayoritas", "Penanggung jawab keuangan", "Karyawan kontrak"] },
    { w: "Bottleneck",  a: "Titik hambatan yang memperlambat proses",        o: ["Tahap akhir sebuah proyek", "Kemasan produk", "Jalur distribusi utama"] },
    { w: "Feasible",    a: "Layak dan memungkinkan untuk dilakukan",          o: ["Wajib dilakukan segera", "Sudah disetujui atasan", "Berisiko sangat tinggi"] },
    { w: "Mandatory",   a: "Wajib, tidak boleh dilewatkan",                   o: ["Boleh dipilih sesuai kebutuhan", "Berlaku sementara", "Khusus untuk manajer"] },
    { w: "Leverage",    a: "Memanfaatkan sesuatu secara maksimal",            o: ["Menyeimbangkan anggaran", "Mengurangi risiko", "Meminjam dana ke bank"] },
    { w: "Employee turnover", a: "Tingkat karyawan yang keluar dan diganti",  o: ["Total keuntungan bersih", "Pergantian shift kerja", "Rapat akhir tahun"] },
    { w: "Onboarding",  a: "Proses pengenalan untuk karyawan baru",           o: ["Proses seleksi kandidat", "Perjalanan dinas", "Pemutusan kontrak kerja"] },
    { w: "Revenue",     a: "Total pendapatan dari penjualan",                 o: ["Keuntungan bersih setelah pajak", "Modal awal usaha", "Biaya operasional"] },
    { w: "Workload",    a: "Beban kerja",                                     o: ["Jam kerja", "Ruang kerja", "Hasil kerja"] },
    { w: "Appraisal",   a: "Penilaian kinerja karyawan",                      o: ["Kenaikan gaji tahunan", "Surat peringatan", "Pelatihan karyawan"] },
    { w: "Liaise",      a: "Berkoordinasi sebagai penghubung antarpihak",     o: ["Mendelegasikan tugas", "Menyetujui anggaran", "Mewawancarai kandidat"] },
    { w: "Tentative",   a: "Bersifat sementara dan belum pasti",              o: ["Sudah final", "Sangat mendesak", "Sudah dibatalkan"] },
    { w: "Benchmark",   a: "Tolok ukur untuk membandingkan kinerja",          o: ["Target penjualan bulanan", "Logo perusahaan", "Batas waktu proyek"] },
    { w: "Headcount",   a: "Jumlah karyawan",                                 o: ["Jumlah kepala divisi", "Daftar hadir rapat", "Hasil voting tim"] },
    { w: "Invoice",     a: "Faktur tagihan",                                  o: ["Surat penawaran harga", "Bukti transfer", "Laporan stok gudang"] }
  ],

  /* Level 2: tebak idiom dari emoji */
  emoji: [
    { e: "🧊🔨",   a: "Break the ice",               o: ["Get cold feet", "Skate on thin ice", "Hit the nail on the head"], exp: "Mencairkan suasana yang kaku, misalnya di awal meeting." },
    { e: "⏰💰",   a: "Time is money",               o: ["Time flies", "Money talks", "Beat the clock"], exp: "Waktu itu berharga, jangan disia-siakan." },
    { e: "🐘🛋️",  a: "The elephant in the room",    o: ["A white elephant", "Room for improvement", "A big fish in a small pond"], exp: "Masalah besar yang semua orang tahu tapi enggan dibahas." },
    { e: "🍰👌",   a: "A piece of cake",             o: ["Icing on the cake", "Bread and butter", "Have your cake and eat it"], exp: "Sesuatu yang sangat mudah dikerjakan." },
    { e: "🌧️🎟️", a: "Take a rain check",           o: ["Under the weather", "Save for a rainy day", "Steal someone's thunder"], exp: "Menolak ajakan sekarang dengan sopan, tapi mau di lain waktu." },
    { e: "🚢🙋",   a: "On board",                    o: ["Above board", "Go overboard", "Rock the boat"], exp: "Setuju dan ikut mendukung rencana." },
    { e: "🔨📌",   a: "Hit the nail on the head",    o: ["Break the ice", "Nail it down", "Bite the bullet"], exp: "Mengatakan sesuatu dengan sangat tepat." },
    { e: "🔙✏️📋", a: "Back to the drawing board",  o: ["Draw the line", "Cross that bridge later", "Tick all the boxes"], exp: "Mulai ulang dari awal karena rencana sebelumnya gagal." },
    { e: "🦶❄️",   a: "Get cold feet",               o: ["Break the ice", "Put your foot down", "Cold call"], exp: "Mendadak ragu atau takut tepat sebelum melakukan hal penting." },
    { e: "🤒🌦️",  a: "Under the weather",           o: ["Weather the storm", "Take a rain check", "Feeling blue"], exp: "Sedang kurang enak badan." },
    { e: "🔥🌉",   a: "Burn your bridges",           o: ["Cross that bridge when you come to it", "Bridge the gap", "Play with fire"], exp: "Merusak hubungan sampai tidak bisa kembali, misalnya resign dengan cara buruk." },
    { e: "🍎🆚🍊", a: "Comparing apples and oranges", o: ["The apple of my eye", "A bad apple", "Low-hanging fruit"], exp: "Membandingkan dua hal yang memang tidak sebanding." },
    { e: "🌳🍎⬇️", a: "Low-hanging fruit",           o: ["Bear fruit", "Cherry-pick", "Comparing apples and oranges"], exp: "Target yang paling mudah dicapai, dikerjakan lebih dulu." },
    { e: "💭📦➡️", a: "Think outside the box",       o: ["Tick the box", "Box someone in", "Out of the blue"], exp: "Berpikir kreatif di luar cara yang biasa." },
    { e: "⚾🏟️🔢", a: "A ballpark figure",          o: ["Play hardball", "Touch base", "Out of left field"], exp: "Angka perkiraan kasar, belum pasti." },
    { e: "👁️🤝👁️", a: "See eye to eye",            o: ["Turn a blind eye", "Keep an eye on", "An eye-opener"], exp: "Sependapat atau sepaham." }
  ],

  /* Level 3: synonym (padanan) dan antonym (lawan kata) */
  synant: [
    { w: "postpone",      k: "synonym", a: "delay",      o: ["cancel", "advance", "confirm"] },
    { w: "approximately", k: "synonym", a: "roughly",    o: ["exactly", "rarely", "quickly"] },
    { w: "crucial",       k: "synonym", a: "essential",  o: ["optional", "minor", "casual"] },
    { w: "commence",      k: "synonym", a: "begin",      o: ["finish", "pause", "continue"] },
    { w: "reluctant",     k: "synonym", a: "hesitant",   o: ["eager", "ready", "confident"] },
    { w: "obtain",        k: "synonym", a: "acquire",    o: ["lose", "offer", "refuse"] },
    { w: "inquire",       k: "synonym", a: "ask",        o: ["answer", "ignore", "inform"] },
    { w: "punctual",      k: "synonym", a: "on time",    o: ["delayed", "absent", "careless"] },
    { w: "expand",        k: "antonym", a: "shrink",     o: ["grow", "extend", "develop"] },
    { w: "temporary",     k: "antonym", a: "permanent",  o: ["brief", "short-term", "interim"] },
    { w: "profit",        k: "antonym", a: "loss",       o: ["revenue", "gain", "income"] },
    { w: "accurate",      k: "antonym", a: "incorrect",  o: ["precise", "exact", "correct"] },
    { w: "flexible",      k: "antonym", a: "rigid",      o: ["adaptable", "versatile", "open"] },
    { w: "strengthen",    k: "antonym", a: "weaken",     o: ["reinforce", "boost", "support"] },
    { w: "mandatory",     k: "antonym", a: "optional",   o: ["required", "compulsory", "essential"] },
    { w: "retain",        k: "antonym", a: "lose",       o: ["keep", "hold", "maintain"] }
  ],

  /* Level 4: susun huruf acak, h = petunjuk */
  scramble: [
    { w: "BUDGET",    h: "Rencana anggaran biaya" },
    { w: "CLIENT",    h: "Pelanggan yang memakai jasa kita" },
    { w: "MEETING",   h: "Rapat" },
    { w: "PROFIT",    h: "Keuntungan" },
    { w: "AGENDA",    h: "Daftar hal yang dibahas dalam rapat" },
    { w: "SALARY",    h: "Gaji bulanan" },
    { w: "MANAGER",   h: "Orang yang memimpin sebuah tim" },
    { w: "PROJECT",   h: "Pekerjaan dengan tujuan dan tenggat tertentu" },
    { w: "INVOICE",   h: "Faktur tagihan" },
    { w: "DEADLINE",  h: "Batas waktu" },
    { w: "CONTRACT",  h: "Perjanjian kerja tertulis" },
    { w: "STRATEGY",  h: "Rencana besar untuk mencapai tujuan" },
    { w: "PROPOSAL",  h: "Usulan tertulis untuk klien atau atasan" },
    { w: "COLLEAGUE", h: "Rekan kerja" },
    { w: "PROMOTION", h: "Kenaikan jabatan" },
    { w: "SCHEDULE",  h: "Jadwal" }
  ],

  /* Level 5: ejaan yang sering salah, h = arti, ex = contoh kalimat */
  spelling: [
    { w: "schedule",      h: "jadwal",                 ex: "Let me check my ___ first." },
    { w: "receive",       h: "menerima",               ex: "Did you ___ my email this morning?" },
    { w: "colleague",     h: "rekan kerja",            ex: "My ___ will join the call." },
    { w: "necessary",     h: "perlu, diperlukan",      ex: "Is it ___ to attend the training?" },
    { w: "accommodate",   h: "menampung, mengakomodasi", ex: "The room can ___ twenty people." },
    { w: "guarantee",     h: "jaminan, menjamin",      ex: "We ___ delivery within three days." },
    { w: "separate",      h: "terpisah",               ex: "Please send it in a ___ email." },
    { w: "committee",     h: "panitia, komite",        ex: "The ___ will decide next week." },
    { w: "definitely",    h: "pasti, tentu saja",      ex: "I will ___ finish it today." },
    { w: "maintenance",   h: "pemeliharaan",           ex: "The server is down for ___." },
    { w: "occurred",      h: "terjadi (bentuk lampau)", ex: "The error ___ twice yesterday." },
    { w: "questionnaire", h: "kuesioner",              ex: "Please fill in the ___ before Friday." },
    { w: "entrepreneur",  h: "pengusaha",              ex: "She is a young ___ from Bandung." },
    { w: "business",      h: "bisnis, usaha",          ex: "How is your ___ going?" },
    { w: "calendar",      h: "kalender",               ex: "I have added the meeting to my ___." },
    { w: "acknowledge",   h: "mengakui, mengonfirmasi penerimaan", ex: "Please ___ receipt of this letter." }
  ],

  /* Level 6: grammar, tanda ___ menjadi bagian yang dikosongkan */
  grammar: [
    { s: "I look forward to ___ from you.", a: "hearing", o: ["hear", "heard", "have heard"], exp: "Setelah “look forward to”, gunakan verb-ing." },
    { s: "She has worked here ___ 2019.", a: "since", o: ["for", "from", "at"], exp: "“Since” untuk titik waktu, “for” untuk durasi (for five years)." },
    { s: "If I ___ the report earlier, I would have sent it.", a: "had finished", o: ["finished", "have finished", "would finish"], exp: "Conditional tipe 3: if + had + V3, lalu would have + V3." },
    { s: "The meeting ___ postponed until further notice.", a: "has been", o: ["have been", "has", "is been"], exp: "Subjek tunggal dalam bentuk pasif present perfect: has been + V3." },
    { s: "Please let me know if you ___ any questions.", a: "have", o: ["will have", "having", "had"], exp: "Di klausa “if” untuk masa depan, pakai present simple." },
    { s: "We need to ___ a decision by Friday.", a: "make", o: ["do", "build", "give"], exp: "Collocation yang tepat adalah “make a decision”." },
    { s: "Could you send me ___ information about the event?", a: "more", o: ["many", "a few", "several"], exp: "“Information” adalah uncountable noun, jadi tidak bisa dengan many, a few, atau several." },
    { s: "By the time the client arrived, we ___ the slides.", a: "had already prepared", o: ["have already prepared", "are already preparing", "will already prepare"], exp: "Past perfect untuk kegiatan yang selesai sebelum kejadian lampau lainnya." },
    { s: "He is responsible ___ managing the budget.", a: "for", o: ["of", "to", "about"], exp: "Pasangan yang benar: responsible for + verb-ing." },
    { s: "This is the ___ proposal we have received so far.", a: "best", o: ["better", "most good", "more better"], exp: "Bentuk superlative dari good adalah best." },
    { s: "The new policy allows employees ___ from home.", a: "to work", o: ["working", "work", "worked"], exp: "Pola yang benar: allow someone to + verb." },
    { s: "___ you need any help, please contact me.", a: "Should", o: ["Would", "Could", "Shall"], exp: "“Should you need…” adalah versi formal dari “If you need…”, umum di email." },
    { s: "Our team ___ on this project since January.", a: "has been working", o: ["is working", "works", "worked"], exp: "Present perfect continuous untuk kegiatan yang dimulai di masa lalu dan masih berjalan." },
    { s: "There are ___ people in the office today than yesterday.", a: "fewer", o: ["less", "little", "much"], exp: "“Fewer” untuk benda yang bisa dihitung, “less” untuk yang tidak bisa dihitung." },
    { s: "The report must be submitted ___ Friday at the latest.", a: "by", o: ["until", "in", "at"], exp: "“By” berarti paling lambat pada waktu tersebut." }
  ],

  /* Level 7: true or false, a = true jika kalimat sudah benar */
  tf: [
    { s: "We discussed about the new budget.", a: false, exp: "“Discuss” tidak memakai “about”. Benar: We discussed the new budget." },
    { s: "Please find attached the revised proposal.", a: true, exp: "Ungkapan formal yang lazim di email untuk melampirkan file." },
    { s: "I am agree with your suggestion.", a: false, exp: "“Agree” adalah kata kerja. Benar: I agree with your suggestion." },
    { s: "She is good at handling difficult clients.", a: true, exp: "Pola yang benar: good at + verb-ing." },
    { s: "Can you borrow me your charger?", a: false, exp: "Borrow artinya meminjam dari orang lain. Benar: Can you lend me your charger?" },
    { s: "I have been working here for three years.", a: true, exp: "Present perfect continuous dengan “for” untuk durasi." },
    { s: "He explained me the procedure.", a: false, exp: "Benar: He explained the procedure to me." },
    { s: "Let's go back to the main topic.", a: true, exp: "Ungkapan natural untuk mengembalikan arah diskusi." },
    { s: "The informations in the report are correct.", a: false, exp: "Information tidak punya bentuk jamak. Benar: The information in the report is correct." },
    { s: "I look forward to meeting you.", a: true, exp: "Setelah “look forward to” memang memakai verb-ing." },
    { s: "I will send you the file until Friday.", a: false, exp: "Untuk batas waktu pakai “by”: I will send you the file by Friday." },
    { s: "Each employee has their own locker.", a: true, exp: "“Each” diikuti kata kerja tunggal, dan “their” diterima sebagai kata ganti netral." },
    { s: "My boss gave me many advices.", a: false, exp: "Advice tidak bisa dijamakkan. Benar: My boss gave me a lot of advice." },
    { s: "Please revert back to me as soon as possible.", a: false, exp: "“Revert back” salah kaprah. Lebih tepat: Please get back to me as soon as possible." },
    { s: "She has been promoted to senior manager.", a: true, exp: "Bentuk pasif present perfect yang tepat." },
    { s: "Who is in charge of this project?", a: true, exp: "“In charge of” berarti bertanggung jawab atas sesuatu." }
  ],

  /* Level 8: susun kalimat, h = arti dalam Bahasa Indonesia */
  builder: [
    { s: "Could you send me the report by Friday?",         h: "Bisakah kamu mengirim laporannya ke saya paling lambat Jumat?" },
    { s: "I am writing to follow up on our last meeting.",  h: "Saya menulis untuk menindaklanjuti rapat terakhir kita." },
    { s: "Please let me know if you have any questions.",   h: "Kabari saya jika ada pertanyaan." },
    { s: "Thank you for your quick response.",              h: "Terima kasih atas tanggapanmu yang cepat." },
    { s: "The meeting has been moved to next Monday.",      h: "Rapatnya sudah dipindah ke Senin depan." },
    { s: "I will get back to you as soon as possible.",     h: "Saya akan segera menghubungimu kembali." },
    { s: "Who will be responsible for the new project?",    h: "Siapa yang akan bertanggung jawab atas proyek baru ini?" },
    { s: "We are looking forward to working with you.",     h: "Kami menantikan kerja sama dengan Anda." },
    { s: "Have you finished the presentation slides yet?",  h: "Apakah kamu sudah menyelesaikan slide presentasinya?" },
    { s: "She is the most experienced person on our team.", h: "Dia orang paling berpengalaman di tim kami." },
    { s: "I would like to schedule a call with you.",       h: "Saya ingin menjadwalkan panggilan dengan Anda." },
    { s: "Can we move the deadline to next week?",          h: "Bisakah kita memindahkan tenggatnya ke minggu depan?" },
    { s: "Our team is presenting the results to the board.", h: "Tim kami sedang mempresentasikan hasilnya kepada direksi." },
    { s: "What time does the meeting start?",               h: "Jam berapa rapatnya dimulai?" },
    { s: "Let me check my schedule and confirm tomorrow.",  h: "Saya cek jadwal dulu, lalu konfirmasi besok." }
  ],

  /* Level 9: idiom dan phrasal verb */
  idiom: [
    { s: "Let's ___ the meeting until next week.", a: "put off", o: ["put on", "put up", "put out"], exp: "Put off berarti menunda." },
    { s: "Please ___ this form and return it to HR.", a: "fill out", o: ["fill up", "fill on", "fill at"], exp: "Fill out (atau fill in) berarti mengisi formulir." },
    { s: "I'll ___ with you after the meeting.", a: "follow up", o: ["follow off", "follow in", "follow over"], exp: "Follow up berarti menindaklanjuti." },
    { s: "The company had to ___ 50 employees due to the crisis.", a: "lay off", o: ["lay down", "lay out", "lay up"], exp: "Lay off berarti memberhentikan karyawan (PHK)." },
    { s: "We need to ___ a solution before the client calls.", a: "come up with", o: ["come across", "come down with", "come along"], exp: "Come up with berarti mencetuskan ide atau solusi." },
    { s: "The event was ___ because of the heavy rain.", a: "called off", o: ["called up", "called in", "called out"], exp: "Call off berarti membatalkan." },
    { s: "Could you ___ the attached file and share your thoughts?", a: "look over", o: ["look after", "look up to", "look out"], exp: "Look over berarti memeriksa atau membaca sekilas." },
    { s: "I ran ___ an old client at the conference.", a: "into", o: ["over", "out", "through"], exp: "Run into berarti bertemu tanpa sengaja." },
    { s: "We have to ___ costs this quarter.", a: "cut down on", o: ["cut out of", "cut up with", "cut in on"], exp: "Cut down on berarti mengurangi." },
    { ask: "Apa arti ungkapan ini?", s: "“Let's touch base next week.”", a: "Mari saling berkabar minggu depan", o: ["Mari bertemu di kantor pusat", "Mari mulai proyek dari nol", "Mari main baseball minggu depan"] },
    { ask: "Apa arti ungkapan ini?", s: "“We're on the same page.”", a: "Kami punya pemahaman yang sama", o: ["Kami membaca dokumen yang sama", "Kami satu divisi", "Kami belum sepakat"] },
    { ask: "Apa arti ungkapan ini?", s: "“Let's call it a day.”", a: "Cukup sampai di sini untuk hari ini", o: ["Mari telepon klien hari ini", "Mari jadwalkan ulang", "Mari lembur malam ini"] },
    { ask: "Apa arti ungkapan ini?", s: "“It's a win-win situation.”", a: "Semua pihak sama-sama diuntungkan", o: ["Kita pasti menang tender", "Situasinya sangat sulit", "Persaingannya ketat"] },
    { ask: "Apa arti ungkapan ini?", s: "“Please keep me in the loop.”", a: "Tolong kabari saya perkembangannya", o: ["Tolong jangan libatkan saya", "Tolong ulangi penjelasannya", "Tolong tunggu saya"] },
    { ask: "Apa arti ungkapan ini?", s: "“Let's get the ball rolling.”", a: "Mari mulai mengerjakannya", o: ["Mari istirahat sebentar", "Mari tunda dulu", "Mari main game"] }
  ]
};
