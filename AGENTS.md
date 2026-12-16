# AGENTS.md

Catatan kerja untuk agen di repo ini.

## Bentuk proyek

Situs statis satu halaman. Tidak ada build step, tidak ada `package.json`, tidak
ada dependensi eksternal selain Google Fonts. CSS dan JavaScript ditulis tangan.

```
index.html            kerangka halaman, metadata SEO, sprite ikon
assets/css/styles.css token warna, tipografi, komponen, media query
assets/js/data.js     katalog produk, proses, FAQ, data studio
assets/js/app.js      router hash, semua template tampilan, daftar pesanan
assets/js/vessels.js  renderer SVG cadangan untuk produk tanpa foto
assets/js/leaves.js   animasi daun di latar
assets/img/products/  foto produk, satu berkas per slug (800 × 1000, 4:5)
assets/img/hero.jpg   foto hero beranda
assets/img/studio.jpg foto proses di halaman Cerita
```

## Menjalankan dan memeriksa

```bash
python3 -m http.server 8000
```

Semua rute memakai hash (`#/koleksi`, `#/produk/<slug>`), jadi tidak perlu
konfigurasi server. Saat memeriksa ulang gambar yang baru diganti, pakai port
atau origin lain (mis. `127.0.0.1:8000` vs `localhost:8000`) karena browser
meng-cache gambar tanpa query string.

Pemeriksaan cepat sebelum commit:

```bash
node --check assets/js/app.js && node --check assets/js/data.js
```

## Konvensi

- Bahasa antarmuka dan komentar: Indonesia, sapaan "kami", tanpa tanda seru.
- Warna dan jarak selalu lewat token CSS (`--clay`, `--paper`, `--line`, …),
  bukan nilai lepas.
- Template HTML ada di `app.js` sebagai template literal; jangan menambah
  kerangka halaman baru di `index.html`.
- Setiap produk di `data.js` wajib punya `slug`, `shape`, `tone`, dan `photo`.
  Nama berkas foto mengikuti `slug`.
- `shot(p, cls, attrs, alt)` di `app.js` adalah satu-satunya tempat yang
  memilih antara foto dan renderer SVG. Jangan menulis `<img>` produk langsung
  di template lain.
- Kalau mengubah `styles.css` atau berkas `assets/js/*`, naikkan query `?v=`
  pada tag terkait di `index.html`.

## Foto produk

Foto di repo ini adalah placeholder hasil generate AI (studio imitasi: latar
krem, cahaya jendela lembut), bukan stok asli. Untuk memakai foto asli, timpa
berkas dengan nama yang sama — tidak ada kode yang perlu diubah. Rasio 4:5
(800 × 1000) supaya `object-fit: cover` tidak memotong produk.

Kalau sebuah entri tidak punya `photo`, kartunya memakai renderer SVG di
`vessels.js`. Jalur itu juga dipakai sebagai rujukan bentuk tiap produk
(`shape`).
