/* Parametric earthenware renders.
   Every vessel comes from one shape definition (radius over height) and is lit
   in code: each horizontal band gets a normal from the local radius and slope,
   so the highlight travels around the form the way it does on a real thrown
   pot. Handles, spouts, lids, and mouths are shaded separately so they read as
   the same material rather than as stickers on top of the body. */
window.VESSEL = (function () {
  const CX = 120;
  const BANDS = 36;
  const frameCache = Object.create(null);
  let uid = 0;

  const TONES = {
    clay: { light: '#D9844F', mid: '#AE5528', dark: '#78330F', deep: '#471C08' },
    buff: { light: '#E0C495', mid: '#BE9A63', dark: '#85612F', deep: '#523A18' },
    ochre: { light: '#DCA96A', mid: '#B97A34', dark: '#824E14', deep: '#55340A' },
    ash: { light: '#C2B7AC', mid: '#94877B', dark: '#625850', deep: '#3E3730' },
    dark: { light: '#7B604D', mid: '#4C382B', dark: '#2A1E16', deep: '#150E09' },
    sage: { light: '#AFAD91', mid: '#86856C', dark: '#575648', deep: '#34342C' },
  };

  const KEY = normalize([-0.55, -0.46, 0.78]);
  const HALF = normalize([KEY[0], KEY[1], KEY[2] + 1]);

  /* ---------- numeric helpers ---------- */

  function normalize(v) {
    const n = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / n, v[1] / n, v[2] / n];
  }

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* The shaded body never shows tone.mid: it is a mix of deep and light. Parts
     (handles, spouts, lids) use this instead so they belong to the same surface. */
  const midtone = (t) => mix(t.deep, t.light, 0.52);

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
    const spec = Math.pow(ndh, 26) * 0.34;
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

  /* ---------- attached parts ---------- */

  /* Handles are tubes: a dark bed, a body, and a highlight nudged towards the
     key light. Works for any arc direction without a per-handle gradient. */
  function tube(d, w, tone, opts) {
    const o = opts || {};
    const dx = o.dx === undefined ? -w * 0.08 : o.dx;
    const dy = o.dy === undefined ? -w * 0.1 : o.dy;
    return `<path d="${d}" fill="none" stroke="${shade(tone.deep, 4)}" stroke-width="${w}" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="${mix(midtone(tone), tone.dark, 0.35)}" stroke-width="${w * 0.74}" stroke-linecap="round"
            transform="translate(${dx} ${dy})"/>
      <path d="${d}" fill="none" stroke="${mix(midtone(tone), tone.light, 0.62)}" stroke-width="${w * 0.28}"
            stroke-linecap="round" transform="translate(${dx * 1.8} ${dy * 1.8})" opacity=".85"/>`;
  }

  /* A spout is a tapered tube rotated out of the body wall, with a dark bore at
     the tip and an occlusion shadow where it leaves the wall. */
  function spout(tone, id, x, y, angle, len, wb, wt) {
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <ellipse cx="${wb * 0.42}" cy="0" rx="${wb * 0.78}" ry="${wb * 0.6}" fill="url(#${id}occl)" opacity=".55"/>
      <ellipse cx="1.5" cy="0" rx="${wb * 0.42}" ry="${wb * 0.5}" fill="url(#${id}tube)"/>
      <path d="M0 ${-wb / 2} Q ${len * 0.5} ${-wt / 2 - 1.5} ${len - 2} ${-wt / 2}
               L ${len - 2} ${wt / 2} Q ${len * 0.5} ${wt / 2 + 1.5} 0 ${wb / 2} Z" fill="url(#${id}tube)"/>
      <ellipse cx="${len - 2}" cy="0" rx="4" ry="${wt / 2 + 0.4}" fill="${shade(tone.mid, 8)}"
               stroke="${shade(tone.deep, 8)}" stroke-width=".9" stroke-opacity=".7"/>
      <ellipse cx="${len - 2}" cy="0" rx="2.4" ry="${Math.max(2, wt / 2 - 1.6)}" fill="${tone.deep}" opacity=".92"/>
    </g>`;
  }

  /* A lid is a disc with a slight dome, a visible thickness, and a knob. */
  function lid(cx, cy, rx, ry, thick, knob, tone, id) {
    return `<ellipse cx="${cx}" cy="${cy + ry * 0.9}" rx="${rx * 0.98}" ry="${ry * 0.62}" fill="url(#${id}occl)" opacity=".55"/>
      <path d="M ${cx - rx} ${cy} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy} L ${cx + rx} ${cy + thick} A ${rx} ${ry} 0 0 1 ${cx - rx} ${cy + thick} Z"
            fill="url(#${id}lidSide)"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id}lidTop)"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${shade(tone.deep, 10)}" stroke-opacity=".4" stroke-width="1"/>
      <ellipse cx="${cx}" cy="${cy - ry * 0.1}" rx="${rx * 0.26}" ry="${ry * 0.34}" fill="url(#${id}occl)" opacity=".5"/>
      <ellipse cx="${cx}" cy="${cy - ry * 0.28}" rx="${knob}" ry="${knob * 0.88}" fill="url(#${id}knob)"/>
      <ellipse cx="${cx}" cy="${cy - ry * 0.28}" rx="${knob}" ry="${knob * 0.88}" fill="none"
               stroke="${shade(tone.deep, 12)}" stroke-opacity=".35"/>`;
  }

  /* mouth: 'cavity' looks into a narrow opening, 'surface' onto a wide inner face */
  const SHAPES = {
    kendi: {
      yTop: 34, yBot: 250, mouth: 'cavity',
      profile: [[0, 11], [0.03, 12], [0.07, 8], [0.13, 9], [0.24, 24], [0.36, 45], [0.52, 55], [0.7, 51], [0.86, 40], [1, 33]],
      extras: (t, tone, id) => ({
        front: spout(tone, id, CX + 30, t(0.42), -38, 40, 14, 8),
      }),
    },
    poci: {
      yTop: 114, yBot: 250, mouth: 'cavity',
      profile: [[0, 33], [0.1, 47], [0.4, 58], [0.7, 52], [0.9, 40], [1, 36]],
      extras: (t, tone, id) => ({
        behind: tube(`M ${CX + 44} ${t(0.2)} C ${CX + 78} ${t(0.28)} ${CX + 76} ${t(0.6)} ${CX + 40} ${t(0.68)}`, 10, tone),
        front: spout(tone, id, CX - 44, t(0.26), 205, 26, 10, 7),
        lid: lid(CX, 112, 34, 9.5, 6, 6.5, tone, id),
      }),
    },
    teko: {
      yTop: 70, yBot: 250, mouth: 'cavity',
      profile: [[0, 19], [0.05, 17], [0.13, 27], [0.32, 42], [0.6, 52], [0.85, 44], [1, 39]],
      extras: (t, tone, id) => ({
        behind: tube(`M ${CX + 44} ${t(0.14)} C ${CX + 84} ${t(0.22)} ${CX + 82} ${t(0.58)} ${CX + 40} ${t(0.7)}`, 11, tone),
        front: spout(tone, id, CX - 22, t(0.19), 208, 40, 14, 8),
      }),
    },
    guci: {
      yTop: 96, yBot: 252, mouth: 'cavity',
      profile: [[0, 30], [0.1, 48], [0.3, 64], [0.55, 69], [0.78, 57], [0.93, 44], [1, 40]],
      extras: (t, tone, id) => ({
        lid: lid(CX, 94, 33, 9.5, 6, 6.5, tone, id),
      }),
    },
    mangkuk: {
      yTop: 150, yBot: 234, mouth: 'surface',
      profile: [[0, 78], [0.22, 72], [0.5, 60], [0.74, 43], [0.9, 27], [1, 19]],
      extras: () => ({}),
    },
    piring: {
      yTop: 188, yBot: 226, mouth: 'surface',
      profile: [[0, 94], [0.34, 90], [0.66, 78], [0.88, 60], [1, 54]],
      extras: () => ({}),
    },
    cangkir: {
      yTop: 152, yBot: 234, mouth: 'cavity',
      profile: [[0, 39], [0.28, 36], [0.7, 30], [1, 28]],
      extras: (t, tone) => ({
        behind: tube(`M ${CX + 30} ${t(0.16)} C ${CX + 62} ${t(0.22)} ${CX + 60} ${t(0.62)} ${CX + 26} ${t(0.72)}`, 7.5, tone),
      }),
    },
    kuali: {
      yTop: 156, yBot: 220, mouth: 'cavity',
      profile: [[0, 76], [0.34, 70], [0.76, 46], [1, 40]],
      extras: (t, tone) => ({
        behind:
          tube(`M ${CX - 72} ${t(0.06)} q -17 -9 -23 5`, 7, tone) +
          tube(`M ${CX + 72} ${t(0.06)} q 17 -9 23 5`, 7, tone),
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
      extras: () => ({}),
    },
    celengan: { custom: true },
    cobek: {
      yTop: 180, yBot: 238, mouth: 'surface',
      profile: [[0, 80], [0.32, 71], [0.7, 45], [1, 39]],
      extras: (t, tone, id) => ({
        front: `<g transform="rotate(-52 100 200)">
            ${tube('M 40 200 L 168 200', 15, tone, { dx: 0, dy: -2 })}
            <ellipse cx="168" cy="200" rx="5" ry="7.4" fill="${shade(tone.mid, 10)}" stroke="${shade(tone.deep, 8)}" stroke-opacity=".6"/>
          </g>`,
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

    <linearGradient id="${id}tube" x1="0" y1="0" x2=".15" y2="1">
      <stop offset="0" stop-color="${mix(midtone(tone), tone.light, 0.6)}"/>
      <stop offset=".26" stop-color="${mix(midtone(tone), tone.light, 0.22)}"/>
      <stop offset=".52" stop-color="${midtone(tone)}"/>
      <stop offset=".82" stop-color="${shade(tone.dark, -6)}"/>
      <stop offset="1" stop-color="${shade(tone.deep, -8)}"/>
    </linearGradient>

    <radialGradient id="${id}ball" cx=".36" cy=".3" r=".82">
      <stop offset="0" stop-color="${mix(midtone(tone), tone.light, 0.5)}"/>
      <stop offset=".42" stop-color="${midtone(tone)}"/>
      <stop offset=".82" stop-color="${tone.dark}"/>
      <stop offset="1" stop-color="${shade(tone.deep, -6)}"/>
    </radialGradient>

    <radialGradient id="${id}knob" cx=".34" cy=".28" r=".8">
      <stop offset="0" stop-color="${mix(midtone(tone), tone.light, 0.62)}"/>
      <stop offset=".55" stop-color="${midtone(tone)}"/>
      <stop offset="1" stop-color="${tone.dark}"/>
    </radialGradient>

    <linearGradient id="${id}lidSide" x1="0" y1="0" x2=".3" y2="1">
      <stop offset="0" stop-color="${mix(midtone(tone), tone.dark, 0.3)}"/>
      <stop offset=".65" stop-color="${shade(tone.dark, -6)}"/>
      <stop offset="1" stop-color="${shade(tone.deep, -4)}"/>
    </linearGradient>

    <radialGradient id="${id}lidTop" cx=".36" cy=".22" r=".92">
      <stop offset="0" stop-color="${mix(midtone(tone), tone.light, 0.38)}"/>
      <stop offset=".6" stop-color="${midtone(tone)}"/>
      <stop offset="1" stop-color="${shade(tone.dark, 6)}"/>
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

    <radialGradient id="${id}occl">
      <stop offset="0" stop-color="#2E1507" stop-opacity=".5"/>
      <stop offset="1" stop-color="#2E1507" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="${id}inner" cx=".44" cy=".24" r=".9">
      <stop offset="0" stop-color="${shade(tone.mid, -24)}"/>
      <stop offset=".58" stop-color="${shade(tone.dark, -18)}"/>
      <stop offset="1" stop-color="${shade(tone.deep, 2)}"/>
    </radialGradient>

    <radialGradient id="${id}face" cx=".4" cy=".14" r=".98">
      <stop offset="0" stop-color="${mix(tone.mid, tone.light, 0.32)}"/>
      <stop offset=".46" stop-color="${shade(tone.mid, -10)}"/>
      <stop offset=".82" stop-color="${shade(tone.dark, -6)}"/>
      <stop offset="1" stop-color="${shade(tone.deep, 6)}"/>
    </radialGradient>

    <radialGradient id="${id}rim" cx=".36" cy=".3" r=".9">
      <stop offset="0" stop-color="${mix(tone.mid, tone.light, 0.45)}"/>
      <stop offset=".6" stop-color="${tone.mid}"/>
      <stop offset="1" stop-color="${tone.dark}"/>
    </radialGradient>

    <radialGradient id="${id}bounce" cx=".5" cy="1" r=".8">
      <stop offset="0" stop-color="${tone.light}" stop-opacity=".16"/>
      <stop offset=".55" stop-color="${tone.light}" stop-opacity="0"/>
    </radialGradient>

    <linearGradient id="${id}soil" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".16"/>
    </linearGradient>

    <linearGradient id="${id}leg" x1="0" y1="0" x2="1" y2=".3">
      <stop offset="0" stop-color="${tone.mid}"/>
      <stop offset="1" stop-color="${shade(tone.dark, -10)}"/>
    </linearGradient>

    <radialGradient id="${id}spec">
      <stop offset="0" stop-color="#FFF8EC" stop-opacity=".55"/>
      <stop offset="1" stop-color="#FFF8EC" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="${id}base" cx=".42" cy=".1" r=".95">
      <stop offset="0" stop-color="${shade(tone.dark, 6)}"/>
      <stop offset="1" stop-color="${shade(tone.deep, -12)}"/>
    </radialGradient>

    <filter id="${id}grain" x="-8%" y="-8%" width="116%" height="116%">
      <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="3" seed="${seed}" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>

    <filter id="${id}throw" x="-8%" y="-8%" width="116%" height="116%">
      <feTurbulence type="fractalNoise" baseFrequency="0.006 1.5" numOctaves="2" seed="${seed + 11}" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
    </filter>
  </defs>`;
  }

  /* Rim + interior: a bowl shows the thickness of its lip before the inner face
     starts, so the two ellipses are not the same size. */
  function mouthSVG(kind, tone, rTop, yTop, id) {
    const ry = rTop * 0.29;
    if (kind === 'surface') {
      const ir = rTop * 0.885;
      return `<ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="url(#${id}rim)"/>
        <ellipse cx="${CX}" cy="${yTop + ry * 0.06}" rx="${ir}" ry="${ry * 0.88}" fill="url(#${id}face)"/>
        <ellipse cx="${CX}" cy="${yTop + ry * 0.06}" rx="${ir}" ry="${ry * 0.88}" fill="none"
                 stroke="${shade(tone.deep, 4)}" stroke-opacity=".35"/>
        <path d="M ${CX - ir} ${yTop + ry * 0.5} A ${ir} ${ry * 0.72} 0 0 0 ${CX + ir} ${yTop + ry * 0.5}"
              fill="none" stroke="${shade(tone.deep, -4)}" stroke-opacity=".22" stroke-width="2.4"/>
        <ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="none"
                 stroke="${shade(tone.deep, 8)}" stroke-opacity=".45"/>
        <path d="M ${CX - rTop * 0.96} ${yTop + 0.5} A ${rTop * 0.96} ${ry * 0.92} 0 0 0 ${CX + rTop * 0.96} ${yTop + 0.5}"
              fill="none" stroke="rgba(255,248,238,.38)" stroke-width="1.3"/>`;
    }
    const ir = rTop * 0.84;
    return `<ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="url(#${id}rim)"/>
      <ellipse cx="${CX}" cy="${yTop + ry * 0.1}" rx="${ir}" ry="${ry * 0.82}" fill="url(#${id}inner)"/>
      <ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="none"
               stroke="${shade(tone.deep, 6)}" stroke-opacity=".5"/>
      <path d="M ${CX - rTop * 0.96} ${yTop + 0.5} A ${rTop * 0.96} ${ry * 0.92} 0 0 0 ${CX + rTop * 0.96} ${yTop + 0.5}"
            fill="none" stroke="rgba(255,248,238,.42)" stroke-width="1.4"/>
      <path d="M ${CX - rTop * 0.94} ${yTop - 0.4} A ${rTop * 0.94} ${ry * 0.86} 0 0 1 ${CX + rTop * 0.94} ${yTop - 0.4}"
            fill="none" stroke="rgba(255,248,238,.14)" stroke-width="1"/>`;
  }

  /* ---------- custom forms ---------- */

  function celengan(tone, id, seed) {
    const bCx = 116;
    const bCy = 186;
    const rx = 64;
    const ry = 47;
    return `<clipPath id="${id}pig"><ellipse cx="${bCx}" cy="${bCy}" rx="${rx}" ry="${ry}"/></clipPath>
      <ellipse cx="${bCx + 8}" cy="241" rx="82" ry="12" fill="url(#${id}shadow)"/>
      <ellipse cx="${bCx + 6}" cy="237" rx="54" ry="7" fill="url(#${id}core)"/>
      <rect x="84" y="211" width="19" height="27" rx="8" fill="url(#${id}leg)"/>
      <rect x="130" y="211" width="19" height="27" rx="8" fill="url(#${id}leg)"/>
      <path d="M 96 152 q 5 -23 27 -17 q -8 13 -27 17 z" fill="url(#${id}ball)"/>
      <ellipse cx="${bCx}" cy="${bCy}" rx="${rx}" ry="${ry}" fill="url(#${id}ball)"/>
      <g clip-path="url(#${id}pig)">
        <ellipse cx="${bCx - 24}" cy="${bCy - 20}" rx="26" ry="15" fill="url(#${id}spec)" opacity=".7"/>
        <rect x="${bCx - 80}" y="${bCy - 60}" width="160" height="120"
              filter="url(#${id}grain)" opacity=".22" style="mix-blend-mode:overlay"/>
      </g>
      <ellipse cx="176" cy="192" rx="18" ry="15" fill="url(#${id}occl)" opacity=".8"/>
      <ellipse cx="180" cy="192" rx="18" ry="15" fill="url(#${id}ball)"/>
      <ellipse cx="186" cy="190" rx="4" ry="5.5" fill="${tone.deep}" opacity=".85"/>
      <ellipse cx="180" cy="192" rx="18" ry="15" fill="none" stroke="${shade(tone.deep, 10)}" stroke-opacity=".3"/>
      <rect x="99" y="145" width="34" height="6" rx="3" fill="${shade(tone.deep, -6)}"/>
      <rect x="100" y="146" width="32" height="1.6" rx="1" fill="rgba(255,248,238,.3)"/>`;
  }

  /* ---------- main render ---------- */

  function render(shapeName, toneName, label) {
    const shape = SHAPES[shapeName] || SHAPES.mangkuk;
    const tone = TONES[toneName] || TONES.clay;
    const id = `v${++uid}`;
    const seed = hashSeed(shapeName + toneName);
    const aria = label || 'Ilustrasi gerabah';

    if (shape.custom) {
      return `<svg viewBox="0 0 240 300" class="vessel" role="img" aria-label="${aria}">
  ${defs(id, tone, seed)}${celengan(tone, id, seed)}</svg>`;
    }

    const { yTop, yBot, profile, mouth } = shape;
    const span = yBot - yTop;
    const t = (k) => yTop + span * k;
    const rTop = profile[0][1];
    const rBase = profile[profile.length - 1][1];
    const extras = shape.extras ? shape.extras(t, tone, id) : {};
    const pts = sampleBody(shape, seed);
    const body = silhouettePath(pts);

    // one lit band per slice, so the highlight follows the taper
    let bands = '';
    let grads = '';
    const seen = new Map();
    for (let i = 0; i < BANDS; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const lo = pts[Math.max(0, i - 1)];
      const hi = pts[Math.min(BANDS, i + 2)];
      const slope = (hi.r - lo.r) / (hi.y - lo.y || 1);
      const key = `${a.r.toFixed(1)}|${slope.toFixed(2)}`;
      let gid = seen.get(key);
      if (!gid) {
        gid = `${id}b${seen.size}`;
        seen.set(key, gid);
        grads += bandGradient(gid, tone, slope, seed + i * 0.37);
      }
      // bands overlap by half a pixel so antialiased edges cannot show a hairline
      const y0 = i === 0 ? a.y : a.y - 0.3;
      const y1 = i === BANDS - 1 ? b.y : b.y + 0.3;
      bands += `<path d="M ${CX - a.r} ${y0} L ${CX + a.r} ${y0} L ${CX + b.r} ${y1} L ${CX - b.r} ${y1} Z" fill="url(#${gid})"/>`;
    }

    const maxR = Math.max(...profile.map((p) => p[1]));
    const overlayX = CX - maxR - 4;
    const overlayW = maxR * 2 + 8;

    const overlay = `x="${overlayX}" y="${yTop - 4}" width="${overlayW}" height="${span + 12}"`;

    return `<svg viewBox="0 0 240 300" class="vessel" role="img" aria-label="${aria}">
  ${defs(id, tone, seed)}
  <defs>${grads}</defs>
  <clipPath id="${id}c"><path d="${body}"/></clipPath>

  <ellipse cx="${CX + rBase * 0.3}" cy="${yBot + 4}" rx="${rBase * 1.62}" ry="${Math.max(8, rBase * 0.22)}" fill="url(#${id}shadow)"/>
  <ellipse cx="${CX + rBase * 0.18}" cy="${yBot + 1}" rx="${rBase * 0.9}" ry="${Math.max(4, rBase * 0.1)}" fill="url(#${id}core)"/>

  ${extras.behind || ''}
  <ellipse cx="${CX}" cy="${yBot}" rx="${rBase}" ry="${rBase * 0.26}" fill="url(#${id}base)"/>
  <g>${bands}</g>
  <g clip-path="url(#${id}c)">
    <rect ${overlay} fill="url(#${id}bounce)"/>
    <rect ${overlay} fill="url(#${id}soil)"/>
    <rect ${overlay} filter="url(#${id}throw)" opacity=".22" style="mix-blend-mode:soft-light"/>
    <rect ${overlay} filter="url(#${id}grain)" opacity=".22" style="mix-blend-mode:overlay"/>
  </g>
  ${extras.lid ? '' : mouthSVG(mouth, tone, rTop, yTop, id)}
  ${extras.front || ''}
  ${extras.lid || ''}
</svg>`;
  }

  function mount(root) {
    const nodes = Array.from((root || document).querySelectorAll('[data-vessel]')).filter(
      (node) => !node.dataset.mounted
    );
    nodes.forEach((node) => {
      node.innerHTML = render(node.dataset.vessel, node.dataset.tone || 'clay', node.dataset.label);
      node.dataset.mounted = '1';
    });

    // Crop the frame to what was drawn. Measuring forces layout, so the result is
    // cached per shape: filtering and reopening a product must not repay for it.
    const PAD = 4;
    nodes.forEach((node) => {
      const svg = node.querySelector('svg');
      if (!svg || typeof svg.getBBox !== 'function') return;
      const shape = node.dataset.vessel;
      let box = frameCache[shape];
      if (!box) {
        try {
          const b = svg.getBBox();
          if (b && b.width > 8 && b.height > 8) {
            box = [b.x - PAD, b.y - PAD, b.width + PAD * 2, b.height + PAD * 2].map((v) => v.toFixed(1)).join(' ');
            frameCache[shape] = box;
          }
        } catch (err) {
          /* detached node: keep the full frame */
        }
      }
      if (box) svg.setAttribute('viewBox', box);
    });
  }

  return { render, mount, SHAPES, TONES };
})();
