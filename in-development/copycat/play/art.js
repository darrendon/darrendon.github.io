/* Copycat — the cats, as SVG. Round, soft, pastel loaf cats with thick warm outlines.
   CopycatArt.cat({coat, mood}) returns an <svg> string (viewBox 0 0 120 120); CopycatArt.catBody(...) returns just
   the drawing, to place inside another SVG. Coats: orange, gray, cream, white, black, calico, tux, siamese.
   Moods: happy, joy (eyes shut, delighted), shock (copycat!), sad (caught), smug (got away with it), think.
   The playable (play/index.html) and the box art (in-development/img/src/art.html?g=copycat) both draw from here. */
(function (root) {
  'use strict';
  const INK = '#4A3428';
  const BLUSH = '#F4A49C';
  const COATS = {
    orange:  { fur: '#F7B56C', stripe: '#E08A3C', ear: '#F9C9B8' },
    gray:    { fur: '#BFC3D0', stripe: '#9298AB', ear: '#F2C2C4' },
    cream:   { fur: '#F8E3C2', stripe: '#E8C08C', ear: '#F7C6B6' },
    white:   { fur: '#FFF8EF', stripe: null, ear: '#F7C3C0' },
    black:   { fur: '#5A5463', stripe: null, ear: '#C9A0B0', eye: '#FFE7A3' },
    calico:  { fur: '#FFF8EF', patchA: '#F2A35B', patchB: '#6B5A55', ear: '#F7C3C0' },
    tux:     { fur: '#5A5463', bib: '#FFF8EF', ear: '#C9A0B0', eye: '#FFE7A3' },
    siamese: { fur: '#F6E9D6', point: '#8C6A55', ear: '#8C6A55' },
  };
  const ORDER = ['orange', 'gray', 'calico', 'black', 'cream', 'tux', 'siamese', 'white'];
  let uid = 0;

  function eyes(mood, dark) {
    const iris = dark ? '#FFE7A3' : INK, glint = '#fff';
    const L = 47, R = 73, Y = 60;
    switch (mood) {
      case 'joy':
        return `<path d="M${L - 4.5} ${Y + 1.5} q4.5 -6 9 0 M${R - 4.5} ${Y + 1.5} q4.5 -6 9 0" fill="none" stroke="${iris}" stroke-width="2.6" stroke-linecap="round"/>`;
      case 'shock':
        return [L, R].map((x) => `<circle cx="${x}" cy="${Y}" r="5.4" fill="#fff" stroke="${iris}" stroke-width="2"/><circle cx="${x}" cy="${Y + .6}" r="2.6" fill="${iris}"/><circle cx="${x + 1}" cy="${Y - .6}" r=".9" fill="${glint}"/>`).join('');
      case 'sad':
        return `<path d="M${L - 4.5} ${Y - 1} q4.5 4.5 9 0 M${R - 4.5} ${Y - 1} q4.5 4.5 9 0" fill="none" stroke="${iris}" stroke-width="2.6" stroke-linecap="round"/>` +
          `<path d="M${L - 5} ${Y - 7} l6 2.2 M${R + 5} ${Y - 7} l-6 2.2" stroke="${iris}" stroke-width="2" stroke-linecap="round"/>` +
          `<path d="M${R + 3.5} ${Y + 4} q-2.2 3.6 0 5.6 q2.2 -2 0 -5.6z" fill="#9FD3F0" stroke="${iris}" stroke-width="1.1"/>`;
      case 'smug':
        return [L, R].map((x) => `<path d="M${x - 4.5} ${Y} h9" stroke="${iris}" stroke-width="2.6" stroke-linecap="round"/><path d="M${x - 3.5} ${Y + .2} q3.5 4 7 0" fill="${iris}"/>`).join('');
      case 'think':
        if (dark) return [L, R].map((x) => `<ellipse cx="${x + 1}" cy="${Y - 1}" rx="4.4" ry="5" fill="${iris}"/><ellipse cx="${x + 2}" cy="${Y - 1.6}" rx="1.9" ry="3.4" fill="#2A2530"/>`).join('');
        return [L, R].map((x) => `<ellipse cx="${x + 1.6}" cy="${Y - 1.4}" rx="3" ry="3.8" fill="${iris}"/><circle cx="${x + 2.6}" cy="${Y - 2.8}" r="1.1" fill="${glint}"/>`).join('');
      default:
        if (dark) return [L, R].map((x) => `<ellipse cx="${x}" cy="${Y}" rx="4.4" ry="5" fill="${iris}"/><ellipse cx="${x}" cy="${Y + .3}" rx="1.9" ry="3.6" fill="#2A2530"/><circle cx="${x + 1.4}" cy="${Y - 1.8}" r="1.1" fill="${glint}"/>`).join('');
        return [L, R].map((x) => `<ellipse cx="${x}" cy="${Y}" rx="3.3" ry="4.1" fill="${iris}"/><circle cx="${x + 1.1}" cy="${Y - 1.5}" r="1.2" fill="${glint}"/>`).join('');
    }
  }
  function mouth(mood, dark) {
    const INK = dark ? '#F7E6D8' : '#4A3428';
    const nose = `<path d="M57.8 64.2 h4.4 l-2.2 2.4z" fill="#E98C88" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/>`;
    switch (mood) {
      case 'shock': return nose + `<ellipse cx="60" cy="71" rx="2.6" ry="3.2" fill="#C8524E" stroke="${INK}" stroke-width="1.6"/>`;
      case 'sad': return nose + `<path d="M55.5 71.5 q2.2 -2.4 4.5 0 q2.3 -2.4 4.5 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
      case 'joy': return nose + `<path d="M55 67.4 q5 6.4 10 0z" fill="#C8524E" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
      case 'smug': return nose + `<path d="M55.5 67.6 q2.2 2.6 4.5 0 q2.3 2.6 4.5 0 q2 -.4 2.6 -2" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
      default: return nose + `<path d="M55.5 67.4 q2.2 2.8 4.5 0 q2.3 2.8 4.5 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`;
    }
  }

  /* The cat itself, drawn in a 120 x 120 box, sitting on its loaf with its tail curled round to the right. */
  function catBody(opts) {
    opts = opts || {};
    const coat = COATS[opts.coat] ? opts.coat : 'orange', c = COATS[coat], mood = opts.mood || 'happy';
    const id = 'cc' + (++uid);
    const fur = c.fur, line = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;
    const tailCol = coat === 'siamese' ? c.point : coat === 'calico' ? c.patchA : fur;
    const head = 'M24 58 C24 36 40 27 60 27 C80 27 96 36 96 58 C96 77 80 87 60 87 C40 87 24 77 24 58 Z';
    const body = 'M30 104 C27 86 38 74 60 74 C82 74 93 86 90 104 C90 108 86 110 82 110 H38 C34 110 30 108 30 104 Z';
    let marks = '';
    if (c.stripe) marks += `<g clip-path="url(#${id}h)" stroke="${c.stripe}" stroke-width="3.4" stroke-linecap="round" fill="none"><path d="M53 29 v7 M60 28 v9 M67 29 v7"/><path d="M25 52 h7 M24 59 h6 M95 52 h-7 M96 59 h-6"/></g>` +
      `<g clip-path="url(#${id}b)" stroke="${c.stripe}" stroke-width="3.4" stroke-linecap="round" fill="none"><path d="M31 92 h8 M30 99 h7 M89 92 h-8 M90 99 h-7"/></g>`;
    if (coat === 'calico') marks += `<g clip-path="url(#${id}h)"><path d="M60 26 C70 26 84 30 92 42 C86 48 74 46 68 40 C63 35 60 31 60 26Z" fill="${c.patchA}"/><path d="M24 50 C30 40 40 36 46 40 C47 47 40 54 30 56 C27 56 25 54 24 50Z" fill="${c.patchB}"/></g>` +
      `<g clip-path="url(#${id}b)"><ellipse cx="84" cy="94" rx="10" ry="12" fill="${c.patchA}"/><ellipse cx="38" cy="102" rx="9" ry="7" fill="${c.patchB}"/></g>`;
    if (coat === 'tux') marks += `<g clip-path="url(#${id}h)"><path d="M60 54 C67 54 72 60 76 66 C80 74 72 84 60 84 C48 84 40 74 44 66 C48 60 53 54 60 54Z" fill="${c.bib}"/></g>` +
      `<g clip-path="url(#${id}b)"><path d="M48 74 C52 88 54 98 60 106 C66 98 68 88 72 74Z" fill="${c.bib}"/></g>`;
    if (coat === 'siamese') marks += `<g clip-path="url(#${id}h)"><ellipse cx="60" cy="69" rx="14" ry="12" fill="${c.point}" opacity=".55"/></g>`;
    const paw = (x) => `<g><ellipse cx="${x}" cy="106" rx="8.5" ry="5.6" fill="${coat === 'siamese' ? c.point : coat === 'tux' ? c.bib : fur}" ${line}/><path d="M${x - 2.6} 103.2 v3.4 M${x + 2.6} 103.2 v3.4" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/></g>`;
    const ear = (side) => {
      const s = side < 0 ? 1 : -1, x0 = side < 0 ? 0 : 120;   // mirror for the right ear
      const pts = (d) => d.replace(/X(-?[\d.]+)/g, (_, v) => String(side < 0 ? +v : x0 - +v));
      return `<path d="${pts('MX30 44 CX27 30 X30 18 X35 16 CX41 15 X49 24 X54 33 Z')}" fill="${coat === 'siamese' ? c.point : fur}" ${line}/>` +
        `<path d="${pts('MX34 38 CX33 30 X34 23 X36 22 CX40 22 X44 27 X47 32 Z')}" fill="${c.ear}" opacity="${coat === 'siamese' ? 0 : 1}"/>` + (s ? '' : '');
    };
    const dark = !!c.eye && coat !== 'tux';
    const whisk = `<g stroke="${dark ? '#F7E6D8' : INK}" stroke-width="1.4" stroke-linecap="round" opacity=".7"><path d="M33 65 l-10 -2 M33 69 l-10 2 M87 65 l10 -2 M87 69 l10 2"/></g>`;
    const blush = `<ellipse cx="38.5" cy="69" rx="5.4" ry="3.2" fill="${BLUSH}" opacity=".75"/><ellipse cx="81.5" cy="69" rx="5.4" ry="3.2" fill="${BLUSH}" opacity=".75"/>`;
    const eyeCol = eyes(mood, !!c.eye);
    return `<defs><clipPath id="${id}h"><path d="${head}"/></clipPath><clipPath id="${id}b"><path d="${body}"/></clipPath></defs>
      <ellipse cx="60" cy="111" rx="36" ry="4.5" fill="${INK}" opacity=".12"/>
      <path d="M86 104 C104 106 110 92 104 80 C101 74 95 74 95 79" fill="none" stroke="${INK}" stroke-width="12.5" stroke-linecap="round"/>
      <path d="M86 104 C104 106 110 92 104 80 C101 74 95 74 95 79" fill="none" stroke="${tailCol}" stroke-width="7" stroke-linecap="round"/>
      <path d="${body}" fill="${fur}" ${line}/>
      ${ear(-1)}${ear(1)}
      <path d="${head}" fill="${fur}" ${line}/>
      ${marks}
      <path d="${head}" fill="none" ${line}/><path d="${body}" fill="none" ${line} opacity="0"/>
      ${paw(49)}${paw(71)}
      ${whisk}${blush}${eyeCol}${mouth(mood, dark)}`;
  }
  const cat = (opts) => `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${catBody(opts)}</svg>`;
  /* A paw print, for scattering on backgrounds. */
  const paw = (x, y, r, col, rot) => `<g transform="translate(${x} ${y}) rotate(${rot || 0}) scale(${r / 10})" fill="${col}"><ellipse cx="0" cy="3" rx="5.4" ry="4.6"/><ellipse cx="-6" cy="-3.5" rx="2.2" ry="2.8"/><ellipse cx="-2.2" cy="-7" rx="2.2" ry="2.8"/><ellipse cx="2.2" cy="-7" rx="2.2" ry="2.8"/><ellipse cx="6" cy="-3.5" rx="2.2" ry="2.8"/></g>`;

  const api = { cat, catBody, paw, COATS, ORDER, INK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CopycatArt = api;
})(typeof window !== 'undefined' ? window : globalThis);
