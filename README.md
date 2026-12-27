<p align="center">
  <img src=".github/assets/banner.png" alt="Reroute" width="100%">
</p>

Platform sewa Pocket WiFi, eSIM, dan SIM Card untuk perjalanan ke luar negeri. Ini proyek demo, bukan layanan sungguhan.

## Teknologi

| Bagian | Yang dipakai |
| --- | --- |
| Bahasa | TypeScript 7 |
| Platform dan CMS | Next.js 16, React 19, Tailwind CSS |
| API | Effect 4, PostgreSQL |
| State | Effect Atom |
| Pesan otomatis | n8n, Mailpit (email lokal) |
| Pemantauan | [Devour](https://github.com/fahmiirsyadk/devour) |
| Pengujian | Vitest, oxlint, dependency-cruiser |
| Verifikasi rancangan | TLA+ |
| Menjalankan | Docker Compose, npm workspaces |

## Fitur

- **Platform pelanggan** dalam bahasa Indonesia dan Inggris: cari tujuan, pilih Pocket WiFi, eSIM, atau SIM Card, pesan, bayar, lacak, kembalikan, dan unduh invoice.
- **Akun tanpa kata sandi**: masuk dengan kode 6 angka lewat email.
- **Harga dan stok dihitung server**: stok per tanggal, kupon, deposit, dan denda keterlambatan.
- **Pembayaran** lewat SumoPod, atau simulasi kalau kuncinya kosong.
- **CMS untuk staf** dengan empat peran: operasional, keuangan, konten, dan admin. Tujuan, paket, harga, kupon, banner, dan acara diubah dari sini tanpa menyentuh kode.
- **Pesan otomatis**: email dan WhatsApp untuk setiap kejadian pesanan, laporan harian, dan rekap keuangan.
- **Laporan masalah** dari pelanggan, dijawab staf lewat email dan WhatsApp.

## Struktur

```
apps/
  web/   platform pelanggan
  cms/   aplikasi staf
  api/   API, pekerja terjadwal, dan migrasi database
packages/
  domain/ catalog/ api-contract/ ui/ art/
spec/    model TLA+ untuk pesanan, sewa, eSIM, dan pesan
tools/   n8n, Devour, dan skrip pembantu
```

## Menjalankan

Yang dibutuhkan hanya Docker dan sekitar 4 GB ruang disk. Tidak ada yang perlu diisi.

```bash
docker compose up -d --wait
docker compose run --rm demo
```

Perintah kedua mengisi sebelas pesanan contoh, cukup sekali.

| Alamat | Isi |
| --- | --- |
| [localhost:3000](http://localhost:3000) | Platform |
| [localhost:3100](http://localhost:3100) | CMS. Masuk dengan `staf@reroute.test`, lalu tekan "Isi kode uji coba" |
| [localhost:8025](http://localhost:8025) | Kotak surat: semua email dan WhatsApp yang dikirim |
| [localhost:4000/docs](http://localhost:4000/docs) | Dokumentasi API |
| [localhost:5678](http://localhost:5678) | n8n |

Menghentikannya: `docker compose down`, atau `docker compose down -v` untuk menghapus datanya juga.

Kalau portnya bentrok, ganti lewat `WEB_PORT`, `CMS_PORT`, `API_PORT`, `MAIL_PORT`, `SMTP_PORT`, `N8N_PORT`, atau `POSTGRES_PORT`, misalnya `WEB_PORT=3200 docker compose up -d --wait`.

## Mengembangkan

Perlu Node 24. Matikan dulu yang di Docker karena portnya sama.

```bash
npm install
docker compose up -d postgres mailpit
npm run dev
```

| Perintah | Gunanya |
| --- | --- |
| `npm run check` | lint, tipe, batas antarmodul, dan semua tes |
| `npm run build` | membangun platform dan CMS |
| `npm run test` | semua tes (butuh PostgreSQL dari Docker) |

Isian `.env` dijelaskan di [.env.example](.env.example), dan semuanya boleh kosong.

## Verifikasi rancangan

Alur yang menyangkut uang dan stok dimodelkan dengan [TLA+](https://lamport.azurewebsites.net/tla/tla.html), lalu TLC mencoba semua urutan kejadian yang mungkin di dalam modelnya, termasuk yang buruk: pemberitahuan pembayaran hilang atau dipalsukan, modem terlambat kembali, dan n8n mati di tengah pengiriman.

| Model | Yang dijaga |
| --- | --- |
| `OrderPayment` | Satu modem tidak dipesan dua orang di tanggal yang sama, dan setiap uang yang masuk menjadi pesanan atau dikembalikan |
| `RentalDeposit` | Satu modem hanya dipegang satu penyewa, deposit dikembalikan sekali, dan dendanya sesuai tanggal |
| `EsimIssue` | Satu HP satu profil, semua QR terkirim atau uangnya kembali |
| `Messages` | Tidak ada pesan yang hilang diam-diam, dan pengingat yang sudah basi tidak dikirim |

```bash
npm run spec
npm run spec -- OrderPayment
```

Perintah kedua hanya memeriksa satu model. Keduanya perlu perintah `tlc`, misalnya dari paket `tlaplus` di Nix. Kalau tempatnya lain, isi variabel `TLC` dengan alamatnya.

Dari 27 pemeriksaan, delapan adalah rancangan yang harus lolos. Sisanya sengaja dibuat salah, misalnya stok tanpa pengaman, dan harus tertangkap. Yang diperiksa adalah rancangannya; kodenya dijaga oleh tes.

## Yang masih simulasi

- Pembayaran: tombol "Simulasikan bayar" menggantikan uang sungguhan.
- Email dan WhatsApp: semuanya masuk ke kotak surat lokal.
- eSIM: QR-nya contoh.
- Data tujuan, harga, dan alamat kantor adalah contoh.
