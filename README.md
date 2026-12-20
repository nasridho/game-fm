# Tangga Juara: Dari Gang Sampai Piala Dunia

Game manajer sepak bola berjenjang dengan sistem tanding giliran ala bola tepuk (tarik, bidik, lepas).

## Cara menjalankan

Buka `index.html` di browser. Tidak perlu build atau server. Progres karier tersimpan otomatis di `localStorage` browser.

Ada 3 slot karier. Menu utama menampilkan ketiganya: lanjutkan, hapus (ikon tempat sampah), atau mulai karier baru di slot kosong. Tombol "Karier baru" memakai slot kosong pertama; kalau semua terisi, kamu diminta memilih karier yang akan ditimpa. Slot 1 memakai kunci simpanan lama (`tanggaJuara.save.v1`), slot 2 dan 3 memakai `tanggaJuara.save.v1.2` dan `.3`, jadi simpanan dari versi sebelumnya tetap muncul di slot 1.

## Jenjang karier

Antar Tetangga → Liga Antar RT → Turnamen Agustusan Antar RW → Classmeeting SD → Piala Antar SMP → Liga Pelajar SMA → Liga 3 → Liga 2 → Liga 1 → Liga Inggris → Piala Dunia

| Jenjang | Format | Pemain | Syarat naik |
|---|---|---|---|
| Tetangga | Liga 4 tim, kandang-tandang | 5 v 5 | Juara |
| RT | Liga 6 tim | 5 v 5 | Juara |
| RW | Gugur 8 tim | 7 v 7 | Capai final |
| SD (classmeeting) | Gugur 8 kelas | 5 v 5 | Capai final |
| SMP | 2 grup + semifinal | 7 v 7 | Capai final |
| SMA, Liga 3, Liga 2 | Liga 8 tim | 11 v 11 | Juara / 2 besar |
| Liga 1, Liga Inggris | Liga 10 tim | 11 v 11 | Juara / 2 besar |
| Piala Dunia | 4 grup + gugur, sebagai pelatih Timnas | 11 v 11 | Juara |

Lapangan Antar Tetangga lebih kecil dari lapangan biasa (720 × 430 dibanding 1000 × 640). Ukurannya diatur lewat properti `pitch` di `js/data.js`.

## Tembakan 3D

Begitu pemainmu memegang bola di depan gawang lawan, kamera pindah ke tampilan 3D dari belakang penendang.

- Swipe dari bola ke titik sasaran di gawang. Titik lepas jari adalah sasaran tembakan (lingkaran bidik muncul selama swipe, kecuali Bantuan bidik dimatikan).
- Swipe cepat = tembakan keras (kiper punya waktu reaksi lebih sedikit, tetapi akurasi turun). Swipe pelan ke atas = cungkilan.
- Swipe melengkung = bola melengkung ke arah yang sama. Bisa membelokkan bola melewati pemain bertahan, dan kiper lebih mudah salah tebak.
- Kiper bereaksi berdasarkan KPR dan bisa menangkap, menepis ke pojok, atau menepis ke depan. Pemain di jalur bola bisa memblok. Bola bisa membentur tiang atau mistar. Power strike menembus pemain bertahan.
- "Umpan saja" kembali ke lapangan 2D untuk mengumpan. Tombol "Tembak ke gawang" membuka tampilan 3D lagi.
- Latar menyesuaikan jenjang: gang sore dengan rumah, tiang listrik, dan gawang bambu; lapangan kampung (umbul-umbul Agustusan di RW); gedung sekolah; stadion siang atau malam dengan tribun penonton.
- Bisa dimatikan di Pengaturan › Tembakan 3D di depan gawang. Tembakan AI tetap memakai tampilan 2D.

## Gangguan lapangan kampung

Tiga jenjang pertama punya gangguan khas (properti `gimmick` di `js/data.js`). Bisa dimatikan di Pengaturan › Gangguan lapangan kampung.

| Jenjang | Gangguan |
|---|---|
| Tetangga | Motor atau mobil lewat gang (maks. 2 kali per laga): laga berhenti, pemain minggir, lalu kembali ke posisi. Bola lambung yang keluar sisi gang atau melayang tinggi di dekat pinggir bisa nyangkut di pohon atau genteng, lalu diambil pakai galah dan dilanjutkan lemparan ke dalam. |
| RT | Bola plastik bisa bocor dan kempes di tengah laga, atau pecah kena power strike (maks. 2 kali per laga). Bola baru dilempar dari pinggir, dan tim yang menendang tetap menguasai bola. |
| RW | Sekitar 65% laga diguyur hujan, sejak awal atau di tengah laga. Genangan makin lebar seiring waktu dan menahan laju bola, termasuk di prediksi lintasan dan perhitungan AI. |

