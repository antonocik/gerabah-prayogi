/* Gerabah Prayogi — site behaviour.
   Hash router, catalogue filtering, search, an order list kept in
   localStorage, and a WhatsApp checkout that needs no backend. */
(function () {
  'use strict';

  const D = window.GERABAH;
  const S = D.studio;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const money = (n) => 'Rp ' + n.toLocaleString('id-ID');
  const bySlug = new Map(D.products.map((p) => [p.slug, p]));
  const catLabel = (id) => (D.categories.find((c) => c.id === id) || {}).label || '';
  const icon = (name, cls) => `<svg class="${cls || ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function latLng() {
    const deg = (v, suffix) => `${Math.abs(v).toFixed(4).replace('.', ',')}° ${suffix}`;
    return `${deg(S.coords.lat, 'LS')} ${deg(S.coords.lng, 'BT')}`;
  }

  /* ---------------------------------------------------------------- order -- */
  const STORE_KEY = 'gerabah.order.v1';
  let order = loadOrder();

  function loadOrder() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      return raw
        .filter((i) => bySlug.has(i.slug) && Number(i.qty) > 0)
        .map((i) => ({ slug: i.slug, qty: Math.min(99, Math.floor(Number(i.qty))) }));
    } catch {
      return [];
    }
  }

  function saveOrder() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(order));
    } catch {
      /* storage may be unavailable in private mode; the list still works for this visit */
    }
    paintOrderBadge();
  }

  const orderCount = () => order.reduce((n, i) => n + i.qty, 0);
  const orderTotal = () =>
    order.reduce((n, i) => n + bySlug.get(i.slug).price * i.qty, 0);

  function addToOrder(slug, qty) {
    const line = order.find((i) => i.slug === slug);
    const amount = Math.max(1, qty || 1);
    if (line) line.qty = Math.min(99, line.qty + amount);
    else order.push({ slug, qty: amount });
    saveOrder();
    toast(`${bySlug.get(slug).name} masuk daftar pesanan`);
  }

  function setQty(slug, qty) {
    const line = order.find((i) => i.slug === slug);
    if (!line) return;
    if (qty <= 0) order = order.filter((i) => i.slug !== slug);
    else line.qty = Math.min(99, qty);
    saveOrder();
    paintOrder();
    syncOrderPage();
  }

  function removeLine(slug) {
    order = order.filter((i) => i.slug !== slug);
    saveOrder();
    paintOrder();
    syncOrderPage();
    toast('Barang dihapus dari daftar');
  }

  function syncOrderPage() {
    if (parseHash().name === 'pesanan') render({ keepScroll: true });
  }

  function paintOrderBadge() {
    const badge = $('#order-count');
    const n = orderCount();
    badge.textContent = String(n);
    badge.hidden = n === 0;
    $('#order-open').setAttribute(
      'aria-label',
      n ? `Daftar pesanan, ${n} barang` : 'Daftar pesanan, kosong'
    );
  }

  /* ---------------------------------------------------------- whatsapp -- */
  function waLink(message) {
    return `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(message)}`;
  }

  function orderMessage() {
    const lines = order.map((i, n) => {
      const p = bySlug.get(i.slug);
      return `${n + 1}. ${p.name} — ${i.qty} × ${money(p.price)} = ${money(p.price * i.qty)}`;
    });
    return [
      `Halo ${S.name}, saya mau pesan:`,
      '',
      ...lines,
      '',
      `Total: ${money(orderTotal())}`,
      '',
      'Nama: ',
      'Alamat kirim: ',
      'Catatan: ',
    ].join('\n');
  }

  /* ------------------------------------------------------------- toasts -- */
  function toast(text) {
    const host = $('#toasts');
    const node = document.createElement('div');
    node.className = 'toast';
    node.innerHTML = `${icon('check')}<span>${text}</span>`;
    host.appendChild(node);
    setTimeout(() => node.remove(), 3200);
  }

  /* ----------------------------------------------------------- templates -- */
  /* Product art is a photograph when the catalogue entry has one. Entries
     without a photo fall back to the drawn vessel so a new product still shows
     something before its picture is shot. */
  function shot(p, cls, attrs, alt) {
    if (p.photo) {
      const label = alt === undefined ? p.name : alt;
      return `<img class="shot ${cls || ''}" src="${p.photo}" alt="${label}" width="800" height="1000" ${attrs || ''}>`;
    }
    return `<div class="${cls || ''}" data-vessel="${p.shape}" data-tone="${p.tone}"></div>`;
  }

  function card(p) {
    return `<article class="card">
      <div class="card__media">
        <a class="card__media-link" href="#/produk/${p.slug}" tabindex="-1" aria-hidden="true">
          ${shot(p, '', 'loading="lazy" decoding="async"')}
        </a>
        ${p.badge ? `<span class="card__badge badge ${p.badge === 'Baru' ? 'badge--clay' : ''}">${p.badge}</span>` : ''}
        <button class="card__add" data-add="${p.slug}" aria-label="Tambahkan ${p.name} ke daftar pesanan">
          ${icon('plus')}
        </button>
      </div>
      <div class="card__body">
        <div class="card__text">
          <p class="card__cat">${catLabel(p.category)}</p>
          <h3 class="card__title"><a href="#/produk/${p.slug}">${p.name}</a></h3>
        </div>
        <p class="card__price">${money(p.price)}</p>
      </div>
    </article>`;
  }

  function viewHome() {
    const featured = ['kendi-tradisional', 'mangkuk-saji', 'pasu-tanaman', 'cangkir-kopi']
      .map((s) => bySlug.get(s))
      .filter(Boolean);

    return `
    <section class="hero">
      <canvas class="leaves" data-leaves aria-hidden="true"></canvas>
      <div class="shell">
        <div class="hero__grid">
          <div class="hero__copy">
            <p class="kicker">${S.place}</p>
            <h1 class="display hero__title">Tanah yang<br>jadi <em>wadah.</em></h1>
            <p class="lede hero__lede">
              Gerabah bakaran kayu dari Wanogara Kulon. Dibentuk di atas roda putar,
              tanpa cetakan dan tanpa glasir timbal — supaya bentuknya tetap jujur
              dan aman dipakai setiap hari.
            </p>
            <div class="hero__cta">
              <a class="btn btn--primary" href="#/koleksi">Lihat koleksi ${icon('arrow')}</a>
              <a class="btn btn--ghost" href="${waLink(`Halo ${S.name}, saya mau tanya soal pesanan custom.`)}" target="_blank" rel="noopener">Pesan custom</a>
            </div>
            <ul class="hero__facts">
              <li>Bakar kayu ± 900 °C</li>
              <li>Tanpa cetakan</li>
              <li>Bisa ukuran khusus</li>
              <li>Kirim seluruh Indonesia</li>
            </ul>
          </div>
          <div>
            <div class="hero__art" role="img" aria-label="Guci, kendi, dan vas buatan Gerabah Prayogi">
              <img class="hero__photo" src="assets/img/hero.jpg" alt="" width="800" height="1000" fetchpriority="high" decoding="async">
            </div>
            <p class="hero__caption"><span>Guci, kendi, dan vas</span><span>Foto studio</span></p>
          </div>
        </div>
      </div>
    </section>

    <div class="marquee" aria-hidden="true">
      <div class="marquee__track">
        ${[1, 2].map(() => `<div class="marquee__group">
          ${['Kendi', 'Poci', 'Mangkuk', 'Piring', 'Vas', 'Pasu', 'Guci', 'Cobek', 'Teko', 'Celengan']
            .map((w) => `<span>${w}</span>`).join('')}
        </div>`).join('')}
      </div>
    </div>

    <section class="section">
      <div class="shell">
        <div class="section-head">
          <div class="section-head__text">
            <p class="kicker">Pilihan studio</p>
            <h2 class="h2">Yang paling sering dibawa pulang</h2>
          </div>
          <a class="section-head__link" href="#/koleksi">Semua produk</a>
        </div>
        <div class="cards">${featured.map(card).join('')}</div>
      </div>
    </section>

    <section class="section section--tight" id="proses">
      <div class="shell">
        <div class="section-head">
          <div class="section-head__text">
            <p class="kicker">Cara kami bekerja</p>
            <h2 class="h2">Empat langkah, satu tungku</h2>
          </div>
        </div>
        <div class="steps">
          ${D.process.map((s) => `
            <div class="step" data-reveal>
              <p class="step__num">${s.step}</p>
              <h3 class="step__title">${s.title}</h3>
              <p class="step__body">${s.body}</p>
            </div>`).join('')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="shell">
        <div class="split" style="align-items:center">
          <div data-reveal>
            <p class="kicker">Cerita studio</p>
            <p class="quote" style="margin-top:18px">
              “Gerabah tidak perlu dibuat sempurna. Yang penting <em>pas</em> —
              pas di tangan, pas di meja, dan tahan dipakai bertahun-tahun.”
            </p>
          </div>
          <div class="prose" data-reveal>
            <p class="lede">
              Kami bekerja di Wanogara Kulon, Purbalingga, dengan lempung yang
              diambil dari sekitar desa. Semua dikerjakan tangan: menguleni,
              membentuk, menjemur, lalu membakar.
            </p>
            <p class="lede">
              Karena tidak memakai cetakan, dua kendi yang keluar dari tungku yang
              sama tidak akan pernah benar-benar identik. Itu bukan cacat — itu
              tanda bahwa ada orang yang mengerjakannya.
            </p>
            <a class="link-arrow" href="#/cerita" style="margin-top:22px">
              Baca cerita lengkap <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </section>

    <section class="section section--tight">
      <div class="shell">
        <div class="split" style="align-items:center">
          <div data-reveal>
            <p class="kicker">Kunjungi</p>
            <h2 class="h2" style="margin:14px 0 16px">Lihat prosesnya langsung.</h2>
            <p class="lede" style="margin-bottom:24px">
              Studio buka Senin sampai Sabtu. Anda bisa melihat roda putar bekerja,
              memilih barang yang sudah jadi, atau membicarakan pesanan khusus.
            </p>
            <a class="btn btn--clay" href="#/kunjungi">Alamat &amp; jam buka</a>
          </div>
          <div data-reveal>
            <div class="info-list">
              <div class="info-list__item">
                ${icon('pin')}
                <div>
                  <p class="info-list__label">Alamat</p>
                  <p>${S.address.line1}<br>${S.address.line2}</p>
                </div>
              </div>
              <div class="info-list__item">
                ${icon('wa')}
                <div>
                  <p class="info-list__label">WhatsApp</p>
                  <a href="${waLink(`Halo ${S.name}, saya mau bertanya.`)}" target="_blank" rel="noopener">${S.whatsappLabel}</a>
                </div>
              </div>
              <div class="info-list__item">
                ${icon('clock')}
                <div>
                  <p class="info-list__label">Jam buka</p>
                  <table class="hours">
                    ${S.hours.map((h) => `<tr><td>${h.day}</td><td class="${h.time === 'Tutup' ? 'closed' : ''}">${h.time}</td></tr>`).join('')}
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>`;
  }

  function viewCatalog(params) {
    const active = params.get('kategori') || 'semua';
    const sort = params.get('urut') || 'kurasi';
    const list = D.products
      .filter((p) => active === 'semua' || p.category === active)
      .slice()
      .sort((a, b) => {
        if (sort === 'murah') return a.price - b.price;
        if (sort === 'mahal') return b.price - a.price;
        if (sort === 'nama') return a.name.localeCompare(b.name, 'id');
        return 0;
      });

    return `
    <section class="section" style="padding-top:calc(var(--header-h) + 40px)">
      <div class="shell">
        <div class="section-head" style="margin-bottom:26px">
          <div class="section-head__text">
            <p class="kicker">Etalase</p>
            <h1 class="h2">Koleksi gerabah</h1>
            <p class="lede" style="margin-top:14px">
              Semua barang dibuat di studio kami. Stok berubah mengikuti hasil
              pembakaran, jadi jumlahnya terbatas.
            </p>
          </div>
        </div>

        <div class="catalog__toolbar">
          <div class="filters" role="group" aria-label="Saring kategori">
            <button class="chip" data-filter="semua" aria-pressed="${active === 'semua'}">Semua</button>
            ${D.categories.map((c) => `<button class="chip" data-filter="${c.id}" aria-pressed="${active === c.id}">${c.label}</button>`).join('')}
          </div>
          <div class="toolbar__meta">
            <span id="result-count">${list.length} barang</span>
            <label class="sr-only" for="sort">Urutkan</label>
            <select class="select" id="sort">
              <option value="kurasi"${sort === 'kurasi' ? ' selected' : ''}>Pilihan studio</option>
              <option value="murah"${sort === 'murah' ? ' selected' : ''}>Harga terendah</option>
              <option value="mahal"${sort === 'mahal' ? ' selected' : ''}>Harga tertinggi</option>
              <option value="nama"${sort === 'nama' ? ' selected' : ''}>Nama A–Z</option>
            </select>
          </div>
        </div>

        <div class="cards" id="catalog-grid">
          ${list.length ? list.map(card).join('') : `<div class="empty-state">
            <h3 class="h3">Belum ada barang di kategori ini</h3>
            <p>Coba kategori lain, atau tanyakan langsung ke studio.</p>
          </div>`}
        </div>
      </div>
    </section>`;
  }

  function viewProduct(p) {
    const related = D.products.filter((x) => x.category === p.category && x.slug !== p.slug).slice(0, 4);
    const fallback = D.products.filter((x) => x.slug !== p.slug).slice(0, 4);
    const shown = related.length ? related : fallback;

    return `
    <section class="section" style="padding-top:calc(var(--header-h) + 34px)">
      <div class="shell">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="#/">Beranda</a><span aria-hidden="true">/</span>
          <a href="#/koleksi">Koleksi</a><span aria-hidden="true">/</span>
          <span aria-current="page">${p.name}</span>
        </nav>

        <div class="detail">
          <div class="detail__art">
            ${shot(p, '', 'loading="eager" decoding="async"', '')}
          </div>
          <div>
            <p class="kicker">${catLabel(p.category)}</p>
            <h1 class="detail__title" style="margin-top:12px">${p.name}</h1>
            <p class="detail__price">${money(p.price)}</p>
            <p class="detail__desc">${p.desc}</p>

            <dl class="specs">
              <div><dt>Ukuran</dt><dd>${p.size}</dd></div>
              ${p.volume !== '—' ? `<div><dt>Volume</dt><dd>${p.volume}</dd></div>` : ''}
              ${Object.entries(p.specs).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}
            </dl>

            <div class="buy-row">
              <div class="stepper" role="group" aria-label="Jumlah">
                <button type="button" data-step="-1" aria-label="Kurangi jumlah" disabled>${icon('minus')}</button>
                <output id="qty" aria-live="polite">1</output>
                <button type="button" data-step="1" aria-label="Tambah jumlah">${icon('plus')}</button>
              </div>
              <button class="btn btn--primary" data-add="${p.slug}" data-qty-source="#qty" style="flex:1;min-width:170px">
                Tambah ke pesanan
              </button>
            </div>
            <a class="btn btn--clay btn--block" href="${waLink(`Halo ${S.name}, saya mau pesan ${p.name} (${money(p.price)}). Apakah stoknya ada?`)}" target="_blank" rel="noopener" style="margin-bottom:18px">
              ${icon('wa')} Tanya stok via WhatsApp
            </a>

            <div class="note">${icon('truck')}<span>Dikirim dari Purbalingga dengan kardus berlapis. Barang besar memakai kemasan kayu.</span></div>
            <div class="note">${icon('shield')}<span>Tanpa glasir timbal. Aman untuk makanan dan minuman.</span></div>
            <div class="note">${icon('leaf')}<span>Warna dan tekstur bisa sedikit berbeda dari foto — hasil pembakaran kayu tidak pernah sama.</span></div>
          </div>
        </div>

        <div class="related">
          <div class="section-head">
            <div class="section-head__text"><h2 class="h3">Masih dari ${catLabel(p.category)}</h2></div>
            <a class="section-head__link" href="#/koleksi?kategori=${p.category}">Lihat semua</a>
          </div>
          <div class="cards">${shown.map(card).join('')}</div>
        </div>
      </div>
    </section>`;
  }

  function viewStory() {
    return `
    <section class="section" style="padding-top:calc(var(--header-h) + 40px)">
      <div class="shell">
        <div class="section-head">
          <div class="section-head__text">
            <p class="kicker">Cerita</p>
            <h1 class="h2">Tangan, tanah, dan tungku kayu</h1>
          </div>
        </div>

        <div class="split" style="margin-bottom:clamp(40px,6vw,80px)">
          <div class="prose" data-reveal>
            <p class="lede">
              Gerabah Prayogi adalah studio kecil di Wanogara Kulon, Purbalingga.
              Kami membuat wadah dari lempung yang diambil dari sekitar desa, dengan
              cara yang sama seperti perajin di sini sejak dulu: roda putar, jemur,
              lalu bakar.
            </p>
            <p class="lede">
              Tidak ada cetakan dan tidak ada glasir pabrik. Permukaan gerabah kami
              disemir tanah, sehingga warnanya berasal dari tanah itu sendiri —
              cokelat, jingga, atau keabu-abuan, tergantung suhu tungku.
            </p>
            <p class="lede">
              Kami percaya barang yang dipakai sehari-hari tidak harus terlihat
              mahal. Yang penting bentuknya enak dipegang, tidak mudah retak, dan
              umurnya panjang.
            </p>
          </div>
          <div data-reveal>
            <div class="detail__art" style="position:static">
              <img class="shot" src="${S.photo}" alt="Rak berisi gerabah di studio Wanogara Kulon" width="800" height="1000" loading="lazy" decoding="async">
            </div>
            <dl class="facts">
              <div><dt>Bahan</dt><dd>Lempung lokal</dd></div>
              <div><dt>Teknik</dt><dd>Roda putar, bakar kayu</dd></div>
              <div><dt>Finishing</dt><dd>Disemir tanah, tanpa glasir timbal</dd></div>
              <div><dt>Pesanan</dt><dd>Custom ukuran &amp; jumlah</dd></div>
            </dl>
          </div>
        </div>

        <div class="section-head">
          <div class="section-head__text">
            <p class="kicker">Proses</p>
            <h2 class="h2">Dari gumpalan tanah ke meja makan</h2>
          </div>
        </div>
        <div class="steps">
          ${D.process.map((s) => `
            <div class="step" data-reveal>
              <p class="step__num">${s.step}</p>
              <h3 class="step__title">${s.title}</h3>
              <p class="step__body">${s.body}</p>
            </div>`).join('')}
        </div>

        <div style="margin-top:clamp(40px,6vw,72px)" data-reveal>
          <p class="quote">“Kalau dibakar terlalu cepat, gerabahnya retak. Kalau terlalu lama, jadi rapuh. <em>Semua soal sabar.</em>”</p>
        </div>
      </div>
    </section>`;
  }

  function viewVisit() {
    return `
    <section class="section" style="padding-top:calc(var(--header-h) + 40px)">
      <div class="shell">
        <div class="section-head">
          <div class="section-head__text">
            <p class="kicker">Kunjungi &amp; pesan</p>
            <h1 class="h2">Mampir ke studio, atau pesan dari rumah</h1>
          </div>
        </div>

        <div class="split">
          <div>
            <div class="info-list" style="gap:26px">
              <div class="info-list__item">
                ${icon('pin')}
                <div>
                  <p class="info-list__label">Alamat studio</p>
                  <p>${S.address.line1}<br>${S.address.line2}</p>
                  <a class="link-arrow" href="${S.mapUrl}" target="_blank" rel="noopener" style="margin-top:10px">
                    Buka di Google Maps <span aria-hidden="true">→</span>
                  </a>
                </div>
              </div>
              <div class="info-list__item">
                ${icon('clock')}
                <div>
                  <p class="info-list__label">Jam buka</p>
                  <table class="hours">
                    ${S.hours.map((h) => `<tr><td>${h.day}</td><td class="${h.time === 'Tutup' ? 'closed' : ''}">${h.time}</td></tr>`).join('')}
                  </table>
                </div>
              </div>
              <div class="info-list__item">
                ${icon('wa')}
                <div>
                  <p class="info-list__label">WhatsApp</p>
                  <a href="${waLink(`Halo ${S.name}, saya mau bertanya.`)}" target="_blank" rel="noopener">${S.whatsappLabel}</a>
                </div>
              </div>
              <div class="info-list__item">
                ${icon('mail')}
                <div>
                  <p class="info-list__label">Email</p>
                  <a href="mailto:${S.email}">${S.email}</a>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h2 class="h3" style="margin-bottom:8px">Kirim permintaan</h2>
            <p class="muted" style="font-size:0.88rem;margin-bottom:20px">
              Isi form ini, lalu kami akan membuka WhatsApp dengan pesan yang sudah
              tersusun. Tidak ada data yang dikirim ke server.
            </p>
            <form class="form" id="order-form" novalidate>
              <div class="field">
                <label for="f-name">Nama</label>
                <input id="f-name" name="name" type="text" autocomplete="name" required aria-describedby="e-name">
                <p class="field__error" id="e-name" aria-live="polite"></p>
              </div>
              <div class="field">
                <label for="f-phone">Nomor WhatsApp</label>
                <input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="08xxxxxxxxxx" required aria-describedby="e-phone">
                <p class="field__error" id="e-phone" aria-live="polite"></p>
              </div>
              <div class="field-row">
                <div class="field">
                  <label for="f-product">Produk</label>
                  <select id="f-product" name="product" required aria-describedby="e-product">
                    <option value="">Pilih produk</option>
                    ${D.products.map((p) => `<option value="${p.slug}">${p.name} — ${money(p.price)}</option>`).join('')}
                    <option value="custom">Pesanan khusus</option>
                  </select>
                  <p class="field__error" id="e-product" aria-live="polite"></p>
                </div>
                <div class="field">
                  <label for="f-qty">Jumlah</label>
                  <input id="f-qty" name="qty" type="number" min="1" max="99" value="1">
                </div>
              </div>
              <div class="field">
                <label for="f-note">Catatan</label>
                <textarea id="f-note" name="note" rows="3" placeholder="Ukuran khusus, warna, atau tanggal dibutuhkan"></textarea>
              </div>
              <button class="btn btn--clay" type="submit">${icon('wa')} Lanjut ke WhatsApp</button>
              <p class="muted" style="font-size:0.76rem">
                Atau pesan langsung: <a href="${waLink(`Halo ${S.name}, saya mau bertanya.`)}" target="_blank" rel="noopener" style="text-decoration:underline">${S.whatsappLabel}</a>
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>

    <section class="section section--tight">
      <div class="shell">
        <div class="section-head">
          <div class="section-head__text">
            <p class="kicker">Lokasi</p>
            <h2 class="h2">Cara ke studio</h2>
          </div>
          <a class="link-arrow" href="${S.mapUrl}" target="_blank" rel="noopener">
            Buka di Google Maps <span aria-hidden="true">→</span>
          </a>
        </div>
        <div class="map">
          <button class="map__veil" type="button" data-map>
            ${icon('pin')}
            <span class="map__title">Tampilkan peta</span>
            <span class="map__meta">${latLng()} · memuat peta dari Google</span>
          </button>
        </div>
      </div>
    </section>

    <section class="section section--tight">
      <div class="shell">
        <div class="section-head">
          <div class="section-head__text">
            <p class="kicker">Pertanyaan</p>
            <h2 class="h2">Yang sering ditanyakan</h2>
          </div>
        </div>
        <div class="faq">
          ${D.faq.map((f) => `<details>
            <summary>${f.q}</summary>
            <p class="faq__answer">${f.a}</p>
          </details>`).join('')}
        </div>
      </div>
    </section>`;
  }

  function viewOrderPage() {
    if (!order.length) {
      return `<section class="section" style="padding-top:calc(var(--header-h) + 40px)">
        <div class="shell">
          <div class="empty-state">
            <h1 class="h2">Daftar pesanan kosong</h1>
            <p>Tambahkan gerabah dari koleksi, lalu kirim pesanannya lewat WhatsApp.</p>
            <a class="btn btn--primary" href="#/koleksi" style="margin-top:22px">Lihat koleksi</a>
          </div>
        </div>
      </section>`;
    }
    return `<section class="section" style="padding-top:calc(var(--header-h) + 40px)">
      <div class="shell" style="max-width:820px">
        <div class="section-head">
          <div class="section-head__text">
            <p class="kicker">Daftar pesanan</p>
            <h1 class="h2">Periksa sebelum dikirim</h1>
          </div>
        </div>
        <div id="order-page-lines">
          ${order.map(orderRow).join('')}
        </div>
        <div style="margin-top:26px">
          ${orderSummary()}
          <a class="btn btn--clay btn--block" href="${waLink(orderMessage())}" target="_blank" rel="noopener">
            ${icon('wa')} Kirim pesanan via WhatsApp
          </a>
          <p class="muted" style="font-size:0.76rem;margin-top:12px;text-align:center">
            Pembayaran dan ongkir dikonfirmasi lewat WhatsApp.
          </p>
        </div>
      </div>
    </section>`;
  }

  function orderRow(line) {
    const p = bySlug.get(line.slug);
    return `<div class="order-item" data-line="${p.slug}">
      <div class="order-item__thumb">${shot(p, '', 'loading="lazy" decoding="async"', '')}</div>
      <div>
        <p class="order-item__name"><a href="#/produk/${p.slug}">${p.name}</a></p>
        <p class="order-item__meta">${money(p.price)} × ${line.qty}</p>
      </div>
      <div class="order-item__side">
        <div class="qty-inline" role="group" aria-label="Jumlah ${p.name}">
          <button type="button" data-qty="${p.slug}" data-delta="-1" aria-label="Kurangi ${p.name}">−</button>
          <span>${line.qty}</span>
          <button type="button" data-qty="${p.slug}" data-delta="1" aria-label="Tambah ${p.name}">+</button>
        </div>
        <button class="muted" data-remove="${p.slug}" style="font-size:0.72rem;text-decoration:underline">Hapus</button>
      </div>
    </div>`;
  }

  function orderSummary() {
    return `<div class="totals">
      <div><span>Jumlah barang</span><span class="num">${orderCount()}</span></div>
      <div class="grand"><span>Total</span><span class="num">${money(orderTotal())}</span></div>
    </div>`;
  }

  /* -------------------------------------------------------------- router -- */
  const routes = {
    home: { view: viewHome, title: () => `${S.name} — Gerabah Wanogara Kulon, Purbalingga` },
    koleksi: { view: viewCatalog, title: () => `Koleksi gerabah — ${S.name}` },
    produk: { title: (p) => `${p ? p.name : 'Produk'} — ${S.name}` },
    cerita: { view: viewStory, title: () => `Cerita studio — ${S.name}` },
    kunjungi: { view: viewVisit, title: () => `Kunjungi studio — ${S.name}` },
    pesanan: { view: viewOrderPage, title: () => `Daftar pesanan — ${S.name}` },
  };

  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, query] = raw.split('?');
    const params = new URLSearchParams(query || '');
    const parts = path.split('/').filter(Boolean);
    if (!parts.length) return { name: 'home', params };
    if (parts[0] === 'produk') return { name: 'produk', slug: parts[1], params };
    if (routes[parts[0]]) return { name: parts[0], params };
    return { name: 'home', params, notFound: true };
  }

  function render(opts) {
    const keepScroll = opts && opts.keepScroll;
    const route = parseHash();
    const view = $('#view');
    let html = '';
    let title = '';

    if (route.name === 'produk') {
      const p = bySlug.get(route.slug);
      if (p) {
        html = viewProduct(p);
        title = routes.produk.title(p);
      } else {
        html = viewNotFound();
        title = `Produk tidak ditemukan — ${S.name}`;
      }
    } else {
      const r = routes[route.name] || routes.home;
      html = r.view(route.params);
      title = r.title();
    }

    view.innerHTML = html;
    document.title = title;

    VESSEL.mount(view);

    /* every route gets a leaf band at the top of its first section, so the
       effect is not limited to the front page */
    const lead = view.querySelector('section');
    if (lead && !lead.querySelector('[data-leaves]')) {
      const layer = document.createElement('canvas');
      layer.className = 'leaves';
      layer.setAttribute('data-leaves', '');
      layer.setAttribute('data-leaves-density', '0.55');
      layer.setAttribute('aria-hidden', 'true');
      lead.insertBefore(layer, lead.firstChild);
      lead.classList.add('has-leaves');
    }
    if (window.LEAVES) LEAVES.mount(view);
    observeReveals();
    paintNav(route);
    paintOrderBadge();

    if (!keepScroll) window.scrollTo({ top: 0, behavior: 'auto' });
    $('#header').dataset.scrolled = String(window.scrollY > 8);
    $('#route-status').textContent = title;
  }

  function viewNotFound() {
    return `<section class="section" style="padding-top:calc(var(--header-h) + 40px)">
      <div class="shell">
        <div class="empty-state">
          <h1 class="h2">Produk tidak ditemukan</h1>
          <p>Barang ini mungkin sudah tidak diproduksi. Lihat koleksi yang tersedia.</p>
          <a class="btn btn--primary" href="#/koleksi" style="margin-top:22px">Lihat koleksi</a>
        </div>
      </div>
    </section>`;
  }

  function paintNav(route) {
    const key = route.name === 'produk' ? 'koleksi' : route.name;
    $$('[data-nav]').forEach((a) => {
      if (a.dataset.nav === key) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $$('.mobile-menu a[data-nav]').forEach((a) => {
      if (a.dataset.nav === key) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  /* ------------------------------------------------------------- events -- */
  function observeReveals() {
    const nodes = $$('[data-reveal]');
    const reveal = (n) => n.setAttribute('data-shown', 'true');

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      nodes.forEach(reveal);
      return;
    }

    document.documentElement.classList.add('js-reveal');

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            reveal(e.target);
            io.unobserve(e.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    nodes.forEach((n) => {
      if (n.getBoundingClientRect().top < window.innerHeight * 0.95) {
        requestAnimationFrame(() => reveal(n));
      } else {
        io.observe(n);
      }
    });

    // never leave content invisible if the observer misbehaves
    setTimeout(() => nodes.forEach(reveal), 2600);
  }

  /* --------------------------------------------------------- interactions -- */
  document.addEventListener('click', (e) => {
    const mapBtn = e.target.closest('[data-map]');
    if (mapBtn) {
      const frame = document.createElement('iframe');
      frame.src = S.mapEmbed;
      frame.title = `Peta lokasi ${S.name}`;
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer-when-downgrade';
      frame.setAttribute('allowfullscreen', '');
      mapBtn.replaceWith(frame);
      return;
    }

    const addBtn = e.target.closest('[data-add]');
    if (addBtn) {
      e.preventDefault();
      const qtySource = addBtn.dataset.qtySource;
      const qty = qtySource ? parseInt($(qtySource).textContent, 10) || 1 : 1;
      addToOrder(addBtn.dataset.add, qty);
      return;
    }

    const qtyBtn = e.target.closest('[data-qty]');
    if (qtyBtn) {
      const line = order.find((i) => i.slug === qtyBtn.dataset.qty);
      if (line) setQty(qtyBtn.dataset.qty, line.qty + Number(qtyBtn.dataset.delta));
      return;
    }

    const removeBtn = e.target.closest('[data-remove]');
    if (removeBtn) {
      removeLine(removeBtn.dataset.remove);
      return;
    }

    const step = e.target.closest('[data-step]');
    if (step) {
      const out = $('#qty');
      const next = Math.min(99, Math.max(1, parseInt(out.textContent, 10) + Number(step.dataset.step)));
      out.textContent = String(next);
      $$('[data-step]').forEach((b) => {
        b.disabled = (b.dataset.step === '-1' && next === 1) || (b.dataset.step === '1' && next === 99);
      });
      return;
    }

    const filter = e.target.closest('[data-filter]');
    if (filter) {
      const params = new URLSearchParams();
      if (filter.dataset.filter !== 'semua') params.set('kategori', filter.dataset.filter);
      const sort = $('#sort');
      if (sort && sort.value !== 'kurasi') params.set('urut', sort.value);
      const q = params.toString();
      location.hash = `#/koleksi${q ? '?' + q : ''}`;
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'sort') {
      const params = new URLSearchParams();
      const pressed = $('[data-filter][aria-pressed="true"]');
      if (pressed && pressed.dataset.filter !== 'semua') params.set('kategori', pressed.dataset.filter);
      if (e.target.value !== 'kurasi') params.set('urut', e.target.value);
      const q = params.toString();
      location.hash = `#/koleksi${q ? '?' + q : ''}`;
    }
  });

  /* ------------------------------------------------------------- overlay -- */
  const scrim = $('#scrim');

  function openOverlay(node) {
    node.dataset.open = 'true';
    node.removeAttribute('inert');
    scrim.dataset.open = 'true';
    document.body.style.overflow = 'hidden';
    lastFocus = document.activeElement;
    const focusable = node.querySelector('input, button, a[href], [tabindex]:not([tabindex="-1"])');
    if (focusable) setTimeout(() => focusable.focus(), 60);
  }

  function closeOverlay(node) {
    node.dataset.open = 'false';
    node.setAttribute('inert', '');
    scrim.dataset.open = 'false';
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  let lastFocus = null;

  const drawer = $('#order-drawer');
  const search = $('#search');
  const menu = $('#mobile-menu');

  function anyOpen() {
    return [drawer, search, menu].some((n) => n.dataset.open === 'true');
  }

  function closeAll() {
    [drawer, search, menu].forEach((n) => {
      if (n.dataset.open === 'true') closeOverlay(n);
    });
    $('#menu-toggle').setAttribute('aria-expanded', 'false');
  }

  function paintOrder() {
    const body = $('#order-body');
    const foot = $('#order-foot');
    if (!body) return;

    if (!order.length) {
      body.innerHTML = `<div style="padding:48px 0;text-align:center">
        <p class="h3" style="margin-bottom:8px">Belum ada barang</p>
        <p class="muted" style="font-size:0.86rem">Tambahkan gerabah dari koleksi untuk mulai menyusun pesanan.</p>
        <a class="btn btn--ghost btn--sm" href="#/koleksi" style="margin-top:18px">Lihat koleksi</a>
      </div>`;
      foot.innerHTML = '';
      return;
    }

    body.innerHTML = order.map(orderRow).join('');
    foot.innerHTML = `${orderSummary()}
      <a class="btn btn--clay btn--block" href="${waLink(orderMessage())}" target="_blank" rel="noopener">
        ${icon('wa')} Kirim via WhatsApp
      </a>
      <a class="btn btn--ghost btn--block" href="#/pesanan" style="margin-top:8px" data-close-overlays>Lihat halaman pesanan</a>`;
    VESSEL.mount(body);
  }

  $('#order-open').addEventListener('click', () => {
    paintOrder();
    openOverlay(drawer);
  });

  $('#order-close').addEventListener('click', () => closeOverlay(drawer));

  $('#search-open').addEventListener('click', () => {
    openOverlay(search);
    $('#search-input').value = '';
    paintSearch('');
    setTimeout(() => $('#search-input').focus(), 80);
  });

  $('#search-close').addEventListener('click', () => closeOverlay(search));

  $('#menu-close').addEventListener('click', () => {
    closeOverlay(menu);
    $('#menu-toggle').setAttribute('aria-expanded', 'false');
    $('#menu-toggle').focus();
  });

  $('#menu-toggle').addEventListener('click', () => {
    const open = menu.dataset.open === 'true';
    if (open) {
      closeOverlay(menu);
      $('#menu-toggle').setAttribute('aria-expanded', 'false');
    } else {
      openOverlay(menu);
      $('#menu-toggle').setAttribute('aria-expanded', 'true');
    }
  });

  scrim.addEventListener('click', closeAll);

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-overlays]')) closeAll();
    const link = e.target.closest('.mobile-menu a, .drawer a[href^="#"], .dialog a[href^="#"]');
    if (link) closeAll();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && anyOpen()) {
      closeAll();
      return;
    }
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      $('#search-open').click();
      return;
    }
    if (e.key === '/' && !anyOpen() && !/input|textarea|select/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      $('#search-open').click();
      return;
    }
    if (e.key === 'Tab' && anyOpen()) {
      const node = [drawer, search, menu].find((n) => n.dataset.open === 'true');
      trapFocus(node, e);
    }
    if (anyOpen() && $('#search').dataset.open === 'true') {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        moveSearchActive(e.key === 'ArrowDown' ? 1 : -1);
      }
      if (e.key === 'Enter') {
        const active = $('.search__item[data-active="true"]');
        if (active) {
          e.preventDefault();
          active.click();
        }
      }
    }
  });

  function trapFocus(node, e) {
    const items = $$('a[href], button:not([disabled]), input, select, textarea', node).filter(
      (el) => el.offsetParent !== null
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* -------------------------------------------------------------- search -- */
  const esc = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function paintSearch(query) {
    const q = query.trim().toLowerCase();
    const results = q
      ? D.products.filter((p) =>
          [p.name, catLabel(p.category), p.desc, p.size].join(' ').toLowerCase().includes(q)
        )
      : D.products.slice(0, 6);

    const host = $('#search-results');
    if (!results.length) {
      host.innerHTML = `<p class="search__empty">Tidak ada hasil untuk “${esc(query)}”.<br>Coba kata lain seperti “kendi” atau “mangkuk”.</p>`;
      return;
    }
    host.innerHTML = results
      .map(
        (p, i) => `<a class="search__item" href="#/produk/${p.slug}" data-index="${i}" data-active="${i === 0}">
          <span class="search__thumb">${shot(p, '', 'loading="lazy" decoding="async"', '')}</span>
          <span>
            <span class="search__name">${p.name}</span><br>
            <span class="search__cat">${catLabel(p.category)} · ${p.size}</span>
          </span>
          <span class="search__price">${money(p.price)}</span>
        </a>`
      )
      .join('');
    VESSEL.mount(host);
  }

  function moveSearchActive(dir) {
    const items = $$('.search__item');
    if (!items.length) return;
    const current = items.findIndex((i) => i.dataset.active === 'true');
    const next = (current + dir + items.length) % items.length;
    items.forEach((i, n) => (i.dataset.active = String(n === next)));
    items[next].scrollIntoView({ block: 'nearest' });
  }

  $('#search-input').addEventListener('input', (e) => paintSearch(e.target.value));

  /* ---------------------------------------------------------------- form -- */
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'order-form') return;
    e.preventDefault();
    const form = e.target;
    const name = form.name.value.trim();
    const phone = form.phone.value.trim();
    const product = form.product.value;
    const qty = Math.max(1, Math.min(99, parseInt(form.qty.value, 10) || 1));
    const note = form.note.value.trim();
    let ok = true;

    ok = setError(form.name, 'e-name', name.length < 2 ? 'Tulis nama Anda.' : '') && ok;
    const digits = phone.replace(/[^\d]/g, '');
    ok = setError(form.phone, 'e-phone', digits.length < 9 || digits.length > 15 ? 'Nomor WhatsApp belum benar.' : '') && ok;
    ok = setError(form.product, 'e-product', !product ? 'Pilih produk dulu.' : '') && ok;

    if (!ok) return;

    const chosen = product === 'custom' ? null : bySlug.get(product);
    const lines = [
      `Halo ${S.name}, saya mau pesan:`,
      '',
      chosen ? `• ${chosen.name} — ${qty} × ${money(chosen.price)} = ${money(chosen.price * qty)}` : `• Pesanan khusus (${qty} pcs)`,
      '',
      `Nama: ${name}`,
      `WhatsApp: ${phone}`,
      note ? `Catatan: ${note}` : '',
    ].filter(Boolean);

    window.open(waLink(lines.join('\n')), '_blank', 'noopener');
    toast('Pesan WhatsApp disiapkan');
  });

  function setError(field, errorId, message) {
    const box = document.getElementById(errorId);
    if (box) box.textContent = message;
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    return !message;
  }

  /* --------------------------------------------------------------- boot -- */
  window.addEventListener('hashchange', render);

  window.addEventListener(
    'scroll',
    () => {
      $('#header').dataset.scrolled = String(window.scrollY > 8);
    },
    { passive: true }
  );

  render();
  paintOrderBadge();
})();
