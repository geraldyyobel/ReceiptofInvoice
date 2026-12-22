# Receipt of Invoice di Windows Server

Paket ini untuk instalasi baru aplikasi di server yang memakai salinan PostgreSQL BCU yang sudah terisi dan cocok dengan versi kode. Gunakan satu instance. Jangan menjalankan peluncur laptop bersamaan. Instalasi memerlukan Administrator dan akses internet ke npm serta unduhan Chromium.

## Persiapan oleh TI

1. Pasang Node.js 24 x64 untuk semua pengguna dan PostgreSQL 17 sebagai Windows Service dengan startup otomatis. Pastikan Windows PowerShell memiliki modul ScheduledTasks. Ekstrak paket ke C:\Apps\roi-bcu pada disk lokal. Jalankan perintah dari folder tersebut.
2. Batasi akses folder ke Administrator, SYSTEM dan akun layanan. Beri LOCAL SERVICE (S-1-5-19) izin baca dan eksekusi untuk aplikasi, Node.js, Chromium dan .env, serta izin Modify hanya untuk folder data. Jangan memberi akun pengguna biasa akses tulis ke kode yang dijalankan otomatis. Contoh penambahan izin setelah mengatur pembatasan folder, dari CMD Administrator:

        mkdir data
        icacls . /grant "*S-1-5-19:(OI)(CI)RX"
        icacls data /grant "*S-1-5-19:(OI)(CI)M"

   Perintah ini hanya menambahkan izin. Periksa juga izin bawaan dari folder induk.
3. Siapkan database uji terpisah dengan pemilik aplikasi non-superuser. Gunakan pg_dump format custom dari sumber dan pg_restore ke database kosong. Contoh berikut memakai nama dan port contoh. Ganti sesuai instalasi. Masukkan kata sandi saat diminta.

        pg_dump -h 127.0.0.1 -p 5543 -U roi_bcu -d roi_bcu -Fc -f D:\Transfer\roi.dump
        pg_restore -h 127.0.0.1 -p 5432 -U roi_bcu -d roi_uji --no-owner --no-privileges --exit-on-error D:\Transfer\roi.dump

   Perintah pertama di laptop, kedua di server. Siapkan direktori dan transfer dump secara aman. Salin juga data\uploads dan arsip backup jika ada ke lokasi relatif yang sama. Jangan salin folder cluster PostgreSQL aktif. Untuk perpindahan final hentikan input di sumber sebelum dump terakhir dan pakai database tujuan kosong tersendiri. Jangan timpa database lama.
4. Buat .env di folder utama. Gunakan nilai berikut sebagai pola, ganti nama host dan nilai contoh. Jangan simpan rahasia di Git. Gunakan ENCRYPTION_KEY yang sama dengan sumber agar data terenkripsi dan cadangan lama terbaca. Gunakan SESSION_SECRET acak baru untuk server. Sandi di URL harus di-encode jika mengandung karakter khusus.

        NODE_ENV=production
        PORT=5173
        APP_ORIGIN=https://roi.example.org
        TRUST_PROXY=1
        DATABASE_PROVIDER=postgresql
        DATABASE_URL=postgresql://roi_bcu:SANDI@127.0.0.1:5432/roi_uji?schema=public
        LOCAL_POSTGRES_DIR=
        DATA_DIR=./data
        ENCRYPTION_KEY=GANTI_DENGAN_KUNCI_ASLI_64_HEX
        SESSION_SECRET=GANTI_DENGAN_RAHASIA_ACAK_MINIMAL_48_KARAKTER

   Jangan definisikan variabel yang sama di lingkungan Windows dengan nilai berbeda. Periksa konfigurasi email dan lisensi editor sesuai instalasi sumber.
5. Siapkan DNS, sertifikat HTTPS dan satu reverse proxy lokal seperti IIS dengan ARR dan URL Rewrite. Teruskan semua path ke http://127.0.0.1:5173 dengan Host asli. Timpa X-Forwarded-Proto dengan https dan X-Forwarded-For dengan IP klien. Batasi akses awal ke jaringan uji. Port 5173 dan PostgreSQL tidak perlu dibuka ke jaringan luar.

## Pemasangan dan pemeriksaan

Klik kanan INSTALL-SERVER.cmd di folder windows-server lalu pilih Run as administrator. Gunakan hanya di salinan server baru. npm ci mengganti node_modules. Skrip membuat Prisma Client, membangun tampilan, mengunduh Chromium, lalu mendaftarkan task BCU-ROI saat boot. Instalasi tidak menjalankan migrasi atau seed. Jika task sudah terdaftar, instalasi berhenti.

Jalankan START-SERVER.cmd lalu STATUS-SERVER.cmd sebagai Administrator. Startup normal menjalankan pemeriksaan pembukuan, pembersihan konfigurasi email lama dan scheduler backup. Kerjakan uji awal di salinan terpisah. Jika gagal, lihat Task Scheduler, riwayat BCU-ROI, izin folder dan layanan PostgreSQL. Status lokal memeriksa API dan koneksi database. Periksa juga /api/health melalui HTTPS, login, jumlah data kedua mode per tahun, dokumen PDF, gambar ketentuan dan backup. Uji logout Windows serta reboot sebelum pemakaian rutin.

## Operasional

- START-SERVER.cmd menyalakan task tanpa harus membiarkan CMD terbuka.
- STATUS-SERVER.cmd memeriksa task dan API lokal.
- STOP-SERVER.cmd menghentikan task secara paksa. Tunggu semua input, ekspor, backup dan restore selesai terlebih dahulu. Task tetap aktif pada boot berikutnya.
- RESTART-SERVER.cmd menghentikan lalu menjalankan ulang task. Gunakan saat tidak ada aktivitas.
- BACKUP-SERVER.cmd membuat arsip aplikasi terenkripsi saat task berhenti. Untuk backup saat aktif gunakan menu Logs & Backup. Simpan salinan di lokasi terpisah beserta kunci yang diamankan terpisah.

Untuk kembali ke laptop, hentikan dan nonaktifkan BCU-ROI di Task Scheduler sebelum mengalihkan akses. Jika sudah ada input baru di server, rekonsiliasi dan pindahkan data terbaru terlebih dahulu agar tidak ada transaksi yang hilang.
