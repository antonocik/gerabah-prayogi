/* Parametric earthenware illustrations.
   Every vessel is built from a silhouette profile (radius over height) so the
   catalogue shares one drawing system instead of mismatched stock photos. */
window.VESSEL = (function () {
  const CX = 120;
  const GROUND = 268;
  let uid = 0;

  const TONES = {
    clay: { light: '#D5804F', mid: '#AE5528', dark: '#7A3315', deep: '#54200B' },
    buff: { light: '#E9D3AC', mid: '#CBAA76', dark: '#94703D', deep: '#654A24' },
    ochre: { light: '#DEAB6B', mid: '#BC7C35', dark: '#855015', deep: '#5C370C' },
    ash: { light: '#C4B9AE', mid: '#96897D', dark: '#645A51', deep: '#443D36' },
    dark: { light: '#7A5F4A', mid: '#4B382A', dark: '#2B1F16', deep: '#19110B' },
    sage: { light: '#BFBEA6', mid: '#94937B', dark: '#636252', deep: '#42423A' },
  };

  function radiusAt(profile, t) {
    for (let i = 1; i < profile.length; i++) {
      const [t0, r0] = profile[i - 1];
      const [t1, r1] = profile[i];
      if (t <= t1) return r0 + ((r1 - r0) * (t - t0)) / (t1 - t0 || 1);
    }
    return profile[profile.length - 1][1];
  }

  function bodyPath(profile, yTop, yBot) {
    const pts = profile.map(([t, r]) => ({ y: yTop + t * (yBot - yTop), r }));
    const d = [`M ${CX - pts[0].r} ${pts[0].y}`];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const k = (b.y - a.y) * 0.45;
      d.push(`C ${CX - a.r} ${a.y + k} ${CX - b.r} ${b.y - k} ${CX - b.r} ${b.y}`);
    }
    const last = pts[pts.length - 1];
    d.push(`A ${last.r} ${last.r * 0.24} 0 0 0 ${CX + last.r} ${last.y}`);
    for (let i = pts.length - 2; i >= 0; i--) {
      const a = pts[i + 1];
      const b = pts[i];
      const k = (b.y - a.y) * 0.45;
      d.push(`C ${CX + a.r} ${a.y + k} ${CX + b.r} ${b.y - k} ${CX + b.r} ${b.y}`);
    }
    d.push(`A ${pts[0].r} ${pts[0].r * 0.28} 0 0 1 ${CX - pts[0].r} ${pts[0].y}`);
    return d.join(' ') + ' Z';
  }

  const handle = (d, w, g) =>
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${w}" stroke-linecap="round"/>`;

  /* A spout is a tapered tube rotated out of the body wall, with a dark bore at the tip. */
  function spout(g, tone, x, y, angle, len, wb, wt) {
    return `<g transform="translate(${x} ${y}) rotate(${angle})">
      <path d="M0 ${-wb / 2} Q ${len * 0.55} ${-wt / 2 - 1} ${len} ${-wt / 2}
               L ${len} ${wt / 2} Q ${len * 0.55} ${wt / 2 + 1} 0 ${wb / 2} Z" fill="${g}"/>
      <ellipse cx="${len - 1.5}" cy="0" rx="3" ry="${wt / 2 - 0.5}" fill="${tone.deep}" opacity=".9"/>
    </g>`;
  }

  /* mouth: 'cavity' looks into a narrow opening, 'surface' looks onto a wide inner face */
  const SHAPES = {
    kendi: {
      yTop: 34, yBot: 250, mouth: 'cavity',
      profile: [[0, 10], [0.03, 11], [0.07, 8], [0.13, 9], [0.24, 24], [0.36, 45], [0.52, 55], [0.7, 51], [0.86, 40], [1, 33]],
      extras: (t, g, tone) => ({
        front: spout(g, tone, CX + 33, t(0.42), -42, 40, 15, 9),
      }),
    },
    poci: {
      yTop: 114, yBot: 250, mouth: 'cavity',
      profile: [[0, 33], [0.1, 47], [0.4, 58], [0.7, 52], [0.9, 40], [1, 36]],
      extras: (t, g, tone) => ({
        behind: handle(`M ${CX + 44} ${t(0.2)} C ${CX + 78} ${t(0.28)} ${CX + 76} ${t(0.6)} ${CX + 40} ${t(0.68)}`, 10, g),
        front: spout(g, tone, CX - 44, t(0.26), 208, 26, 11, 7),
        lid: `<path d="M ${CX - 35} 112 Q ${CX} 84 ${CX + 35} 112 Z" fill="${g}"/>
              <ellipse cx="${CX}" cy="112" rx="35" ry="10" fill="${g}"/>
              <ellipse cx="${CX}" cy="112" rx="35" ry="10" fill="none" stroke="rgba(0,0,0,.16)"/>
              <ellipse cx="${CX}" cy="94" rx="6" ry="5.5" fill="${g}"/>`,
      }),
    },
    teko: {
      yTop: 70, yBot: 250, mouth: 'cavity',
      profile: [[0, 19], [0.05, 17], [0.13, 27], [0.32, 42], [0.6, 52], [0.85, 44], [1, 39]],
      extras: (t, g, tone) => ({
        behind: handle(`M ${CX + 44} ${t(0.14)} C ${CX + 84} ${t(0.22)} ${CX + 82} ${t(0.58)} ${CX + 40} ${t(0.7)}`, 10, g),
        front: spout(g, tone, CX - 24, t(0.2), 210, 42, 15, 9),
      }),
    },
    guci: {
      yTop: 96, yBot: 252, mouth: 'cavity',
      profile: [[0, 30], [0.1, 48], [0.3, 64], [0.55, 69], [0.78, 57], [0.93, 44], [1, 40]],
      extras: (t, g) => ({
        lid: `<path d="M ${CX - 33} 94 Q ${CX} 68 ${CX + 33} 94 Z" fill="${g}"/>
              <ellipse cx="${CX}" cy="94" rx="33" ry="10" fill="${g}"/>
              <ellipse cx="${CX}" cy="94" rx="33" ry="10" fill="none" stroke="rgba(0,0,0,.16)"/>
              <ellipse cx="${CX}" cy="77" rx="7" ry="6" fill="${g}"/>`,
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
      extras: (t, g) => ({
        behind: handle(`M ${CX + 30} ${t(0.16)} C ${CX + 62} ${t(0.22)} ${CX + 60} ${t(0.62)} ${CX + 26} ${t(0.72)}`, 7, g),
      }),
    },
    kuali: {
      yTop: 156, yBot: 220, mouth: 'cavity',
      profile: [[0, 76], [0.34, 70], [0.76, 46], [1, 40]],
      extras: (t, g) => ({
        behind: handle(`M ${CX - 72} ${t(0.04)} q -17 -9 -23 5`, 6, g) +
          handle(`M ${CX + 72} ${t(0.04)} q 17 -9 23 5`, 6, g),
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
      extras: (t, g) => ({
        front: `<path d="M ${CX - 68} 122 Q ${CX} 141 ${CX + 68} 122 L ${CX + 68} 129 Q ${CX} 148 ${CX - 68} 129 Z" fill="${g}" opacity=".9"/>`,
      }),
    },
    celengan: { custom: true },
    cobek: {
      yTop: 180, yBot: 238, mouth: 'surface',
      profile: [[0, 80], [0.32, 71], [0.7, 45], [1, 39]],
      extras: (t, g, tone) => ({
        front: `<path d="M ${CX - 26} 222 L ${CX + 52} 152" stroke="${g}" stroke-width="17" stroke-linecap="round" fill="none"/>
                <ellipse cx="${CX + 52}" cy="152" rx="8.5" ry="4.5" fill="${tone.light}" opacity=".5"/>`,
      }),
    },
  };

  function shade(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const clamp = (v) => Math.max(0, Math.min(255, v));
    const r = clamp(((n >> 16) & 255) + amount);
    const g = clamp(((n >> 8) & 255) + amount);
    const b = clamp((n & 255) + amount);
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
  }

  function celengan(tone, g, id) {
    return `<ellipse cx="${CX}" cy="${GROUND}" rx="86" ry="12" fill="url(#${id}s)"/>
      <rect x="${CX - 44}" y="208" width="17" height="26" rx="7" fill="${tone.dark}"/>
      <rect x="${CX + 27}" y="208" width="17" height="26" rx="7" fill="${tone.dark}"/>
      <path d="M ${CX - 30} 156 q 4 -24 24 -19 q -6 14 -24 19 z" fill="${g}"/>
      <ellipse cx="${CX}" cy="192" rx="62" ry="44" fill="${g}"/>
      <ellipse cx="${CX + 58}" cy="196" rx="19" ry="15" fill="${g}"/>
      <ellipse cx="${CX + 68}" cy="195" rx="4" ry="6" fill="${tone.deep}" opacity=".8"/>
      <ellipse cx="${CX - 20}" cy="172" rx="16" ry="9" fill="url(#${id}h)"/>
      <rect x="${CX - 15}" y="151" width="30" height="6" rx="3" fill="${tone.deep}"/>
      <ellipse cx="${CX + 58}" cy="196" rx="19" ry="15" fill="none" stroke="rgba(0,0,0,.14)"/>`;
  }

  function mouthSVG(kind, tone, rTop, yTop, id) {
    const ry = rTop * 0.29;
    if (kind === 'surface') {
      return `<ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="url(#${id}m)"/>
        <ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="none" stroke="${tone.dark}" stroke-opacity=".32"/>
        <path d="M ${CX - rTop * 0.8} ${yTop + ry * 0.3} A ${rTop * 0.8} ${ry * 0.72} 0 0 0 ${CX + rTop * 0.8} ${yTop + ry * 0.3} Z" fill="${tone.dark}" opacity=".16"/>`;
    }
    return `<ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="${tone.light}"/>
      <ellipse cx="${CX}" cy="${yTop + 0.5}" rx="${rTop * 0.86}" ry="${ry * 0.8}" fill="url(#${id}k)"/>
      <ellipse cx="${CX}" cy="${yTop}" rx="${rTop}" ry="${ry}" fill="none" stroke="${tone.dark}" stroke-opacity=".35"/>`;
  }

  function defs(id, tone) {
    return `<defs>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2=".2">
      <stop offset="0" stop-color="${tone.light}"/><stop offset=".42" stop-color="${tone.mid}"/>
      <stop offset=".85" stop-color="${tone.dark}"/><stop offset="1" stop-color="${shade(tone.dark, -12)}"/>
    </linearGradient>
    <radialGradient id="${id}s"><stop offset="0" stop-color="#4A2C18" stop-opacity=".26"/><stop offset="1" stop-color="#4A2C18" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}h"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}k" cx=".42" cy=".25" r=".85">
      <stop offset="0" stop-color="${shade(tone.mid, -22)}"/><stop offset="1" stop-color="${shade(tone.dark, -28)}"/>
    </radialGradient>
    <radialGradient id="${id}m" cx=".44" cy=".16" r=".95">
      <stop offset="0" stop-color="${shade(tone.light, -4)}"/><stop offset=".55" stop-color="${shade(tone.mid, -4)}"/>
      <stop offset="1" stop-color="${shade(tone.mid, -24)}"/>
    </radialGradient>
    <linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/>
    </linearGradient>
  </defs>`;
  }

  function render(shapeName, toneName, label) {
    const shape = SHAPES[shapeName] || SHAPES.mangkuk;
    const tone = TONES[toneName] || TONES.clay;
    const id = `v${++uid}`;
    const g = `url(#${id}g)`;
    const aria = label || 'Ilustrasi gerabah';

    if (shape.custom) {
      return `<svg viewBox="0 0 240 300" class="vessel" role="img" aria-label="${aria}">
  ${defs(id, tone)}${celengan(tone, g, id)}</svg>`;
    }

    const { yTop, yBot, profile, mouth } = shape;
    const span = yBot - yTop;
    const t = (k) => yTop + span * k;
    const rTop = profile[0][1];
    const rBase = profile[profile.length - 1][1];
    const extras = shape.extras ? shape.extras(t, g, tone) : {};
    const body = bodyPath(profile, yTop, yBot);

    const ringSteps = mouth === 'cavity' ? [0.18, 0.34, 0.5, 0.66, 0.82] : [];
    const rings = ringSteps
      .map((k) => {
        const r = radiusAt(profile, k);
        return `<ellipse cx="${CX}" cy="${t(k)}" rx="${r * 0.96}" ry="${r * 0.17}" fill="none" stroke="${tone.deep}" stroke-width="1" opacity=".13"/>`;
      })
      .join('');

    return `<svg viewBox="0 0 240 300" class="vessel" role="img" aria-label="${aria}">
  ${defs(id, tone)}
  <clipPath id="${id}c"><path d="${body}"/></clipPath>
  <ellipse cx="${CX}" cy="${GROUND}" rx="${rBase * 1.45}" ry="${Math.max(7, rBase * 0.2)}" fill="url(#${id}s)"/>
  ${extras.behind || ''}
  <path d="${body}" fill="${g}"/>
  <g clip-path="url(#${id}c)">
    ${rings}
    <ellipse cx="${CX - rTop * 0.5}" cy="${(yTop + yBot) / 2}" rx="${rTop * 0.26}" ry="${span * 0.32}" fill="url(#${id}h)"/>
    <path d="${body}" fill="url(#${id}v)"/>
  </g>
  ${mouthSVG(mouth, tone, rTop, yTop, id)}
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
