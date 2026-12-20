// Konfigurasi pm2 untuk Tangga Juara di VPS.
//
//   pm2 start ecosystem.config.js     pertama kali (build otomatis lalu online)
//   pm2 restart tangga-juara          setelah kode baru ditaruh di folder ini: build ulang otomatis
//                                     kalau ada perubahan, versi lama tetap online selama build
//   pm2 logs tangga-juara             lihat proses build / error
//
// Server hanya mendengarkan di 127.0.0.1, jadi dari internet hanya bisa diakses lewat nginx.
// Folder proyek boleh di mana saja (misalnya /root/tangga-juara); semua jalur relatif ke file ini.
module.exports = {
  apps: [
    {
      name: 'tangga-juara',
      script: 'scripts/serve.mjs',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        HOST: '127.0.0.1',
      },
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      kill_timeout: 5000,
      time: true,
    },
  ],
};
