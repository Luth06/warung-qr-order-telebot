# warung-qr-order-telebot — Web Pemesanan QR + Bot Telegram

Aplikasi pemesanan menu berbasis QR Code untuk warung makan (Dine-in & Take Away) yang terhubung langsung ke **Bot Telegram** sebagai pusat operasional pemilik warung.

Pemilik tidak perlu buka dashboard admin web yang rumit. Begitu pelanggan pesan lewat QR di meja atau depan warung, pesanan langsung masuk ke chat **Bot Telegram** — lengkap dengan tombol terima/tolak, update status masakan, update stok menu, sampai rekap omzet harian otomatis.

Dibangun dengan Next.js (App Router), Tailwind CSS, dan Supabase (PostgreSQL + Realtime), dirancang agar bisa jalan gratis di free tier Vercel + Supabase.

## Dua Bagian Utama

### 1. Web Pelanggan (QR Order)
- Katalog menu per kategori (*Penyetan Utama*, *Lauk Tambahan*, *Minuman*) dengan status buka/tutup warung dan tanda `HABIS` real-time.
- Kustomisasi menu penyetan lewat bottom sheet (jenis sambal, level pedas, ekstra, catatan singkat).
- Auto-isi nomor meja dari parameter URL QR (`/?meja=1` atau `/order?meja=1`) untuk Dine-in, serta input nomor WA untuk Take Away.
- Pembayaran **QRIS nominal otomatis** (konversi payload EMVCo statis `010211` ke dinamis `010212` + tag `54` + CRC-16/CCITT-FALSE, batas bayar 15 menit, opsional kirim screenshot bukti bayar) dan **Cash** khusus Dine-in.
- Halaman status pesanan real-time (`Menunggu Konfirmasi` -> `Sedang Dimasak` -> `Makanan Siap`) yang tersimpan di `localStorage` dan bisa dicari ulang pakai kode antrean (`#NA-001`, reset harian 00.00 WIB).

### 2. Bot Telegram Pemilik (Panel Operasional)
Seluruh operasional harian warung dikendalikan langsung dari satu chat Bot Telegram:
- **Pesanan Masuk & Tombol Aksi:** Pesanan baru (termasuk foto bukti bayar QRIS jika dilampirkan) langsung masuk ke chat bot dengan tombol `Valid & Masak` dan `Tolak Pesanan`.
- **Update Status Masakan:** Setelah klik `Valid & Masak`, status di HP pelanggan otomatis berubah ke *Sedang Dimasak* dan tombol berubah jadi `Makanan Siap`. Khusus Take Away, saat klik `Makanan Siap` muncul tombol `Kabari Pembeli via WhatsApp` (`wa.me`) dengan pesan siap kirim.
- **Perintah Cepat di Chat Bot:**
  - `/buka` dan `/tutup` — buka/tutup pemesanan di web.
  - `/menu` — lihat daftar menu, kode, harga, dan status stok.
  - `/habis <kode>` dan `/ada <kode>` — tandai menu habis/tersedia (contoh: `/habis M01`).
  - `/harga <kode> <nominal>` — ubah harga menu langsung dari Telegram (contoh: `/harga M01 16000`).
  - `/rekap` — ringkasan transaksi hari ini (order valid, ditolak, menu terlaris, total QRIS, Cash, dan omzet).
- **Rekap Otomatis 21.00 WIB:** Terkirim otomatis setiap malam lewat Vercel Cron (`vercel.json`), lengkap dengan tombol cepat `Tutup Warung Sekarang` jika warung masih buka.
- **Keamanan Whitelist:** Bot hanya merespons Chat ID yang terdaftar di `ALLOWED_TELEGRAM_CHAT_IDS`. Chat dari orang lain langsung diabaikan.

## Prasyarat

- Node.js 20+
- Akun [Supabase](https://supabase.com) (Free Tier)
- Akun [Vercel](https://vercel.com) (Hobby / Free Tier)
- Bot Telegram dari `@BotFather` + Chat ID akun Telegram pemilik (cek lewat `@userinfobot`)
- String teks mentah QRIS statis milik warung (hasil scan raw text `000201010211...`)

## Cara Setup & Deploy Sendiri

### 1. Setup Database Supabase

1. Buat project baru di Supabase.
2. Buka **SQL Editor**, jalankan isi file `supabase/schema.sql`.
3. Jalankan isi file `supabase/seed.sql` untuk memasukkan data menu contoh, lalu sesuaikan menu, harga, dan ekstra di tabel `menus` dan `extras` sesuai warung Anda.
4. Ambil **Project URL**, **anon key**, dan **service_role key** dari **Project Settings -> API Keys**.

### 2. Konfigurasi Environment Variables

Salin `.env.example` menjadi `.env.local` (untuk jalan di lokal) atau masukkan langsung di **Vercel -> Settings -> Environment Variables**:

```env
NEXT_PUBLIC_STORE_NAME=Warung Penyetan
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
QRIS_STATIC_PAYLOAD=000201010211...
TELEGRAM_BOT_TOKEN=123456789:ABC...
ALLOWED_TELEGRAM_CHAT_IDS=123456789
TELEGRAM_WEBHOOK_SECRET=bebas-tanpa-spasi
CRON_SECRET=bebas-tanpa-spasi
```

Catatan:
- `ALLOWED_TELEGRAM_CHAT_IDS` diisi angka ID akun Telegram pemilik (bukan ID bot). Jika lebih dari satu kasir, pisahkan dengan koma.
- `TELEGRAM_WEBHOOK_SECRET` bersifat opsional, tapi disarankan diisi.

### 3. Menjalankan di Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` (atau `http://localhost:3000/?meja=1`).

### 4. Deploy ke Vercel

1. Fork atau clone repo ini ke GitHub Anda.
2. Import repo ke Vercel, lalu isi seluruh Environment Variables dari langkah 2.
3. Setelah deploy berhasil, pastikan **Deployment Protection** tidak memblokir akses publik untuk Production agar pelanggan bisa scan QR tanpa login Vercel dan webhook Telegram tidak terblokir.

### 5. Aktifkan Webhook Bot Telegram

Buka URL ini sekali saja di browser (ganti sesuai token bot, domain Vercel, dan webhook secret Anda):

```text
https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://<domain-vercel-anda>/api/telegram/webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>
```

Jika muncul `{"ok":true,"result":true,"description":"Webhook was set"}`, coba kirim `/menu` ke bot Anda untuk memastikan bot sudah aktif.

## Struktur Singkat

```text
app/
  page.tsx                        # Halaman utama (/?meja=X)
  order/page.tsx                  # Alias URL (/order?meja=X)
  api/
    store/route.ts                # Status warung, menu, ekstra
    orders/route.ts               # Buat & cari pesanan
    orders/[id]/route.ts          # Detail status pesanan
    orders/[id]/confirm-payment/  # Konfirmasi bayar QRIS + kirim foto bukti ke Telegram
    telegram/webhook/route.ts     # Perintah & tombol interaktif Bot Telegram
    daily-recap/route.ts          # Endpoint cron rekap otomatis 21.00 WIB
components/                       # Komponen UI mobile-first
lib/                              # Util QRIS EMVCo, Telegram API, Supabase, rekap
supabase/                         # schema.sql & seed.sql
```
