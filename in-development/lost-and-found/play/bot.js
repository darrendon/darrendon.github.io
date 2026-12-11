/* Lost & Found — the bots. They know the picture cards in detail (items.js), a few thousand other everyday
   things by kind (lexicon.js), and a thesaurus of how people phrase things.
   Reading a detail: the blank is boiled down to word stems and thesaurus groups and matched against what the
   bot knows about a thing on that card's subject. A match counts for it; a fill the bot knows from that subject
   but not for this thing counts against it; failing that it checks everything else it knows about the thing, and
   failing that it still knows the detail is true of something that was on the counter.
   As the customer a bot plays the card and blank that leave the fewest pictures still possible, and only
   details that are true of something on the counter.
   As a clerk it scores every picture against the details, brings up its best guesses, sorts its own tags and
   suggests what to hand over; it always agrees with a person's suggestion. */
(function (root) {
  'use strict';
  function make(E) {
    const { ITEMS, CLUES, norm, joined, namesAny, sameWord, RULES } = E;
    const LEX = typeof module !== 'undefined' && module.exports ? require('./lexicon.js') : root.LostAndFoundLexicon;
    const THINGS = ITEMS.concat(LEX ? LEX.THINGS : []), GROUPS = LEX ? LEX.GROUPS : [];
    const plural = (w) => (/(s|x|ch|sh)$/.test(w) ? w + 'es' : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : w + 's');
    const ina = (w) => 'in ' + (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
    const PROPER = { christmas: 'Christmas', easter: 'Easter', "valentine's": "Valentine's", "mother's day": "Mother's Day", "father's day": "Father's Day", "new year's": "New Year's" };
    const BOTTOM = new Set(['drawer', 'toolbox', 'backpack', 'toy box', 'pencil case', 'closet', 'locker', 'gym bag', 'tank', 'cage', 'pond', 'lake', 'sea', 'cupboard', 'suitcase', 'purse', 'pocket', 'lunchbox', 'bag', 'box', 'jar', 'bucket', 'fridge', 'cooler', 'hamper', 'junk drawer']);
    const D = (it, k) => it.d[k] || [];
    const animal = (it) => D(it, 'kind').includes('animal');
    const made = (it) => !it.nat && !animal(it);
    // what could go in each card's blank and be true of this picture
    const V = {
      0: (t) => D(t, 'mat'), 1: (t) => D(t, 'in'), 2: (t) => D(t, 'part'), 3: (t) => D(t, 'cov'), 4: (t) => D(t, 'partof'),
      5: (t) => D(t, 'from').concat(D(t, 'region')), 6: (t) => D(t, 'maker'), 7: (t) => D(t, 'chg'), 8: (t) => D(t, 'end'), 9: (t) => D(t, 'pack'),
      10: (t) => D(t, 'part'), 13: (t) => D(t, 'on'), 14: (t) => D(t, 'diff'), 21: (t) => D(t, 'sound'), 22: (t) => D(t, 'smell').concat(D(t, 'mat')),
      23: (t) => D(t, 'feel').concat(D(t, 'mat'), D(t, 'cov')), 24: (t) => D(t, 'hurt'), 25: (t) => D(t, 'safe'), 26: (t) => D(t, 'place').concat(D(t, 'keep')),
      27: (t) => D(t, 'keep'), 28: (t) => D(t, 'many'), 29: (t) => D(t, 'near'), 30: (t) => D(t, 'store'), 31: (t) => D(t, 'place').map(plural).concat(D(t, 'region')),
      32: (t) => D(t, 'trip'), 33: (t) => (t.size <= 5 ? D(t, 'bag') : []), 34: (t) => D(t, 'where').concat(D(t, 'keep').map(ina)), 35: (t) => D(t, 'keep').filter((k) => BOTTOM.has(k)),
      36: (t) => D(t, 'place').concat(D(t, 'pack')), 37: (t) => D(t, 'every').concat(D(t, 'keep')), 38: (t) => D(t, 'use'), 39: (t) => D(t, 'before'), 40: (t) => D(t, 'after'),
      41: (t) => D(t, 'prot'), 42: (t) => D(t, 'body').concat(D(t, 'onyour')), 43: (t) => D(t, 'holds'), 44: (t) => D(t, 'makes'), 45: (t) => D(t, 'during'), 46: (t) => D(t, 'use'),
      47: (t) => D(t, 'best'), 48: (t) => D(t, 'rid'), 49: (t) => D(t, 'instead'), 50: (t) => D(t, 'can'), 51: (t) => D(t, 'does'), 52: (t) => D(t, 'prep'), 53: (t) => D(t, 'upkeep'),
      54: (t) => D(t, 'canbe'), 55: (t) => D(t, 'body'), 56: (t) => D(t, 'asuse'), 57: (t) => D(t, 'tossed'), 58: (t) => D(t, 'moved'),
      59: (t) => (made(t) ? D(t, 'where').concat(D(t, 'keep').map(ina)) : []), 60: (t) => D(t, 'worn'),
      61: (t) => ('pickup' in t.d || t.size > 7 || t.kinds.some((k) => k === 'wild' || k === 'sea' || k === 'farm') ? [] : t.size <= 2 ? ['fingers', 'fingertips'] : t.size <= 4 ? ['fingers', 'hand', 'hands'] : t.size === 5 ? ['hands'] : ['hands', 'arms']),
      62: (t) => D(t, 'rain'), 63: (t) => D(t, 'dog'), 64: (t) => D(t, 'ends'), 65: (t) => D(t, 'user'), 66: (t) => (made(t) ? D(t, 'fans').concat(D(t, 'user').map(plural)) : []),
      67: (t) => D(t, 'ask'), 68: (t) => D(t, 'every'), 69: (t) => D(t, 'user'), 70: (t) => D(t, 'fans').concat(D(t, 'user').map(plural)), 71: (t) => D(t, 'away'), 72: (t) => D(t, 'call'),
      73: (t) => D(t, 'around'), 74: (t) => D(t, 'freq'), 76: (t) => D(t, 'takes'), 77: (t) => D(t, 'routine'), 78: (t) => D(t, 'with'), 79: (t) => D(t, 'room'), 80: (t) => D(t, 'needs'),
      81: (t) => D(t, 'kind'), 82: (t) => D(t, 'room'), 83: (t) => D(t, 'keep').concat(D(t, 'goes')), 84: (t) => D(t, 'puton'), 85: (t) => D(t, 'together'), 86: (t) => D(t, 'pack').concat(D(t, 'many')),
      87: (t) => D(t, 'pack').map(plural), 90: (t) => D(t, 'gift').map((g) => PROPER[g] || g), 91: (t) => D(t, 'place').map(plural).concat(D(t, 'region'), D(t, 'season')),
      92: (t) => D(t, 'many'), 93: (t) => D(t, 'unit'), 94: (t) => D(t, 'list').map((g) => PROPER[g] || g), 95: (t) => D(t, 'trip').concat(D(t, 'day')), 96: (t) => D(t, 'new'), 99: (t) => D(t, 'book'),
    };
    // fills that are true of nearly anything: the last resort when a wrong item shares nothing the bot knows
    const U = { 0: 'matter', 2: 'name', 3: 'germs', 4: 'bigger picture', 26: 'picture book', 29: 'Earth', 31: 'the world', 34: 'on Earth', 36: 'picture book', 59: 'on Earth', 64: 'past', 68: 'dictionary', 70: 'some people', 71: 'volcano', 72: 'professional', 86: 'country', 91: 'many places', 95: 'desert island', 1: 'atoms', 5: 'Earth', 7: 'old', 10: 'shape', 13: 'germs', 14: 'sizes', 15: 'speck of dust', 16: 'mountain', 17: 'speck of dust', 18: 'mountain', 19: 'stadium', 20: 'speck of dust', 24: 'misuse', 25: 'look at', 50: 'photograph', 51: 'be found', 54: 'lost', 62: 'wet', 63: 'sniff', 80: 'space', 81: 'thing', 87: 'different sizes', 88: 'a mansion', 89: 'nothing', 96: 'whole', 99: 'dictionary' };
    // ladders for the comparing cards: the word at a level stands for things of that size, weight or price
    const SIZE = ['speck of dust', 'pea', 'walnut', 'lemon', 'coffee mug', 'shoebox', 'microwave', 'refrigerator', 'pickup truck', 'school bus', 'mountain'];
    const HEAVY = ['speck of dust', 'feather', 'pencil', 'apple', 'book', 'bowling ball', 'toddler', 'grown man', 'piano', 'elephant', 'mountain'];
    const FIT = { 3: 'matchbox', 4: 'pocket', 5: 'shoebox', 6: 'backpack', 7: 'bathtub', 8: 'garage', 9: 'barn', 10: 'stadium' };
    const PRICE = [null, 'a gumball', 'a cup of coffee', 'a pizza', 'a pair of sneakers', 'a new bicycle', 'a used car', 'a house', 'a mansion'];
    const ERA = { internet: 4, smartphone: 4, computer: 4, telephone: 3, 'light bulb': 3, car: 3, airplane: 3, television: 3, 'printing press': 2, wheel: 1, pyramids: 1 };
    const ERAX = [null, 'wheel', 'printing press', 'telephone', 'internet'];
    const COLOR = { red: 'fire truck', orange: 'carrot', yellow: 'banana', green: 'frog', blue: 'blueberry', purple: 'plum', pink: 'flamingo', brown: 'chocolate bar', black: 'crow', white: 'snowball', gray: 'nickel' };
    const SHAPE = { ball: 'ball', stick: 'stick', box: 'box', disc: 'plate', tube: 'tube', bowl: 'bowl', ring: 'donut', cone: 'cone', flat: 'sheet of paper', rope: 'rope', bell: 'bell' };
    const EXTRA = { hand: 4, finger: 3, coin: 2, person: 7, human: 7, house: 9, breadbox: 5, table: 7, 'golf ball': 2, 'grain of rice': 1, 'grain of sand': 0, marble: 2, fist: 3, shoe: 4, cat: 5, dog: 6, horse: 8, elephant: 9, building: 10, planet: 10, thumb: 2, baseball: 3, basketball: 5, football: 5, suitcase: 6, door: 7, truck: 9, whale: 9, ant: 1, penny: 2, egg: 3, 'car trunk': 7, purse: 5, drawer: 6, box: 5, bag: 5, room: 9, closet: 8, 'trash can': 6, bucket: 5, wallet: 3, envelope: 3, bottle: 4, jar: 4, cup: 4 };
    // ---- reading words: stems, the thesaurus, and which thing a word names
    const IRR = { teeth: 'tooth', feet: 'foot', children: 'child', mice: 'mouse', knives: 'knife', leaves: 'leaf', people: 'person', men: 'man', women: 'woman', geese: 'goose', wolves: 'wolf', shelves: 'shelf', loaves: 'loaf', halves: 'half' };
    const STOP = new Set('a an the of to in on at your its it some my for with you is be by from up out one very really lot lots kind sort thing things stuff something make get go keep use have take put do does can and or not as that this their them his her our into onto off about usually often when while'.split(' '));
    function stem(w) {
      w = IRR[w] || w;
      if (w.length > 4 && w.endsWith('ies')) w = w.slice(0, -3) + 'y';
      else if (w.length > 4 && /(s|x|ch|sh|z)es$/.test(w)) w = w.slice(0, -2);
      else if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
      if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
      else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
      if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
      if (w.length > 3 && /([^aeiou])\1$/.test(w)) w = w.slice(0, -1);
      return w;
    }
    const wordsOf = (s) => String(s).toLowerCase().replace(/[’']s\b/g, '').replace(/[^a-z0-9&]+/g, ' ').trim().split(' ').filter(Boolean);
    const toks = (s) => { const w = wordsOf(s), k = w.filter((x) => !STOP.has(x)); return (k.length ? k : w).map(stem); };   // a name made only of small words ("can") keeps them
    const pk = (s) => toks(s).join(' ');
    const GID = new Map(), HEADS = [];
    GROUPS.forEach((g, i) => { HEADS.push(g[0]); for (const w of g) { const k = pk(w); if (!k) continue; if (!GID.has(k)) GID.set(k, []); if (!GID.get(k).includes(i)) GID.get(k).push(i); } });
    const NAME = new Map();
    for (const t of THINGS) for (const n of t.names) { const k = pk(n); if (k && !NAME.has(k)) NAME.set(k, t); }
    const KEYS = new Map();
    // a phrase as keys: the whole phrase and its thesaurus groups are strong; the words inside a longer phrase are weak
    function keys(phrase) {
      let k = KEYS.get(phrase); if (k) return k;
      const tk = toks(phrase), p = tk.join(' '), strong = ['p:' + p], weak = [];
      for (const g of GID.get(p) || []) strong.push('g:' + g);
      if (tk.length === 1) strong.push('t:' + p);
      else if (!NAME.has(p)) for (const t of tk) { weak.push('t:' + t); for (const g of GID.get(t) || []) weak.push('g:' + g); }
      k = { strong: p ? strong : [], weak, p }; KEYS.set(phrase, k); return k;
    }
    const near1 = (a, b) => {   // one typo apart
      if (Math.abs(a.length - b.length) > 1) return false;
      let i = 0, j = 0, d = 0;
      while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
      return d + (a.length - i) + (b.length - j) <= 1;
    };
    const FOUND = new Map();
    // the thing a written word names: by any of its names, by the noun at the end ("wash rag" is a rag), or one typo away
    function findThing(word) {
      if (FOUND.has(word)) return FOUND.get(word);
      const tk = toks(word); let t = NAME.get(tk.join(' ')) || null;
      for (let n = tk.length - 1; !t && n >= 1; n--) t = NAME.get(tk.slice(-n).join(' ')) || null;
      for (let n = tk.length - 1; !t && n >= 1; n--) t = NAME.get(tk.slice(0, n).join(' ')) || null;
      const p = tk.join(' ');
      if (!t && p.length >= 5) for (const [k, v] of NAME) if (k[0] === p[0] && near1(k, p)) { t = v; break; }
      FOUND.set(word, t); return t;
    }

    // ---- what the bot knows about a thing on each card, as keys
    const SETS = new Map();
    const setsOf = (t) => { let s = SETS.get(t); if (!s) { s = {}; SETS.set(t, s); } return s; };
    function addKeys(set, v) { const k = keys(v); for (const x of k.strong) set.add(x); for (const x of k.weak) set.add('w' + x); }   // words inside a longer fact count for less
    function cardSet(t, card) { const s = setsOf(t); if (!s[card]) { s[card] = new Set(); if (V[card]) for (const v of V[card](t)) addKeys(s[card], v); } return s[card]; }
    function allSet(t) { const s = setsOf(t); if (!s.all) { s.all = new Set(); for (const d in t.d) for (const v of t.d[d]) addKeys(s.all, v); } return s.all; }
    const KNOWN = {}, ALLKNOWN = new Set();
    for (const c in V) { KNOWN[c] = new Set(); for (const t of ITEMS) for (const k of cardSet(t, c)) KNOWN[c].add(k); }
    for (const t of ITEMS) for (const k of allSet(t)) ALLKNOWN.add(k);
    // how well a fill matches a set of facts: 1 the whole phrase or its thesaurus group, less for a word inside a phrase
    const hit = (k, set) => {
      let best = 0;
      for (const x of k.strong) { if (set.has(x)) return 1; if (set.has('w' + x)) best = Math.max(best, x[0] === 't' ? 0.7 : 0.5); }
      for (const x of k.weak) { if (set.has(x)) best = Math.max(best, x[0] === 't' ? 0.7 : 0.5); else if (set.has('w' + x)) best = Math.max(best, x[0] === 't' ? 0.4 : 0.3); }
      return best;
    };

    const lookup = (list) => { const m = new Map(); list.forEach((w, i) => { if (w) m.set(pk(w), i); }); return m; };
    const SIZEOF = lookup(SIZE), HEAVYOF = lookup(HEAVY), PRICEOF = lookup(PRICE);
    const FITOF = new Map(Object.entries(FIT).map(([l, w]) => [pk(w), +l]));
    const ERAOF = new Map(Object.entries(ERA).map(([w, l]) => [pk(w), l]));
    const EXTRAOF = new Map(Object.entries(EXTRA).map(([w, l]) => [pk(w), l]));
    const SHAPEOF = new Map(Object.entries(SHAPE).map(([c, w]) => [w, c]));
    const level = (fill, table, key) => { const n = pk(fill); if (table.has(n)) return table.get(n); const t = findThing(fill); if (t && t[key] != null) return t[key]; return key !== 'price' && key !== 'era' && EXTRAOF.has(n) ? EXTRAOF.get(n) : null; };
    const cmp = (a, b, dir) => (a == null || b == null || a === b ? null : dir > 0 ? a > b : a < b);
    const NUM = { 15: ['size', SIZEOF, 1], 16: ['size', SIZEOF, -1], 17: ['weight', HEAVYOF, 1], 18: ['weight', HEAVYOF, -1], 20: ['size', SIZEOF, 1], 19: ['size', FITOF, -1], 88: ['price', PRICEOF, -1], 89: ['price', PRICEOF, 1], 75: ['era', ERAOF, -1] };
    const LAD = { 15: SIZE, 16: SIZE, 17: HEAVY, 18: HEAVY, 20: SIZE, 88: PRICE, 89: PRICE };
    const headsOf = (fill) => (GID.get(pk(fill)) || []).map((g) => HEADS[g]);
    function colorsOf(fill) {
      const n = wordsOf(fill).join(' '); if (COLOR[n]) return [n];
      const h = headsOf(fill).map((x) => (x === 'many colors' ? 'many' : x)).filter((x) => COLOR[x] || x === 'many'); if (h.length) return h;
      const t = findThing(fill); return t ? D(t, 'col').filter((c) => c !== 'many') : null;
    }
    function shapesOf(fill) {
      const n = wordsOf(fill).join(' '); if (SHAPE[n]) return [n]; if (SHAPEOF.has(n)) return [SHAPEOF.get(n)];
      const h = headsOf(fill).filter((x) => SHAPEOF.has(x)).map((x) => SHAPEOF.get(x)); if (h.length) return h;
      const t = findThing(fill); return t && D(t, 'shape').length ? D(t, 'shape') : null;
    }
    const GENERIC = new Set(['animal', 'creature', 'living thing', 'food', 'household item', 'container', 'toy', 'tool']);
    const related = (t, x) => D(t, 'place').concat(D(t, 'keep')).some((p) => D(x, 'place').includes(p) || D(x, 'keep').includes(p)) || D(t, 'kind').some((k) => !GENERIC.has(k) && D(x, 'kind').includes(k));

    /* Is this detail true of this thing? From 1 (yes) to -1 (no), or null when the bot can't tell. Strong when
       the fill matches what it knows on the card's own subject, weaker when it only matches something else it
       knows about the thing or a word inside a longer phrase. */
    function truth(card, fill, t) {
      if (NUM[card]) { const [key, table, dir] = NUM[card], r = cmp(t[key], level(fill, table, key), dir); return r == null ? null : r ? 1 : -1; }
      if (card === 11) { const c = colorsOf(fill); return !c || !c.length || !D(t, 'col').length ? null : c.some((x) => D(t, 'col').includes(x)) ? 1 : D(t, 'col').includes('many') ? null : -1; }
      if (card === 12) { const c = shapesOf(fill); return !c ? null : c.some((x) => D(t, 'shape').includes(x)) ? 1 : D(t, 'shape').length ? -1 : -0.5; }
      if (card === 97 || card === 98) { const l = norm(fill); if (l.length !== 1) return null; const n = norm(t.name); return (card === 97 ? n.includes(l) : n[0] === l) ? 1 : -1; }
      const k = keys(fill); if (!k.p) return null;
      if (V[card]) {
        const h = hit(k, cardSet(t, card)), known = hit(k, KNOWN[card]);
        if (h >= 0.7) return h;
        if (known === 1) return -1;   // the bot knows this fill from other pictures, and this thing doesn't have it
        if (h) return h;
        if (known >= 0.7) return -0.6;
      }
      const h = hit(k, allSet(t)); if (h) return h * 0.6;
      if (hit(k, ALLKNOWN) >= 0.7) return -0.4;
      const x = findThing(fill); if (x && x !== t) return related(t, x) ? 0.3 : -0.2;
      return null;
    }
    // every fill the bot could give on this card that is true of the lost item S and of the wrong item A
    function options(card, S, A, word) {
      const out = [];
      if (card === 97 || card === 98) {
        const a = norm(S.name), b = norm(word || (A && A.name) || '');
        if (card === 98) { if (b && a[0] === b[0]) out.push(a[0].toUpperCase()); }
        else for (const l of new Set(a)) if (b.includes(l) && /[a-z]/.test(l)) out.push(l.toUpperCase());
        return out;
      }
      if (!A) return out;
      if (LAD[card]) { const [key, , dir] = NUM[card]; LAD[card].forEach((w, l) => { if (w && cmp(S[key], l, dir) && cmp(A[key], l, dir)) out.push(w); }); return out; }
      if (card === 19) { for (const l in FIT) if (S.size < +l && A.size < +l) out.push(FIT[l]); return out; }
      if (card === 75) { ERAX.forEach((w, l) => { if (w && S.era != null && A.era != null && S.era < l && A.era < l) out.push(w); }); return out; }
      if (card === 11) { for (const c of D(S, 'col')) if (COLOR[c] && D(A, 'col').includes(c)) out.push(COLOR[c]); return out; }
      if (card === 12) { for (const c of D(S, 'shape')) if (SHAPE[c] && D(A, 'shape').includes(c)) out.push(SHAPE[c]); return out; }
      if (!V[card]) return out;
      for (const v of new Set(V[card](S))) if (truth(card, v, A) >= 0.7) out.push(v);
      return out;
    }
    const shares = (card, t, A) => { if (!V[card] || !A) return false; const a = cardSet(A, card); for (const v of cardSet(t, card)) if (v[0] !== 'w' && a.has(v)) return true; return false; };
    const slotThing = (sl) => (sl.item != null ? ITEMS[sl.item] : findThing(sl.word));
    const pick = (g, a) => a[Math.floor(g.rng() * a.length)];
    // the pictures the details so far haven't ruled out
    function alive(g) {
      const out = ITEMS.map(() => true);
      for (const c of g.clues) ITEMS.forEach((t, k) => { if (!out[k]) return; const s = truth(c.card, c.fill, t); if (s != null && s <= -0.5) out[k] = false; });
      return out;
    }

    function chooseDetail(g) {
      const S = ITEMS[g.secretItem], used = new Set(g.clues.map((c) => pk(c.fill))), cands = [], last = [], live = alive(g);
      const legal = (card, fill) => fill && fill.length <= RULES.maxFill && !joined(fill) && !namesAny(fill, S.names) && !used.has(pk(fill)) && !(/\b(a|an) ___/.test(CLUES[card]) && /^([aeiou]|a |an |the )/i.test(fill));
      const left = new Map();
      const leftBy = (card, fill) => { const key = card + '|' + fill; if (!left.has(key)) left.set(key, ITEMS.reduce((n, t, k) => n + (live[k] && truth(card, fill, t) > 0 ? 1 : 0), 0)); return left.get(key); };
      const rule = g.detailRule || 'any';
      // how many things on the counter a fill is true of (the lost item, if it's up, always counts)
      const onCounter = (card, fill) => g.slots.reduce((n, sl) => { if (sl.status !== 'ok') return n; const T = slotThing(sl); return n + (sl.secret || T === S || (T && truth(card, fill, T) >= 0.7) ? 1 : 0); }, 0);
      g.slots.forEach((sl, i) => {
        if (sl.status !== 'ok') return;
        const A = slotThing(sl);   // the thing on the counter the detail is also true of
        if (rule !== 'any' && (sl.secret || A === S)) return;   // under 'wrong' and 'two' it has to be a wrong one
        for (const card of g.hand) {
          for (const fill of options(card, S, A, sl.word)) if (legal(card, fill) && (rule !== 'two' && rule !== 'two1' || onCounter(card, fill) >= 2)) cands.push({ card, fill, count: leftBy(card, fill) });
          if (U[card] && legal(card, U[card])) last.push({ card, fill: U[card] });
        }
      });
      if (cands.length) {
        const min = Math.min(...cands.map((c) => c.count)), n = live.reduce((k, x) => k + (x ? 1 : 0), 0);
        if (g.redrawsLeft > 0 && n > 6 && min > 0.6 * n) return 'redraw';   // nothing in hand narrows it down much: use the one throw-back
        return pick(g, cands.filter((c) => c.count <= min));
      }
      if ((g.botRedraws || 0) < 6) return 'redraw';   // a bot with nothing true to say may throw back its hand up to six times a detail
      if (last.length) return pick(g, last);
      return { card: g.hand.find((c) => c !== 97 && c !== 98 && !/\b(a|an) ___/.test(CLUES[c])) || g.hand[0], fill: 'something' };
    }
    // how well every picture fits the details so far; pictures the customer pointed at are out
    function scores(g) {
      const sc = ITEMS.map(() => 0);
      for (const c of g.clues) {
        // a detail the bot can't read is still true of something that was on the counter when it was given
        const there = (c.counter || []).map(findThing).filter(Boolean);
        ITEMS.forEach((t, k) => { const s = truth(c.card, c.fill, t); sc[k] += s == null ? (there.some((A) => A !== t && shares(c.card, t, A)) ? 1 : 0) : s > 0 ? 3 * s : 4 * s; });
        // under 'wrong', a detail that fits only one thing on the counter can't be about that thing
        if (g.detailRule === 'wrong' && there.length) { const fit = there.filter((A) => truth(c.card, c.fill, A) >= 0.7); if (fit.length === 1) { const k = ITEMS.indexOf(fit[0]); if (k >= 0) sc[k] -= 6; } }
      }
      return sc;
    }
    function best(g, skip) {
      const sc = scores(g);
      const order = ITEMS.map((_, k) => k).filter((k) => !skip(k)).sort((a, b) => sc[b] - sc[a]);
      const top = order.filter((k) => sc[k] >= sc[order[0]] - 0.5).slice(0, 4);
      return pick(g, top.length ? top : order);
    }
    const onCounter = (g, k) => g.slots.some((sl) => sl.status !== 'empty' && (sl.item === k || ITEMS[k].names.some((n) => sameWord(n, sl.word))));
    // the same fill the way a person might put it: a thesaurus neighbor or a plural (for testing the bots' reading)
    function paraphrase(fill, rnd) {
      const gs = GID.get(pk(fill)) || [];
      if (gs.length && rnd() < 0.8) { const g = GROUPS[gs[Math.floor(rnd() * gs.length)]]; return g[Math.floor(rnd() * g.length)]; }
      return /s$/.test(fill) || fill.length < 3 ? 'the ' + fill : fill + 's';
    }

    function step(g) {
      const bots = g.players.map((p, s) => (p.bot ? s : -1)).filter((s) => s >= 0);
      if (!bots.length) return false;
      const people = g.players.length - bots.length, K = g.knower, botK = K != null && g.players[K].bot;
      const act = (seat, a) => g.act(seat, a).ok;
      if (g.phase === 'role') return !people && act(bots.includes(g.suggested) ? g.suggested : bots[0], { t: 'claim' });
      if (g.phase === 'pick') return botK && act(K, { t: 'pick', i: Math.floor(g.rng() * 6) });
      if (g.phase === 'judge') return botK && act(K, { t: 'judge', ok: ITEMS[g.secretItem].names.some((n) => sameWord(n, g.accused.word)) || findThing(g.accused.word) === ITEMS[g.secretItem] });
      if (g.phase === 'end') return false;
      const botClerks = g.guessers().filter((s) => g.players[s].bot);
      if (g.phase === 'sort') {
        for (let i = 0; i < g.slots.length; i++) {
          const sl = g.slots[i];
          if (sl.status !== 'judge' || !botClerks.includes(sl.owner)) continue;
          const t = slotThing(sl), s = t ? truth(g.pending.card, g.pending.fill, t) : null;
          return act(sl.owner, { t: 'keep', slot: i, ok: !(s != null && s <= -0.5) }) || act(sl.owner, { t: 'keep', slot: i, ok: true });   // one item always stays
        }
        return false;
      }
      if (g.proposal) { const s = botClerks.find((b) => !g.proposal.agrees.includes(b)); if (s != null) return act(s, { t: 'agree', word: g.proposal.word }); }
      if (g.phase === 'counter') {
        for (let i = 0; i < g.slots.length; i++) {
          const sl = g.slots[i];
          if (sl.status !== 'empty' || !botClerks.includes(sl.owner)) continue;
          for (let tries = 0; tries < 6; tries++) { const k = best(g, (x) => onCounter(g, x)); if (act(sl.owner, { t: 'write', slot: i, word: ITEMS[k].name })) return true; }
          return false;
        }
        if (botK && g.counterReady()) {
          const c = g.botDetail ? g.botDetail(chooseDetail(g)) : chooseDetail(g);
          if (c === 'redraw') { g.botRedraws = (g.botRedraws || 0) + 1; return act(K, { t: 'redraw' }); }
          g.botRedraws = 0;
          return act(K, { t: 'clue', card: c.card, fill: c.fill });
        }
        return false;
      }
      // out of details: a bot says what it would hand over; people can agree or suggest something else
      if (g.phase === 'accuse' && !g.proposal && botClerks.length) return act(botClerks[0], { t: 'propose', word: ITEMS[best(g, () => false)].name });
      return false;
    }
    return { step, truth, options, scores, chooseDetail, findThing, keys, paraphrase, V, U, known: THINGS.length };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = make;
  else root.LostAndFoundBot = make;
})(typeof window !== 'undefined' ? window : globalThis);
