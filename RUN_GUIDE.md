# Panduan Menjalankan Receipt of Invoice

## Prasyarat

- Node.js LTS terpasang dan masuk ke PATH.
- PostgreSQL tersedia sesuai konfigurasi `.env`.
- File `.env` sudah ada. Jangan membagikan file ini karena berisi rahasia.

## Menjalankan aplikasi sehari-hari di Windows

Klik dua kali **Jalankan-ROI.cmd** di folder proyek. Peluncur menggunakan konfigurasi
yang sudah ada, menyalakan PostgreSQL lokal jika perlu, lalu membuka browser setelah
halaman ROI dan koneksi database siap. Alamat pada laptop ini adalah http://localhost:5173/.

Biarkan jendela pertama terbuka. Tekan Ctrl+C di jendela itu untuk menghentikan aplikasi.
PostgreSQL tetap berjalan. Jika ROI sudah aktif, klik ulang hanya membuka browser.
Jika muncul pesan port terpakai, periksa jendela aplikasi yang sudah aktif.

Peluncur memakai tampilan dari folder `dist`. Jika tampilan belum pernah dibangun,
peluncur menjalankan `npm.cmd run build`. Setelah mengubah kode tampilan, jalankan
perintah tersebut lagi sebelum membuka aplikasi. Untuk instalasi baru ikuti README.md
dan POSTGRESQL.md terlebih dahulu.

## Mode pengembangan dengan PowerShell

Jalankan dari PowerShell:

    cd "C:\Users\yobel\Documents\Codex\2026-10-30\peran-kamu-adalah-senior-full-stack-2\outputs\roi-bcu"
    .\run-project.ps1

Jika dependensi ingin dipasang ulang:

    .\run-project.ps1 -Install

Skrip memakai npm.cmd agar tidak terkena masalah PowerShell running scripts is disabled pada npm.ps1.

## Cara manual tanpa skrip

    cd "C:\Users\yobel\Documents\Codex\2026-10-30\peran-kamu-adalah-senior-full-stack-2\outputs\roi-bcu"
    npm.cmd install
    npm.cmd run dev

Perintah dev menjalankan backend dan Vite. Backend memakai port 3000, sedangkan tampilan web memakai port 5173. Backend akan mencoba menyalakan PostgreSQL lokal sesuai `.env` bila tersedia.

## Membuka dan memeriksa aplikasi

Buka http://127.0.0.1:5173/ di browser.

Untuk memeriksa API, buka http://127.0.0.1:5173/api/health. Hasil yang benar adalah {"ok":true}.

## Menghentikan aplikasi

Kembali ke PowerShell yang menjalankan aplikasi, lalu tekan Ctrl+C.

Jangan menjalankan seed, demo data, atau migrasi pada database produksi tanpa memastikan target databasenya terlebih dahulu.

## Masalah umum

Jika npm.ps1 diblokir PowerShell, gunakan npm.cmd seperti pada panduan ini.

Jika API mengembalikan 500, periksa PostgreSQL dan nilai DATABASE_PROVIDER serta DATABASE_URL di `.env`. Jangan menampilkan password atau seluruh isi `.env` saat meminta bantuan.
