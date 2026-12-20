# Deploy Tangga Juara ke VPS (pm2 + nginx)

Ringkasnya: taruh folder proyek di VPS, jalankan sekali dengan pm2, pasang nginx. Untuk update berikutnya, ganti file proyek lalu jalankan **`pm2 restart tangga-juara`**.

```
internet ─► nginx :80/:443 (HTTPS, gzip, cache) ─► pm2 "tangga-juara" 127.0.0.1:3000 ─► dist/
```

- **pm2** menjalankan [`scripts/serve.mjs`](../scripts/serve.mjs) (lewat [`ecosystem.config.js`](../ecosystem.config.js)). Setiap kali start atau restart, skrip ini:
  1. langsung menyajikan build yang ada, jadi situs tetap online,
  2. menjalankan `npm ci` kalau `package-lock.json` berubah,
  3. mem-build ulang kalau kode berubah sejak build terakhir, lalu menukar ke versi baru setelah build selesai. Kalau tidak ada perubahan, build dilewati dan restart hanya butuh beberapa detik.

  Kalau build gagal, versi lama tetap online dan errornya tercatat di `pm2 logs tangga-juara`.
- **nginx** ([`deploy/nginx/tangga-juara.conf`](nginx/tangga-juara.conf)) menerima trafik publik, memasang HTTPS, mengompres file, dan mengatur cache. nginx hanya meneruskan ke pm2 dan tidak membaca file proyek, jadi folder di `/root` tidak masalah.

Panduan ini untuk Ubuntu 22.04/24.04 atau Debian 12, dijalankan sebagai **root**, dengan folder proyek di **`/root/tangga-juara`**. Folder lain juga bisa, karena semua jalur relatif terhadap `ecosystem.config.js`. Ganti `tanggajuara.example.com` dengan domainmu.

## 0. Siapkan domain

Buat DNS record **A** (dan **AAAA** kalau VPS punya IPv6) dari domain atau subdomain ke IP VPS. Tunggu sampai `ping tanggajuara.example.com` menunjukkan IP VPS.

## 1. Pasang Node.js, pm2, nginx, certbot

```bash
apt update && apt install -y curl git nginx certbot python3-certbot-nginx

# Node.js 24 LTS (proyek butuh Node 20 atau lebih baru)
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt install -y nodejs
node -v

npm install -g pm2
```

Firewall: buka hanya SSH dan web. Port 3000 **tidak** perlu dibuka.

```bash
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw enable
```

VPS dengan RAM 1 GB atau kurang sebaiknya diberi swap supaya build tidak kehabisan memori:

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 2. Taruh folder proyek di `/root/tangga-juara`

**Lewat Git** (kalau proyek sudah di-push ke GitHub/GitLab):

```bash
git clone <URL-repo-kamu> /root/tangga-juara
```

**Atau salin dari komputermu.** Jalankan di komputermu, dari folder proyek. Jangan ikutkan `node_modules`, `dist`, dan `.expo`:

```bash
ssh root@IP-VPS "mkdir -p /root/tangga-juara"
scp -r App.js app.json index.js package.json package-lock.json ecosystem.config.js assets game scripts src deploy root@IP-VPS:/root/tangga-juara/
```

## 3. Jalankan dengan pm2 (sekali saja)

```bash
cd /root/tangga-juara
pm2 start ecosystem.config.js
pm2 logs tangga-juara        # tunggu "Build selesai … versi baru sudah online", lalu Ctrl+C
```

Start pertama memasang dependensi dan mem-build, jadi butuh 1 sampai 3 menit. Setelah itu:

```bash
curl -sI http://127.0.0.1:3000/ | head -1   # HTTP/1.1 200 OK
```

Supaya pm2 menyala lagi otomatis setelah VPS reboot:

```bash
pm2 startup     # sebagai root, langsung membuat layanan systemd pm2-root
pm2 save
```

## 4. Pasang konfigurasi nginx (sites-enabled)

