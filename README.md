# Gerabah Prayogi

Situs statis untuk **Gerabah Prayogi**, studio gerabah di Desa Wanogara Kulon,
Kec. Rembang, Purbalingga. Satu halaman aplikasi tanpa build step dan tanpa
dependensi eksternal — CSS dan JavaScript ditulis tangan, foto produk disimpan
sebagai berkas gambar biasa.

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
assets/img/products/  foto produk, satu berkas per slug
assets/img/studio.jpg foto proses di halaman Cerita
assets/js/vessels.js  renderer SVG cadangan untuk produk tanpa foto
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

## Foto produk

Setiap kartu katalog, halaman detail, daftar pesanan, dan hasil pencarian
memakai foto dari `assets/img/products/<slug>.jpg` — satu berkas per produk,
800 × 1000 px (4:5). Jalurnya tercatat di `photo` pada tiap entri
`assets/js/data.js`:

```js
{
  slug: 'kendi-tradisional',
  photo: 'assets/img/products/kendi-tradisional.jpg',
  ...
}
```

Foto yang ada di repo ini adalah contoh hasil generate, bukan stok studio yang
sebenarnya. Untuk memakai foto asli, timpa berkasnya dengan nama yang sama
(atau ubah nilai `photo`) — tata letak tidak perlu disentuh. Foto hero di
beranda memakai `assets/img/hero.jpg`, dan foto proses di halaman
Cerita memakai `assets/img/studio.jpg` (`studio.photo`).

Entri yang tidak punya `photo` otomatis kembali memakai renderer SVG di
`assets/js/vessels.js`, jadi produk baru tetap tampil sebelum sempat difoto.

### Renderer cadangan

Setiap bentuk punya satu definisi `profile` (jari-jari terhadap tinggi). Dari
situ renderer:

- menyampel profil dengan interpolasi Catmull-Rom, plus goyangan halus supaya
  dindingnya tidak terlihat seperti hasil mesin;
- membagi badan jadi 36 pita. Tiap pita mengambil normal dari jari-jari dan
  kemiringan lokal (selisih tengah, supaya warnanya tidak melompat di lekuk
  leher), lalu diwarnai Lambert + specular satin. Highlight ikut berbelok
  mengikuti bentuk;
- menangani bagian tempelan secara terpisah. Pegangan digambar sebagai tabung
  tiga lapis (bayangan, badan, kilau), cerat sebagai kerucut dengan lubang dan
  bayangan kontak di pangkalnya, tutup sebagai cakram dengan tebal bibir dan
  knob. Semuanya memakai `midtone(tone)` — campuran `deep` dan `light` yang
  sama dengan badan — supaya tidak terlihat lebih jenuh dari badannya;
- menambahkan dua tekstur: butir pasir halus dan alur putaran (turbulence
  memanjang horizontal), plus pantulan hangat dari meja, gelap di kaki, dan
  bayangan kontak yang condong ke kanan mengikuti cahaya dari kiri atas.

Bingkai tiap SVG dipotong ke gambar yang benar-benar tergambar (`getBBox`,
di-cache per bentuk), jadi piring yang pendek tidak mengambang di kotak
potret dan kendi mengisi kartunya. Kalau seluruh katalog memakai jalur ini,
biayanya sekitar 35 KB DOM dan 500 node per produk — pada katalog 12 produk
terukur 425 KB, 5.914 node, dan ~113 ms untuk dibangun di mesin ini. Angka itu
diukur, bukan perkiraan — salah satu alasan foto menjadi jalur utama.

## Alur pesanan

Tidak ada server dan tidak ada data pribadi yang dikirim. Daftar pesanan
disimpan di `localStorage` (`gerabah.order.v1`), lalu checkout menyusun pesan
WhatsApp berisi barang, jumlah, harga satuan, dan total. Formulir di halaman
Kunjungi memvalidasi nama, nomor WhatsApp, dan produk sebelum membuka WhatsApp.

Pesanan yang tersimpan di satu perangkat tidak otomatis muncul di perangkat
lain — pengunjung yang ingin melanjutkan di perangkat berbeda perlu memesan
ulang lewat WhatsApp.

## Peta lokasi

Titik pin diambil dari daftar Google Maps studio
(*Gerabah sambirata Prayogi*), dicatat 15 Desember 2026:
`-7,3342 LS · 109,4852 BT` → `assets/js/data.js` (`studio.coords`). Angka ini
juga dipakai di JSON-LD (`geo` dan `hasMap`).

