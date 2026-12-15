/* Parametric earthenware renders.
   Every vessel comes from one shape definition (radius over height) and is lit
   in code: each horizontal band gets a normal from the local radius and slope,
   so the highlight travels around the form the way it does on a real thrown
   pot. Grain, contact shadow, and a warm bounce finish the studio look. */
window.VESSEL = (function () {
  const CX = 120;
  const GROUND = 268;
  const BANDS = 30;
  let uid = 0;

  const TONES = {
    clay: { light: '#DC8B57', mid: '#B1572A', dark: '#7B3517', deep: '#4A1D09' },
    buff: { light: '#ECD8B4', mid: '#CEAD7B', dark: '#967241', deep: '#5E4523' },
    ochre: { light: '#E1AF6F', mid: '#BE7E37', dark: '#865116', deep: '#58360B' },
    ash: { light: '#C7BCB1', mid: '#988B7F', dark: '#665C53', deep: '#403931' },
    dark: { light: '#7F6451', mid: '#4F3B2D', dark: '#2C2018', deep: '#160F0A' },
    sage: { light: '#C2C1A9', mid: '#97967E', dark: '#666554', deep: '#3E3E36' },
  };

  const KEY = normalize([-0.55, -0.46, 0.78]);
  const HALF = normalize([KEY[0], KEY[1], KEY[2] + 1]);

  /* ---------- small numeric helpers ---------- */

  function normalize(v) {
    const n = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / n, v[1] / n, v[2] / n];
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function toHex(c) {
    return `#${c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`;
  }

  function mix(a, b, t) {
    const [x, y, z] = rgb(a);
    const [p, q, r] = rgb(b);
    return toHex([x + (p - x) * t, y + (q - y) * t, z + (r - z) * t]);
  }

  function shade(hex, amount) {
    return toHex(rgb(hex).map((v) => v + amount));
  }

  function hashSeed(text) {
    let h = 0;
    for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 9973;
    return h % 97;
  }

  /* ---------- profile sampling ---------- */

  function radiusAt(profile, t) {
    for (let i = 1; i < profile.length; i++) {
      const [t0, r0] = profile[i - 1];
      const [t1, r1] = profile[i];
      if (t <= t1) return r0 + ((r1 - r0) * (t - t0)) / (t1 - t0 || 1);
    }
    return profile[profile.length - 1][1];
  }

  /* Catmull-Rom through the control points keeps bellies round instead of
     faceted where the profile turns sharply. */
  function smoothRadius(profile, t) {
    const n = profile.length;
    if (t <= 0) return profile[0][1];
    if (t >= 1) return profile[n - 1][1];
    let i = 0;
    while (i < n - 2 && t > profile[i + 1][0]) i++;
    const [t0, r0] = profile[i];
    const [t1, r1] = profile[i + 1];
    const s = (t - t0) / (t1 - t0 || 1);
    const p0 = profile[Math.max(0, i - 1)][1];
    const p3 = profile[Math.min(n - 1, i + 2)][1];
    const s2 = s * s;
    const s3 = s2 * s;
    const r =
      0.5 *
      (2 * r0 + (-p0 + r1) * s + (2 * p0 - 5 * r0 + 4 * r1 - p3) * s2 + (-p0 + 3 * r0 - 3 * r1 + p3) * s3);
    return clamp(r, 2, 140);
  }

  /* A hand-thrown wall is never perfectly even; a smooth wobble keeps the
     silhouettes from looking machine-turned. */
  function wobble(seed, k) {
    return Math.sin(k * 6.1 + seed) * 0.62 + Math.sin(k * 15.7 + seed * 1.9) * 0.38;
  }

  function sampleBody(shape, seed) {
    const { yTop, yBot, profile } = shape;
    const span = yBot - yTop;
    const pts = [];
    for (let i = 0; i <= BANDS; i++) {
      const k = i / BANDS;
      const r = smoothRadius(profile, k) * (1 + wobble(seed, k) * 0.013);
      pts.push({ k, y: yTop + k * span, r });
    }
    return pts;
  }

  function silhouettePath(pts) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    const d = [`M ${CX + first.r} ${first.y}`];
    for (let i = 1; i < pts.length; i++) d.push(`L ${CX + pts[i].r} ${pts[i].y}`);
    d.push(`A ${last.r} ${last.r * 0.26} 0 0 1 ${CX - last.r} ${last.y}`);
    for (let i = pts.length - 2; i >= 0; i--) d.push(`L ${CX - pts[i].r} ${pts[i].y}`);
    d.push(`A ${first.r} ${first.r * 0.3} 0 0 1 ${CX + first.r} ${first.y}`);
    return d.join(' ') + ' Z';
  }

  /* ---------- lighting ---------- */

  /* Colour for one point across the width: u runs -1 (left edge) to 1 (right
     edge), slope is dr/dy at that height. */
  function surfaceColor(tone, u, slope, seed) {
    const nz = Math.sqrt(Math.max(0.0016, 1 - u * u));
    const n = normalize([u, clamp(-slope, -1.1, 1.1), nz]);
    const ndl = Math.max(0, n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]);
    const lambert = Math.pow(ndl, 0.92);

    // light wraps a little, so the shadow side keeps some colour
    let colour = mix(tone.deep, tone.light, clamp(0.1 + 0.8 * lambert, 0, 1));

    // surfaces turning away from the viewer darken at the silhouette
    colour = shade(colour, -Math.pow(Math.abs(u), 3.2) * 56);

    // satin specular, the kind burnished clay gives back
    const ndh = Math.max(0, n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]);
    const spec = Math.pow(ndh, 26) * 0.38;
    if (spec > 0.004) colour = mix(colour, '#FFF6E7', spec);

    // uneven firing: slow drift across the surface
    return shade(colour, Math.sin(seed + u * 2.1) * 9);
  }

  function bandGradient(id, tone, slope, seed) {
    const us = [-1, -0.82, -0.6, -0.36, -0.12, 0.14, 0.4, 0.66, 0.86, 1];
    const stops = us
      .map((u) => `<stop offset="${((u + 1) / 2).toFixed(3)}" stop-color="${surfaceColor(tone, u, slope, seed)}"/>`)
      .join('');
    return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">${stops}</linearGradient>`;
  }

  /* ---------- pieces ---------- */

  const handle = (d, w, fill) =>
    `<path d="${d}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;

  function spout(fill, tone, x, y, angle, len, wb, wt) {
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <path d="M0 ${-wb / 2} Q ${len * 0.55} ${-wt / 2 - 1} ${len} ${-wt / 2}
               L ${len} ${wt / 2} Q ${len * 0.55} ${wt / 2 + 1} 0 ${wb / 2} Z" fill="${fill}"/>
      <path d="M0 ${-wb / 2} Q ${len * 0.55} ${-wt / 2 - 1} ${len} ${-wt / 2}"
            fill="none" stroke="rgba(255,246,231,.45)" stroke-width="1.4"/>
      <ellipse cx="${len - 1.5}" cy="0" rx="3" ry="${wt / 2 - 0.5}" fill="${tone.deep}" opacity=".92"/>
    </g>`;
  }

  /* mouth: 'cavity' looks into a narrow opening, 'surface' onto a wide inner face */
  const SHAPES = {
    kendi: {
      yTop: 34, yBot: 250, mouth: 'cavity',
      profile: [[0, 10], [0.03, 11], [0.07, 8], [0.13, 9], [0.24, 24], [0.36, 45], [0.52, 55], [0.7, 51], [0.86, 40], [1, 33]],
      extras: (t, fill, tone) => ({
        front: spout(fill, tone, CX + 33, t(0.42), -42, 40, 15, 9),
      }),
    },
    poci: {
      yTop: 114, yBot: 250, mouth: 'cavity',
      profile: [[0, 33], [0.1, 47], [0.4, 58], [0.7, 52], [0.9, 40], [1, 36]],
      extras: (t, fill, tone) => ({
        behind: handle(`M ${CX + 44} ${t(0.2)} C ${CX + 78} ${t(0.28)} ${CX + 76} ${t(0.6)} ${CX + 40} ${t(0.68)}`, 10, fill),
        front: spout(fill, tone, CX - 44, t(0.26), 208, 26, 11, 7),
        lid: `<path d="M ${CX - 35} 112 Q ${CX} 84 ${CX + 35} 112 Z" fill="${fill}"/>
              <ellipse cx="${CX}" cy="112" rx="35" ry="10" fill="${fill}"/>
              <ellipse cx="${CX}" cy="112" rx="35" ry="10" fill="none" stroke="rgba(0,0,0,.18)"/>
              <ellipse cx="${CX}" cy="94" rx="6" ry="5.5" fill="${fill}"/>`,
      }),
    },
    teko: {
      yTop: 70, yBot: 250, mouth: 'cavity',
      profile: [[0, 19], [0.05, 17], [0.13, 27], [0.32, 42], [0.6, 52], [0.85, 44], [1, 39]],
      extras: (t, fill, tone) => ({
        behind: handle(`M ${CX + 44} ${t(0.14)} C ${CX + 84} ${t(0.22)} ${CX + 82} ${t(0.58)} ${CX + 40} ${t(0.7)}`, 10, fill),
        front: spout(fill, tone, CX - 24, t(0.2), 210, 42, 15, 9),
      }),
    },
    guci: {
      yTop: 96, yBot: 252, mouth: 'cavity',
      profile: [[0, 30], [0.1, 48], [0.3, 64], [0.55, 69], [0.78, 57], [0.93, 44], [1, 40]],
      extras: (t, fill) => ({
        lid: `<path d="M ${CX - 33} 94 Q ${CX} 68 ${CX + 33} 94 Z" fill="${fill}"/>
              <ellipse cx="${CX}" cy="94" rx="33" ry="10" fill="${fill}"/>
              <ellipse cx="${CX}" cy="94" rx="33" ry="10" fill="none" stroke="rgba(0,0,0,.18)"/>
              <ellipse cx="${CX}" cy="77" rx="7" ry="6" fill="${fill}"/>`,
      }),
    },
    mangkuk: {
      yTop: 150, yBot: 234, mouth: 'surface',
      profile: [[0, 78], [0.22, 72], [0.5, 60], [0.74, 43], [0.9, 27], [1, 19]],
      extras: () => ({}),
    },
    piring: {
      yTop: 198, yBot: 226, mouth: 'surface',
      profile: [[0, 94], [0.18, 90], [0.45, 76], [0.75, 56], [1, 48]],
      extras: () => ({}),
    },
    cangkir: {
      yTop: 152, yBot: 234, mouth: 'cavity',
      profile: [[0, 39], [0.28, 36], [0.7, 30], [1, 28]],
      extras: (t, fill) => ({
        behind: handle(`M ${CX + 30} ${t(0.16)} C ${CX + 62} ${t(0.22)} ${CX + 60} ${t(0.62)} ${CX + 26} ${t(0.72)}`, 7, fill),
      }),
    },
    kuali: {
      yTop: 156, yBot: 220, mouth: 'cavity',
      profile: [[0, 76], [0.34, 70], [0.76, 46], [1, 40]],
      extras: (t, fill) => ({
        behind:
          handle(`M ${CX - 72} ${t(0.04)} q -17 -9 -23 5`, 6, fill) +
          handle(`M ${CX + 72} ${t(0.04)} q 17 -9 23 5`, 6, fill),
      }),
    },
    vas: {
      yTop: 44, yBot: 250, mouth: 'cavity',
      profile: [[0, 11], [0.05, 12], [0.1, 10], [0.2, 14], [0.33, 26], [0.48, 38], [0.62, 42], [0.76, 36], [0.88, 28], [1, 25]],
      extras: () => ({}),
    },
    pasu: {
      yTop: 118, yBot: 250, mouth: 'surface',
      profile: [[0, 66], [0.06, 70], [0.16, 66], [0.42, 57], [0.74, 47], [1, 42]],
      extras: (t, fill) => ({
        front: `<path d="M ${CX - 68} 122 Q ${CX} 141 ${CX + 68} 122 L ${CX + 68} 129 Q ${CX} 148 ${CX - 68} 129 Z" fill="${fill}" opacity=".92"/>`,
      }),
    },
    celengan: { custom: true },
    cobek: {
      yTop: 180, yBot: 238, mouth: 'surface',
      profile: [[0, 80], [0.32, 71], [0.7, 45], [1, 39]],
      extras: (t, fill, tone) => ({
        front: `<path d="M ${CX - 26} 222 L ${CX + 52} 152" stroke="${fill}" stroke-width="17" stroke-linecap="round" fill="none"/>
                <path d="M ${CX - 26} 222 L ${CX + 52} 152" stroke="rgba(255,246,231,.4)" stroke-width="4" stroke-linecap="round" fill="none"/>
                <ellipse cx="${CX + 52}" cy="152" rx="8.5" ry="4.5" fill="${tone.light}" opacity=".55"/>`,
      }),
    },
  };

  /* ---------- shared defs ---------- */

  function defs(id, tone, seed) {
    return `<defs>
    <linearGradient id="${id}flat" x1="0" y1="0" x2="1" y2=".25">
      <stop offset="0" stop-color="${mix(tone.mid, tone.light, 0.35)}"/>
      <stop offset=".24" stop-color="${mix(tone.mid, tone.light, 0.62)}"/>
      <stop offset=".62" stop-color="${tone.mid}"/>
      <stop offset=".88" stop-color="${tone.dark}"/>
      <stop offset="1" stop-color="${shade(tone.deep, -6)}"/>
    </linearGradient>

    <radialGradient id="${id}ball" cx=".36" cy=".3" r=".82">
      <stop offset="0" stop-color="${tone.light}"/><stop offset=".5" stop-color="${tone.mid}"/>
      <stop offset=".86" stop-color="${tone.dark}"/><stop offset="1" stop-color="${shade(tone.deep, -8)}"/>
    </radialGradient>

    <radialGradient id="${id}shadow">
      <stop offset="0" stop-color="#42230F" stop-opacity=".34"/>
      <stop offset=".55" stop-color="#42230F" stop-opacity=".14"/>
      <stop offset="1" stop-color="#42230F" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="${id}core">
      <stop offset="0" stop-color="#33190A" stop-opacity=".5"/>
      <stop offset="1" stop-color="#33190A" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="${id}inner" cx=".42" cy=".22" r=".92">
      <stop offset="0" stop-color="${shade(tone.mid, -30)}"/>
      <stop offset=".7" stop-color="${shade(tone.dark, -26)}"/>
      <stop offset="1" stop-color="${shade(tone.deep, -18)}"/>
    </radialGradient>

    <radialGradient id="${id}face" cx=".46" cy=".12" r=".98">
      <stop offset="0" stop-color="${shade(tone.light, -6)}"/>
      <stop offset=".62" stop-color="${shade(tone.mid, -6)}"/>
      <stop offset="1" stop-color="${shade(tone.mid, -30)}"/>
    </radialGradient>

    <linearGradient id="${id}bounce" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="${tone.light}" stop-opacity=".18"/>
      <stop offset=".35" stop-color="${tone.light}" stop-opacity="0"/>
    </linearGradient>

    <radialGradient id="${id}base" cx=".42" cy=".1" r=".95">
      <stop offset="0" stop-color="${shade(tone.dark, 6)}"/>
      <stop offset="1" stop-color="${shade(tone.deep, -12)}"/>
    </radialGradient>

    <linearGradient id="${id}soil" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".18"/>
    </linearGradient>

    <filter id="${id}grain" x="-8%" y="-8%" width="116%" height="116%">
      <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="3" seed="${seed}" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
  </defs>`;
  }

  function mouthSVG(kind, tone, rTop, yTop, id) {
    const ry = rTop * 0.29;
    if (kind === 'surface') {
      return `<ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="url(#${id}face)"/>
        <path d="M ${CX - rTop * 0.92} ${yTop + ry * 0.1} A ${rTop * 0.92} ${ry * 0.86} 0 0 0 ${CX + rTop * 0.92} ${yTop + ry * 0.1} Z"
              fill="${shade(tone.deep, -4)}" opacity=".26"/>
        <ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="none" stroke="${shade(tone.deep, 6)}" stroke-opacity=".5"/>
        <path d="M ${CX - rTop * 0.94} ${yTop + ry * 0.34} A ${rTop * 0.94} ${ry * 0.62} 0 0 0 ${CX + rTop * 0.94} ${yTop + ry * 0.34}"
              fill="none" stroke="rgba(60,30,12,.28)" stroke-width="1.4"/>
        <path d="M ${CX - rTop * 0.93} ${yTop + 0.4} A ${rTop * 0.93} ${ry * 0.9} 0 0 0 ${CX + rTop * 0.93} ${yTop + 0.4}"
              fill="none" stroke="rgba(255,248,238,.42)" stroke-width="1.2"/>`;
    }
    return `<ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="${tone.mid}"/>
      <ellipse cx="${CX}" cy="${yTop + 0.6}" rx="${rTop * 0.9}" ry="${ry * 0.84}" fill="url(#${id}inner)"/>
      <ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="none" stroke="${shade(tone.deep, 6)}" stroke-opacity=".5"/>
      <path d="M ${CX - rTop * 0.97} ${yTop + 0.6} A ${rTop * 0.97} ${ry * 0.92} 0 0 0 ${CX + rTop * 0.97} ${yTop + 0.6}"
            fill="none" stroke="rgba(255,248,238,.5)" stroke-width="1.4"/>
      <path d="M ${CX - rTop * 0.95} ${yTop - 0.4} A ${rTop * 0.95} ${ry * 0.88} 0 0 1 ${CX + rTop * 0.95} ${yTop - 0.4}"
            fill="none" stroke="rgba(255,248,238,.16)" stroke-width="1"/>`;
  }

  /* ---------- custom forms ---------- */

  function celengan(tone, fill, id) {
    return `<ellipse cx="${CX}" cy="238" rx="74" ry="11" fill="url(#${id}shadow)"/>
      <ellipse cx="${CX}" cy="235" rx="46" ry="6" fill="url(#${id}core)"/>
      <rect x="${CX - 44}" y="208" width="17" height="26" rx="7" fill="${shade(tone.dark, -18)}"/>
      <rect x="${CX + 27}" y="208" width="17" height="26" rx="7" fill="${shade(tone.dark, -18)}"/>
      <path d="M ${CX - 30} 156 q 4 -24 24 -19 q -6 14 -24 19 z" fill="${fill}"/>
      <ellipse cx="${CX}" cy="192" rx="62" ry="44" fill="url(#${id}ball)"/>
      <ellipse cx="${CX + 58}" cy="196" rx="19" ry="15" fill="${fill}"/>
      <ellipse cx="${CX + 68}" cy="195" rx="4" ry="6" fill="${tone.deep}" opacity=".85"/>
      <ellipse cx="${CX - 26}" cy="176" rx="13" ry="7" fill="rgba(255,246,231,.3)"/>
      <rect x="${CX - 15}" y="151" width="30" height="6" rx="3" fill="${tone.deep}"/>
      <ellipse cx="${CX + 58}" cy="196" rx="19" ry="15" fill="none" stroke="rgba(0,0,0,.16)"/>`;
  }

  /* ---------- main render ---------- */

  function render(shapeName, toneName, label) {
    const shape = SHAPES[shapeName] || SHAPES.mangkuk;
    const tone = TONES[toneName] || TONES.clay;
    const id = `v${++uid}`;
    const seed = hashSeed(shapeName + toneName);
    const aria = label || 'Ilustrasi gerabah';
    const fill = `url(#${id}flat)`;

    if (shape.custom) {
      return `<svg viewBox="0 0 240 300" class="vessel" role="img" aria-label="${aria}">
  ${defs(id, tone, seed)}${celengan(tone, fill, id)}</svg>`;
    }

    const { yTop, yBot, profile, mouth } = shape;
    const span = yBot - yTop;
    const t = (k) => yTop + span * k;
    const rTop = profile[0][1];
    const rBase = profile[profile.length - 1][1];
    const extras = shape.extras ? shape.extras(t, fill, tone) : {};
    const pts = sampleBody(shape, seed);
    const body = silhouettePath(pts);

    // one lit band per slice, so the highlight follows the taper
    let bands = '';
    let grads = '';
    const seen = new Map();
    for (let i = 0; i < BANDS; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const slope = (b.r - a.r) / (b.y - a.y || 1);
      const key = `${a.r.toFixed(1)}|${slope.toFixed(2)}`;
      let gid = seen.get(key);
      if (!gid) {
        gid = `${id}b${seen.size}`;
        seen.set(key, gid);
        grads += bandGradient(gid, tone, slope, seed + i * 0.37);
      }
      const y0 = i === 0 ? a.y : a.y - 0.4;
      const y1 = i === BANDS - 1 ? b.y : b.y + 0.4;
      bands += `<path d="M ${CX - a.r} ${y0} L ${CX + a.r} ${y0} L ${CX + b.r} ${y1} L ${CX - b.r} ${y1} Z" fill="url(#${gid})"/>`;
    }

    const rings =
      mouth === 'cavity'
        ? [0.2, 0.36, 0.52, 0.68, 0.84]
            .map((k) => {
              const r = radiusAt(profile, k);
              return `<ellipse cx="${CX}" cy="${t(k)}" rx="${r * 0.97}" ry="${r * 0.15}" fill="none" stroke="${shade(tone.deep, 10)}" stroke-width="1" opacity=".14"/>`;
            })
            .join('')
        : '';

    return `<svg viewBox="0 0 240 300" class="vessel" role="img" aria-label="${aria}">
  ${defs(id, tone, seed)}
  <defs>${grads}</defs>
  <clipPath id="${id}c"><path d="${body}"/></clipPath>

  <ellipse cx="${CX + rBase * 0.3}" cy="${yBot + 4}" rx="${rBase * 1.62}" ry="${Math.max(8, rBase * 0.22)}" fill="url(#${id}shadow)"/>
  <ellipse cx="${CX}" cy="${yBot + 1}" rx="${rBase * 0.9}" ry="${Math.max(4, rBase * 0.1)}" fill="url(#${id}core)"/>

  ${extras.behind || ''}
  <ellipse cx="${CX}" cy="${yBot}" rx="${rBase}" ry="${rBase * 0.26}" fill="url(#${id}base)"/>
  <g>${bands}</g>
  <g clip-path="url(#${id}c)">
    ${rings}
    <rect x="${CX - 90}" y="${yTop - 10}" width="180" height="${span + 26}" fill="url(#${id}bounce)"/>
    <rect x="${CX - 90}" y="${yTop - 10}" width="180" height="${span + 26}" fill="url(#${id}soil)"/>
    <rect x="${CX - 90}" y="${yTop - 10}" width="180" height="${span + 26}" filter="url(#${id}grain)" opacity=".24" style="mix-blend-mode:overlay"/>
  </g>
  ${extras.lid ? '' : mouthSVG(mouth, tone, rTop, yTop, id)}
  ${extras.front || ''}
  ${extras.lid || ''}
</svg>`;
  }

  function mount(root) {
    (root || document).querySelectorAll('[data-vessel]').forEach((node) => {
      if (node.dataset.mounted) return;
      node.innerHTML = render(node.dataset.vessel, node.dataset.tone || 'clay', node.dataset.label);
      node.dataset.mounted = '1';
    });
  }

  return { render, mount, SHAPES, TONES };
})();
