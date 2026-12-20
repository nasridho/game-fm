// Data statis: jenjang kompetisi, formasi, nama-nama, warna.
(function () {
  const TJ = (window.TJ = window.TJ || {});

  // ---------- Util acak ----------
  TJ.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  TJ.hash = function (str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  TJ.randInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  TJ.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  TJ.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  TJ.gauss = function (r) {
    let u = 0, v = 0;
    while (u === 0) u = r();
    while (v === 0) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  TJ.shuffle = function (r, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // ---------- Jenjang ----------
  // ovr: rentang kekuatan lawan. side: jumlah pemain di lapangan.
  // halfTurns: jumlah tendangan (giliran) per babak. promote: peringkat minimal untuk naik (liga).
  TJ.TIERS = [
    {
      id: 'tetangga', name: 'Antar Tetangga', short: 'Tetangga', venue: 'Gang depan rumah',
      format: 'league', teams: 4, legs: 2, side: 5, halfTurns: 14, ovr: [12, 24], promote: 1,
      theme: 'gang', pool: 'gang', foreign: false, icon: '🏘️', gimmick: 'gang',
      // Lapangan gang lebih kecil dari lapangan biasa (1000 x 640)
      pitch: { w: 720, h: 430, goal: 154, card: 15 },
      desc: 'Sepak bola sore di gang kampung. Lapangan sempit, gawang seadanya. Juarai liga antartetangga untuk naik ke tingkat RT.',
    },
    {
      id: 'rt', name: 'Liga Antar RT', short: 'RT', venue: 'Lapangan kampung',
      format: 'league', teams: 6, legs: 1, side: 5, halfTurns: 14, ovr: [18, 30], promote: 1,
      theme: 'tanah', pool: 'rt', foreign: false, icon: '🏡', gimmick: 'kempes',
      desc: 'Kompetisi antar-RT dengan piala dari pengurus warga. Juara liga untuk naik ke tingkat RW.',
    },
    {
      id: 'rw', name: 'Turnamen Agustusan Antar RW', short: 'RW', venue: 'Lapangan kelurahan',
      format: 'cup', teams: 8, side: 7, halfTurns: 15, ovr: [24, 36],
      theme: 'tanah', pool: 'rw', foreign: false, icon: '🎪', gimmick: 'hujan',
      desc: 'Turnamen 17 Agustus dengan sistem gugur. Capai final untuk naik kasta.',
    },
    {
      id: 'sd', name: 'Classmeeting SD', short: 'SD', venue: 'Lapangan upacara sekolah',
      format: 'cup', teams: 8, side: 5, halfTurns: 14, ovr: [30, 42],
      theme: 'futsal', pool: 'sd', foreign: false, icon: '🎒',
      desc: 'Classmeeting futsal antarkelas selepas ujian, sistem gugur. Capai final untuk naik.',
    },
    {
      id: 'smp', name: 'Piala Antar SMP', short: 'SMP', venue: 'GOR kecamatan',
      format: 'groups', teams: 8, groupSize: 4, side: 7, halfTurns: 15, ovr: [36, 48],
      theme: 'sekolah', pool: 'smp', foreign: false, icon: '📘',
      desc: 'Dua grup, dua terbaik lolos ke semifinal. Capai final untuk naik ke liga SMA.',
    },
    {
      id: 'sma', name: 'Liga Pelajar SMA', short: 'SMA', venue: 'Stadion kabupaten',
      format: 'league', teams: 8, legs: 1, side: 11, halfTurns: 18, ovr: [42, 54], promote: 1,
      theme: 'sekolah', pool: 'sma', foreign: false, icon: '🎓',
      desc: 'Format 11 lawan 11 dimulai. Juara liga pelajar mendapat tempat di Liga 3.',
    },
    {
      id: 'liga3', name: 'Liga 3', short: 'Liga 3', venue: 'Stadion daerah',
      format: 'league', teams: 8, legs: 1, side: 11, halfTurns: 18, ovr: [48, 60], promote: 2,
      theme: 'stadion', pool: 'liga3', foreign: false, icon: '🥉',
      desc: 'Sepak bola semi-profesional. Finis 2 besar untuk naik ke Liga 2.',
    },
    {
      id: 'liga2', name: 'Liga 2', short: 'Liga 2', venue: 'Stadion kota',
      format: 'league', teams: 8, legs: 1, side: 11, halfTurns: 18, ovr: [54, 66], promote: 2,
      theme: 'stadion', pool: 'liga2', foreign: false, icon: '🥈',
      desc: 'Persaingan makin keras. Finis 2 besar untuk naik ke Liga 1.',
    },
    {
      id: 'liga1', name: 'Liga 1 Indonesia', short: 'Liga 1', venue: 'Stadion utama',
      format: 'league', teams: 10, legs: 1, side: 11, halfTurns: 18, ovr: [60, 72], promote: 1,
      theme: 'stadion', pool: 'liga1', foreign: false, icon: '🥇',
      desc: 'Kasta tertinggi sepak bola nasional. Juara Liga 1 mendapat tawaran melatih di Inggris.',
    },
    {
      id: 'inggris', name: 'Liga Inggris', short: 'Inggris', venue: 'Stadion Inggris',
      format: 'league', teams: 10, legs: 1, side: 11, halfTurns: 18, ovr: [68, 82], promote: 2,
      theme: 'inggris', pool: 'inggris', foreign: true, icon: '🦁',
      desc: 'Liga paling kompetitif di dunia. Finis dua besar untuk dipanggil melatih timnas.',
    },
    {
      id: 'dunia', name: 'Piala Dunia', short: 'Piala Dunia', venue: 'Stadion Piala Dunia',
      format: 'groups', teams: 16, groupSize: 4, side: 11, halfTurns: 18, ovr: [64, 86],
      theme: 'dunia', pool: 'dunia', foreign: true, icon: '🌍', national: true,
      desc: 'Kamu melatih Timnas Indonesia. Juarai Piala Dunia untuk menuntaskan karier.',
    },
  ];

  // Gangguan khas lapangan kampung, tampil di layar VS dan panduan
  TJ.GIMMICKS = {
    gang: 'Gang ramai: motor atau mobil bisa lewat dan menghentikan laga. Bola yang melambung ke pinggir bisa nyangkut di pohon atau genteng.',
    kempes: 'Pakai bola plastik: bisa bocor dan kempes di tengah laga, apalagi kena power strike.',
    hujan: 'Musim hujan: lapangan bisa becek. Bola yang masuk genangan cepat tertahan.',
  };

  // ---------- Formasi ----------
  TJ.FORMATIONS = {
    5: { '2-2': [2, 2], '1-2-1': [1, 2, 1], '2-1-1': [2, 1, 1], '3-1': [3, 1] },
    7: { '2-3-1': [2, 3, 1], '3-2-1': [3, 2, 1], '2-2-2': [2, 2, 2], '3-3': [3, 3] },
    11: { '4-4-2': [4, 4, 2], '4-3-3': [4, 3, 3], '3-5-2': [3, 5, 2], '4-2-3-1': [4, 2, 3, 1], '5-3-2': [5, 3, 2] },
  };

  // Posisi slot dalam koordinat "bentuk": sx 0 = gawang sendiri, 1 = gawang lawan. sy 0..1 lebar lapangan.
  TJ.formationSlots = function (side, name) {
    const lines = TJ.FORMATIONS[side][name] || Object.values(TJ.FORMATIONS[side])[0];
    const slots = [{ role: 'KIP', sx: 0.03, sy: 0.5 }];
    const L = lines.length;
    lines.forEach((n, i) => {
      const sx = L === 1 ? 0.35 : 0.14 + i * (0.48 / (L - 1));
      const role = i === 0 ? 'BEK' : i === L - 1 ? 'PEN' : 'GEL';
      const gap = n > 1 ? Math.min(0.3, 0.72 / (n - 1)) : 0;
      for (let j = 0; j < n; j++) {
        slots.push({ role, sx, sy: 0.5 + (j - (n - 1) / 2) * gap });
      }
    });
    return slots;
  };

  TJ.MENTALITIES = { bertahan: 'Bertahan', seimbang: 'Seimbang', menyerang: 'Menyerang' };
  TJ.POS_LABEL = { KIP: 'Kiper', BEK: 'Bek', GEL: 'Gelandang', PEN: 'Penyerang' };
  TJ.TRAINING = {
    seimbang: 'Seimbang',
    tendangan: 'Tendangan (TND)',
    akurasi: 'Akurasi (AKR)',
    kontrol: 'Kontrol (KTR)',
    kiper: 'Kiper (KPR)',
  };

  // ---------- Nama pemain ----------
  TJ.NAMES = {
    first: ['Ucup', 'Asep', 'Bambang', 'Joko', 'Dodi', 'Rizky', 'Fajar', 'Bayu', 'Andi', 'Tono', 'Budi', 'Eko', 'Agus',
      'Iwan', 'Dimas', 'Gilang', 'Rafi', 'Kevin', 'Yoga', 'Fikri', 'Ilham', 'Teguh', 'Wahyu', 'Arif', 'Hendra', 'Riko',
      'Ujang', 'Udin', 'Otong', 'Komar', 'Galih', 'Bagas', 'Dika', 'Raka', 'Aldi', 'Zaki', 'Farhan', 'Hafiz', 'Imam',
      'Yusuf', 'Rendi', 'Sandi', 'Taufik', 'Wawan', 'Yanto', 'Satria', 'Egi', 'Witan', 'Marselino', 'Pratama', 'Ryan',
      'Firman', 'Evan', 'Hansamu', 'Febri', 'Irfan', 'Boaz', 'Ricky', 'Stefano', 'Ramadhan', 'Arkhan', 'Dendy', 'Nadeo'],
    last: ['Saputra', 'Pratama', 'Wijaya', 'Setiawan', 'Hidayat', 'Nugroho', 'Santoso', 'Kurniawan', 'Siregar', 'Nasution',
      'Simanjuntak', 'Lubis', 'Sitompul', 'Gunawan', 'Firmansyah', 'Ramadhan', 'Maulana', 'Hakim', 'Syahputra', 'Halim',
      'Wibowo', 'Purnomo', 'Susanto', 'Hermawan', 'Rahman', 'Fauzi', 'Sembiring', 'Tarigan', 'Manurung', 'Lestaluhu',
      'Wanggai', 'Rumakiek', 'Kogoya', 'Tambunan', 'Putra', 'Effendi', 'Sanjaya', 'Ardiansyah', 'Pangestu', 'Mahendra'],
    kid: ['si Gendut', 'Kribo', 'Item', 'Cungkring', 'Tole', 'Kancil', 'Bocil', 'Gundul', 'Pendek', 'Jangkung'],
    foreignFirst: ['Jack', 'Harry', 'Oliver', 'Liam', 'Mason', 'Lucas', 'Leo', 'Hugo', 'Mateo', 'Diego', 'Kai', 'Yuto',
      'Min-jae', 'Achraf', 'Youssef', 'Luka', 'Bruno', 'Rafael', 'Thiago', 'Enzo', 'Julian', 'Marco', 'Federico', 'Joao',
      'Kenji', 'Hakim', 'Pedro', 'Antoine', 'Kylian', 'Florian', 'Jamal', 'Bukayo', 'Declan', 'Cole', 'Mo', 'Darwin'],
    foreignLast: ['Smith', 'Walker', 'Hughes', 'Taylor', 'Brown', 'Wilson', 'Silva', 'Santos', 'Muller', 'Dubois', 'Garcia',
      'Rossi', 'Kim', 'Tanaka', 'Haddad', 'Lopez', 'Jansen', 'Fernandes', 'Costa', 'Alvarez', 'Martinez', 'Bernard',
      'Moreau', 'Weber', 'Schmidt', 'de Jong', 'van Dijk', 'Park', 'Suzuki', 'Okafor', 'Mensah', 'Ndiaye', 'Novak', 'Petrov'],
  };

  // ---------- Nama tim per jenjang ----------
  TJ.TEAM_POOLS = {
    gang: ['Gang Mawar FC', 'Gang Kenari United', 'Gang Delima Putra', 'Gang Masjid FC', 'Gang Buntu Raya',
      'Gang Haji Naim', 'Gang Kelinci Muda', 'Gang Sawo Rangers'],
    rt: ['RT 01 Melati', 'RT 02 Kenanga', 'RT 03 Flamboyan', 'RT 04 Anggrek', 'RT 05 Cempaka', 'RT 06 Teratai',
      'RT 07 Kamboja', 'RT 08 Bougenville'],
    rw: ['RW 01 Kampung Baru', 'RW 02 Pasar Lama', 'RW 03 Kali Bersih', 'RW 04 Bambu Kuning', 'RW 05 Rawa Indah',
      'RW 06 Kebon Jeruk', 'RW 07 Tanah Tinggi', 'RW 08 Sumur Batu', 'RW 09 Pintu Air'],
    sd: ['Kelas 6A', 'Kelas 6B', 'Kelas 6C', 'Kelas 5A', 'Kelas 5B', 'Kelas 5C', 'Kelas 4A', 'Kelas 4B', 'Kelas 6D'],
    smp: ['SMPN 1 Kota', 'SMPN 3 Kota', 'SMPN 7 Harapan', 'MTsN 2 Al-Hikmah', 'SMP Tunas Bangsa', 'SMP Pelita Ilmu',
      'SMPN 12 Merdeka', 'SMP Taruna Jaya', 'SMPN 5 Pancasila'],
    sma: ['SMAN 1 Kota', 'SMAN 8 Bina Prestasi', 'SMK Teknik Mandiri', 'MAN 4 Insan Cendekia', 'SMA Kartika Chandra',
      'SMAN 70 Bulungan', 'SMK Pelayaran Nusantara', 'SMA Taruna Bakti', 'SMAN 3 Teladan'],
    liga3: ['Persimuda', 'PS Bina Desa', 'Perskab Hulu', 'Laskar Pantai FC', 'Putra Rawa', 'Persiker', 'Garuda Muda FC',
      'PS Kali Jernih', 'Perseta Raya'],
    liga2: ['Elang Selatan', 'Persikab Rimba', 'Bintang Timur FC', 'Banteng Tegal', 'Kuda Laut FC', 'Persisa',
      'Rajawali Utara', 'Laskar Pelangi FC', 'Ksatria Gunung'],
    liga1: ['Macan Kemayoran', 'Maung Bandung', 'Bajul Ijo', 'Laskar Sambernyawa', 'Singo Edan', 'Juku Eja',
      'Laskar Mataram', 'Pesut Etam', 'Mutiara Hitam', 'Laskar Joko Tingkir', 'Kesatria Borneo'],
    inggris: ['Setan Merah', 'Si Biru Langit', 'Si Merah Merseyside', 'Meriam London', 'Si Biru London', 'Ayam Jago',
      'Murai Tyneside', 'Singa Villa', 'Palu Godam', 'Burung Camar', 'Serigala Molineux'],
  };

  // ---------- Logo klub ----------
  // game/img/logos.webp berisi 20 logo dalam grid 4 kolom x 5 baris (urutan baris demi baris).
  // [nama, warna utama, warna kedua]: warna kostum klub lawan mengikuti logonya.
  TJ.LOGOS = [
    ['Singa Bersayap', '#1d2f6f', '#c9a227'], ['Elang Biru', '#1e4fa3', '#ffffff'], ['Macan Kumbang', '#1b7a3d', '#111111'], ['Benteng', '#7b1c2c', '#e0a63a'],
    ['Phoenix', '#1b2a5c', '#f39c12'], ['Banteng', '#111111', '#ffffff'], ['Kapal Layar', '#a31c2b', '#1f4fa0'], ['Serigala', '#f07c1e', '#4a4f57'],
    ['Kuda Putih', '#d32f2f', '#ffffff'], ['Burung Hantu', '#4b2c8f', '#e8c766'], ['Rajawali', '#111111', '#26c6da'], ['Jangkar', '#7b1f3a', '#2bb3b1'],
    ['Harimau', '#f57c00', '#1b2a5c'], ['Naga Hijau', '#2e7d32', '#d4af37'], ['Grifon', '#b71c1c', '#c0c6cc'], ['Lumba-lumba', '#4aa3df', '#ffffff'],
    ['Beruang', '#1f5132', '#c9a227'], ['Mahkota', '#ffffff', '#d32f2f'], ['Domba Jantan', '#5b2a86', '#f2c230'], ['Naga Merah', '#ffc107', '#c62828'],
  ];
  // Logo yang cocok dengan nama klub; klub lain mendapat logo dari hash namanya.
  TJ.TEAM_LOGO = {
    'Macan Kemayoran': 2, 'Maung Bandung': 12, 'Bajul Ijo': 13, 'Singo Edan': 0, 'Pesut Etam': 15, 'Mutiara Hitam': 10,
    'Kesatria Borneo': 14, 'Juku Eja': 6, 'Laskar Mataram': 3, 'Laskar Sambernyawa': 17, 'Laskar Joko Tingkir': 18,
    'Elang Selatan': 1, 'Rajawali Utara': 10, 'Banteng Tegal': 5, 'Kuda Laut FC': 6, 'Bintang Timur FC': 9, 'Ksatria Gunung': 3,
    'Laskar Pantai FC': 11, 'Garuda Muda FC': 1, 'Persikab Rimba': 16,
    'Setan Merah': 19, 'Si Biru Langit': 15, 'Si Merah Merseyside': 8, 'Meriam London': 3, 'Si Biru London': 1, 'Ayam Jago': 4,
    'Murai Tyneside': 5, 'Singa Villa': 0, 'Palu Godam': 16, 'Burung Camar': 10, 'Serigala Molineux': 7,
    'Gang Kelinci Muda': 18, 'Gang Kenari United': 9,
  };

  // Negara Piala Dunia: [nama, kode, kekuatan relatif 0..1, warna1, warna2]
  TJ.COUNTRIES = [
    ['Brasil', 'BRA', 0.95, '#f7d117', '#1a9b3c'], ['Argentina', 'ARG', 1.0, '#75aadb', '#ffffff'],
    ['Prancis', 'FRA', 0.97, '#1f3a8a', '#ffffff'], ['Jerman', 'GER', 0.85, '#ffffff', '#111111'],
    ['Spanyol', 'ESP', 0.93, '#c60b1e', '#ffc400'], ['Inggris', 'ENG', 0.9, '#ffffff', '#1d2f6f'],
    ['Portugal', 'POR', 0.88, '#8b0f1a', '#0a6b38'], ['Belanda', 'NED', 0.84, '#ff7a00', '#ffffff'],
    ['Italia', 'ITA', 0.8, '#1f5fbf', '#ffffff'], ['Kroasia', 'CRO', 0.76, '#ffffff', '#d40000'],
    ['Maroko', 'MAR', 0.74, '#c1272d', '#006233'], ['Jepang', 'JPN', 0.7, '#0b2f8a', '#ffffff'],
    ['Uruguay', 'URU', 0.7, '#7bb7e6', '#111111'], ['Korea Selatan', 'KOR', 0.6, '#d0103a', '#111111'],
    ['Meksiko', 'MEX', 0.62, '#0a7a3d', '#ffffff'], ['Amerika Serikat', 'USA', 0.62, '#ffffff', '#1c2e6b'],
    ['Senegal', 'SEN', 0.64, '#ffffff', '#0b8a43'], ['Australia', 'AUS', 0.5, '#ffcd00', '#00843d'],
    ['Arab Saudi', 'KSA', 0.42, '#ffffff', '#006c35'],
  ];

  TJ.TEAM_COLORS = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa', '#fb8c00', '#00acc1', '#d81b60',
    '#3949ab', '#6d4c41', '#212121', '#f5f5f5', '#c0ca33', '#5e35b1', '#00897b', '#ff7043'];

  // ---------- Format uang ----------
  TJ.value = function (ovr) {
    return Math.round((50000 * Math.pow(1.12, ovr)) / 1000) * 1000;
  };
  TJ.money = function (n) {
    const neg = n < 0;
    n = Math.abs(n);
    let s;
    if (n >= 1e9) s = (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace('.', ',') + ' M';
    else if (n >= 1e6) s = (n / 1e6).toFixed(n >= 1e8 ? 0 : 1).replace('.', ',') + ' jt';
    else if (n >= 1e3) s = Math.round(n / 1e3) + ' rb';
    else s = String(Math.round(n));
    return (neg ? '-' : '') + 'Rp ' + s.replace(',0 ', ' ');
  };
})();