## Tampilan

- Gaya game manajer: panel navy gelap, judul huruf kondensed kapital (Barlow Condensed untuk judul dan angka, Barlow untuk teks), satu warna aksen hijau.
- Menu utama seperti layar judul game: latar stadion, daftar menu (Lanjutkan karier memuat simpanan terakhir), panel slot simpanan, dan daftar jenjang.
- Hub memakai sidebar (lambang klub, menu, pelatih) dan header (judul halaman, laga berikutnya, kas, kekuatan, tombol **Lanjut** ke laga berikutnya). Garis tipis di atas header memakai warna klub. Di layar sempit sidebar berubah jadi tab bawah.
- Beranda berbentuk dashboard: pratinjau laga (lambang, kekuatan, form 5 laga M/S/K), klasemen, target musim, jadwal, dan kotak masuk.
- Angka atribut berwarna relatif terhadap rentang jenjang saat ini: merah (lemah), kuning, hijau, hijau terang (istimewa). Fungsinya `attrCls` di `js/ui.js`.
- Layar pra-laga memakai warna kedua tim. Saat bertanding, scoreboard bergaya siaran TV dengan blok warna tim.
- Mode gelap (bawaan) dan terang. Ganti lewat tombol bulan/matahari (sidebar hub dan saat bertanding), atau lewat Pengaturan › Tampilan: Ikuti sistem, Terang, atau Gelap. Pilihan tersimpan di browser. Layar judul, pra-laga, sidebar, scoreboard, dan lapangan taktik selalu gelap.
- Pemain tampil sebagai jersey bernomor dengan warna tim, baik di papan formasi maupun saat bertanding. Saat bertanding, cincin berwarna di bawah jersey menunjukkan posisi (bisa disembunyikan di Pengaturan).

## Memilih skuad

- Seret kartu pemain ke kartu lain (mouse), atau ketuk dua kartu (layar sentuh), untuk menukar posisi atau memasukkan cadangan.
- Saat satu kartu dipilih, setiap kartu lain menampilkan perubahan kekuatan tim jika ditukar (hijau naik, merah turun).
- Tanda ↑ masuk, ↓ keluar, dan ⇄ pindah posisi membandingkan susunan dengan laga terakhir. Tombol "Batalkan perubahan" mengembalikannya.
- Warna posisi: kuning = Kiper (KIP), biru = Bek (BEK), hijau = Gelandang (GEL), merah = Penyerang (PEN). Warna yang sama dipakai di kartu, tabel, filter, dan cincin pemain di lapangan.
- Tabel pemain bisa diurutkan dengan mengklik judul kolom. Arahkan kursor ke judul kolom (OVR, POT, TND, AKR, KTR, KPR, dan lainnya) untuk melihat keterangannya.
- Klik baris pemain untuk membuka detailnya. Tombol "Jual pemain" ada di sana.

## Struktur kode

- `js/data.js`: jenjang, formasi, nama pemain/tim, utilitas acak, format uang
- `js/career.js`: pemain, skuad, kompetisi (liga/gugur/grup), latihan, bursa, akhir musim, simpan/muat
- `js/engine.js`: mesin pertandingan (fisika bola, giliran, penguasaan, Power Strike, kiper, penalti, tembakan 3D, gangguan lapangan)
- `js/ai.js`: AI yang mensimulasikan ratusan kemungkinan tendangan lalu memilih yang terbaik
- `js/shot3d.js`: tampilan tembakan 3D (proyeksi perspektif di canvas, latar per jenjang, input swipe)
- `js/render.js`: renderer canvas (warna lapangan per jenjang, lingkungan gang, jersey pemain, bidikan)
- `js/audio.js`: efek suara sintetis WebAudio
- `js/icons.js`: ikon SVG, lambang tim (monogram bulat), dan jersey untuk antarmuka
- `js/ui.js`: semua layar dan alur permainan (menu, hub, skuad interaktif, VS, pertandingan, tema terang/gelap)
- `css/style.css`: token warna untuk mode terang (`:root`) dan gelap (`:root[data-theme="dark"]`), plus semua komponen