```bash
cp /root/tangga-juara/deploy/nginx/tangga-juara.conf /etc/nginx/sites-available/tangga-juara
nano /etc/nginx/sites-available/tangga-juara                  # ganti tanggajuara.example.com dengan domainmu
ln -s /etc/nginx/sites-available/tangga-juara /etc/nginx/sites-enabled/tangga-juara
rm -f /etc/nginx/sites-enabled/default                        # opsional: matikan halaman "Welcome to nginx"
nginx -t && systemctl reload nginx
```

Buka `http://tanggajuara.example.com`. Game harus sudah tampil.

## 5. Pasang HTTPS (gratis, Let's Encrypt)

```bash
certbot --nginx -d tanggajuara.example.com --redirect
```

Certbot menambahkan blok HTTPS ke `sites-available/tangga-juara` dan membuat http otomatis dialihkan ke https. Perpanjangan sertifikat berjalan otomatis. Untuk mengujinya: `certbot renew --dry-run`.

## Update

1. Ganti file di `/root/tangga-juara` dengan versi terbaru: `git pull` di folder itu, atau `scp` ulang seperti langkah 2.
2. Jalankan:

```bash
pm2 restart tangga-juara
pm2 logs tangga-juara --lines 20     # opsional: lihat proses build
```

Selama build (sekitar 10 sampai 60 detik, tergantung VPS), pengunjung tetap mendapat versi lama. Begitu selesai, versi baru langsung tersaji. `index.html` memakai `no-cache`, jadi pemain mendapat versi baru saat memuat ulang halaman. Simpanan karier mereka (localStorage) tidak terpengaruh selama domainnya sama.

Nginx **tidak** perlu di-reload saat update. Reload nginx hanya kalau file `tangga-juara.conf` diubah.

## Periksa

```bash
pm2 status                                                     # tangga-juara harus "online"
curl -sI https://tanggajuara.example.com/ | grep -i -E "HTTP/|cache-control"
JS=$(ls /root/tangga-juara/dist/_expo/static/js/web/)
curl -sI -H 'Accept-Encoding: gzip' https://tanggajuara.example.com/_expo/static/js/web/$JS | grep -i -E "content-encoding|cache-control"
# harus ada: content-encoding: gzip, cache-control: public, max-age=31536000, immutable
```

## Masalah umum

| Gejala | Penyebab dan solusi |
|---|---|
| `502 Bad Gateway` | pm2 tidak jalan. Cek `pm2 status` dan `pm2 logs tangga-juara`, lalu `pm2 restart tangga-juara`. |
| Halaman "sedang disiapkan…" | Build pertama belum selesai. Tunggu, halaman memuat ulang sendiri. |
| Setelah update masih versi lama | Lihat `pm2 logs tangga-juara`. Kalau ada "BUILD GAGAL", baca error di atasnya. Kalau "build dilewati", file baru belum benar-benar terganti di folder. Muat ulang paksa browser (Ctrl+Shift+R). |
| Build berhenti "Killed" | RAM habis. Tambah swap (langkah 1). |
| Ingin paksa build ulang | `rm /root/tangga-juara/.tj-build.json && pm2 restart tangga-juara` |
| `nginx -t` gagal | Biasanya salah ketik atau ada dua file dengan `server_name` sama di `sites-enabled`. Cek `ls -l /etc/nginx/sites-enabled/`. |
| Certbot gagal verifikasi | DNS belum mengarah ke VPS, atau port 80 tertutup. Cek `dig +short tanggajuara.example.com` dan `ufw status`. |
| Port 3000 sudah dipakai | Ganti `PORT` di `ecosystem.config.js` **dan** baris `server 127.0.0.1:3000;` di file nginx. Lalu `pm2 delete tangga-juara && pm2 start ecosystem.config.js && pm2 save` dan `systemctl reload nginx`. |

Log: `pm2 logs tangga-juara` (aplikasi dan build), `tail -f /var/log/nginx/tangga-juara.error.log` (nginx).