Peta **tidak** dimuat saat halaman dibuka. Yang tampil lebih dulu adalah panel
CSS bergaya peta lama; iframe Google baru disisipkan setelah pengunjung menekan
"Tampilkan peta". Dengan begitu tidak ada skrip Google yang jalan dan tidak ada
cookie pihak ketiga bagi orang yang cuma mau lihat jam buka. Tombol "Buka di
Google Maps" tetap berfungsi tanpa JavaScript dan tanpa iframe.

Layanan peta berarti permintaan ke Google. Kalau situs harus bisa dipakai
offline, hapus blok `.map` di `viewVisit()`; alamat dan tautannya tetap ada.

## Yang masih perlu dipastikan

Isi berikut adalah contoh dan harus dikonfirmasi ke studio sebelum situs ini
dipakai: harga, ukuran, dan volume tiap produk; jam buka; alamat email.
Semuanya ada di `assets/js/data.js` (blok `studio` dan `products`).

Alamat situs di `<link rel="canonical">`, `og:url`, dan `url` pada JSON-LD saat
ini menunjuk ke GitHub Pages: `https://antonocik.github.io/gerabah-prayogi/`.
Kalau nanti studio punya domain sendiri, ganti ketiganya — kalau tidak, Google
disuruh mengindeks alamat yang belum tentu ada. Semua aset memakai jalur relatif,
jadi situs jalan di subfolder Pages tanpa diubah.

Alamat yang dipakai di seluruh halaman adalah **Desa Wanogara Kulon, Kec.
Rembang**. Halaman kontak versi lama menyebut **Desa Sambirata, Kec.
Cilongok**. Daftar Google Maps memberi petunjuk: namanya *Gerabah sambirata
Prayogi*, pinnya di Wanogara Kulon, dan ada penanda *Gerabah Bu Sining
Sambirata* persis di sebelahnya — jadi Sambirata kemungkinan nama dukuh di dalam
Wanogara Kulon, bukan desa lain di Cilongok. Belum saya masukkan ke teks alamat
karena perlu dipastikan pemiliknya.

## Daun kering di hero

Setiap halaman punya lapisan daun kering yang jatuh pelan dan terbawa angin:
seluruh hero di beranda, dan pita setinggi ±60vh di atas judul halaman lain.
Semua digambar dengan Canvas 2D di `assets/js/leaves.js`; tidak ada gambar atau
pustaka tambahan.

- Tiap daun punya panjang, lebar, lengkung, warna, dan kedalaman sendiri. Bentuknya
  disampel dari satu fungsi lebar, jadi ujungnya runcing seperti daun asli, dan
  lipatannya diberi sisi gelap supaya tidak terbaca sebagai kelopak pipih.
- Angin pelan-pelan berubah arah (`sin` dari dua frekuensi), jadi jalurnya tidak
  pernah persis sama dua kali.
- Jumlah daun mengikuti lebar dan tinggi lapisan: sekitar 9 di ponsel, sampai
  26 di layar besar. Pita di halaman lain memakai `data-leaves-density="0.55"`
  supaya lebih tenang daripada hero.
- Animasi berhenti saat hero keluar layar, saat tab disembunyikan, dan tidak
  pernah jalan kalau `prefers-reduced-motion` aktif — di mode itu yang tampil
  hanya satu bingkai diam.
- Lapisan ini mulai dari bawah header, jadi tidak ada daun yang menyeberangi
  label navigasi.
- Kalau mau dihilangkan: hapus `<canvas data-leaves>` di `viewHome()` dan blok
  yang menyisipkan lapisan ini di `render()`; sisanya tidak menyentuh apa pun.

## Catatan teknis

- Tanpa CDN, tanpa font ikon, tanpa framework. Ikon adalah sprite SVG inline.
- Font: Fraunces dan Instrument Sans, dimuat dari Google Fonts. Bila ingin sepenuhnya
  offline, unduh kedua font dan ganti `<link>` di `index.html`.
- Kontras teks memenuhi WCAG AA pada pasangan warna utama.
- Mendukung `prefers-reduced-motion`, navigasi keyboard, `Esc` untuk menutup
  dialog, dan `aria-live` untuk perubahan jumlah pesanan.
- `noscript` menampilkan nomor WhatsApp bagi pengunjung tanpa JavaScript.
