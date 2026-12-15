# Gerabah Prayogi

Situs statis untuk **Gerabah Prayogi**, studio gerabah di Desa Wanogara Kulon,
Kec. Rembang, Purbalingga. Satu halaman aplikasi tanpa build step dan tanpa
dependensi eksternal — CSS dan JavaScript ditulis tangan, ilustrasi produk
digambar sebagai SVG.

## Menjalankan

```bash
python3 -m http.server 8000
```

Buka <http://localhost:8000>. Semua rute memakai hash (`#/koleksi`), jadi
`index.html` bisa dibuka langsung dari berkas maupun di-hosting statis apa pun
(GitHub Pages, Netlify, Nginx).

## Struktur

```
index.html            kerangka halaman, metadata SEO, sprite ikon SVG
assets/css/styles.css sistem desain: token warna, tipografi, komponen, responsif
assets/js/data.js     katalog produk
assets/js/vessels.js  renderer SVG parametrik untuk bentuk gerabah
assets/js/app.js      router, katalog, pencarian, daftar pesanan, checkout WhatsApp
```

## Rute

| Rute | Isi |
| --- | --- |
| `#/` | Beranda: hero, pilihan studio, empat langkah proses, cuplikan cerita, alamat |
| `#/koleksi` | Katalog dengan filter kategori dan urutan harga |
| `#/koleksi?kategori=wadah-air` | Katalog terfilter (bisa dibagikan) |
| `#/produk/<slug>` | Detail produk: ukuran, bahan, catatan, produk sekategori |
| `#/cerita` | Cerita studio dan proses pembakaran |
| `#/kunjungi` | Alamat, jam buka, dan formulir pesanan |
| `#/pesanan` | Daftar pesanan tersimpan |

## Mengubah katalog

Semua produk ada di `assets/js/data.js`. Satu entri:

```js
{
  slug: 'kendi-tradisional',      // dipakai di URL, harus unik
  name: 'Kendi Tradisional',
  category: 'wadah-air',          // wadah-air | meja-makan | vas-tanaman | dapur
  price: 145000,
  shape: 'kendi',                 // guci | kendi | teko | poci | mangkuk | piring
                                  // cangkir | vas | pasu | celengan | cobek | kuali
  tone: 'clay',                   // clay | ochre | buff | ash | sage | dark
  badge: 'Favorit',               // opsional: Favorit | Baru | Terbatas
  size: 'Ø 22 cm · tinggi 34 cm',
  volume: '2,5 liter',
}
```

Menambah entri baru langsung menambah kartu di katalog, halaman detail, hasil
pencarian, dan daftar produk sekategori — tidak ada tempat lain yang perlu
disunting.

## Ilustrasi produk

Foto stok untuk gerabah Purbalingga tidak ada yang cocok, dan gambar dari
Unsplash pada versi sebelumnya banyak yang mati atau salah subjek. Karena itu
setiap produk dirender dari kode di `assets/js/vessels.js`, bukan ditempel
sebagai foto.

Setiap bentuk punya satu definisi `profile` (jari-jari terhadap tinggi). Dari
situ renderer:

- menyampel profil dengan interpolasi Catmull-Rom, plus sedikit goyangan halus
  supaya dindingnya tidak terlihat seperti hasil mesin;
- membagi badan jadi 30 pita. Tiap pita punya normal sendiri dari jari-jari dan
  kemiringan lokal, lalu diwarnai dengan Lambert + specular satin. Karena itu
  highlight ikut berbelok mengikuti bentuk — leher kendi dan perut guci
  mendapat jatuh cahaya yang berbeda, seperti benda asli;
- menambahkan tekstur pasir lewat `feTurbulence`, bayangan kontak yang condong
  ke kanan (cahaya dari kiri atas), pantulan hangat dari permukaan, dan
  gradasi dasar supaya benda terasa duduk di meja.

Hasilnya beberapa KB per produk, tajam di layar retina, dan tetap konsisten saat
katalog bertambah. Biayanya: 12 produk ≈ 340 KB DOM dan ~130 ms per render di
mesin ini.

Ini render, bukan foto. Kalau nanti tersedia foto asli, ganti blok
`data-vessel` pada kartu dan `detail__art` pada halaman produk dengan elemen
`<img>`; sisa tata letaknya tidak perlu diubah.

## Alur pesanan

Tidak ada server dan tidak ada data pribadi yang dikirim. Daftar pesanan
disimpan di `localStorage` (`gerabah.order.v1`), lalu checkout menyusun pesan
WhatsApp berisi barang, jumlah, harga satuan, dan total. Formulir di halaman
Kunjungi memvalidasi nama, nomor WhatsApp, dan produk sebelum membuka WhatsApp.

Pesanan yang tersimpan di satu perangkat tidak otomatis muncul di perangkat
lain — pengunjung yang ingin melanjutkan di perangkat berbeda perlu memesan
ulang lewat WhatsApp.

## Yang masih perlu dipastikan

Isi berikut adalah contoh dan harus dikonfirmasi ke studio sebelum situs ini
dipakai: harga, ukuran, dan volume tiap produk; jam buka; alamat email; tautan
peta; serta domain di `<link rel="canonical">` dan `og:url` (masih memakai
`gerabahprayogi.id`). Semuanya ada di `assets/js/data.js` (blok `studio` dan `products`).

Alamat yang dipakai di seluruh halaman adalah **Desa Wanogara Kulon, Kec.
Rembang**, mengikuti footer versi lama. Halaman kontak versi lama menyebut
**Desa Sambirata, Kec. Cilongok** — dua alamat yang berbeda, jadi salah satunya
perlu dipastikan.

## Catatan teknis

- Tanpa CDN, tanpa font ikon, tanpa framework. Ikon adalah sprite SVG inline.
- Font: Fraunces dan Instrument Sans, dimuat dari Google Fonts. Bila ingin sepenuhnya
  offline, unduh kedua font dan ganti `<link>` di `index.html`.
- Kontras teks memenuhi WCAG AA pada pasangan warna utama.
- Mendukung `prefers-reduced-motion`, navigasi keyboard, `Esc` untuk menutup
  dialog, dan `aria-live` untuk perubahan jumlah pesanan.
- `noscript` menampilkan nomor WhatsApp bagi pengunjung tanpa JavaScript.
