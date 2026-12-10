/* Lost & Found — the bots. They only know what items.js says about the pictures on the cards.
   As the customer a bot picks the detail card and wrong item whose shared fact rules out the most pictures.
   As a clerk it scores every picture against the details so far (a fill it recognises counts for or against;
   one it doesn't still tells it the lost item shares something with the item pointed at), brings up its best
   guesses, sorts its own tags and, when only bots are behind the counter, hands over its top pick. With people
   behind the counter the bots agree with whatever a person suggests. */
(function (root) {
  'use strict';
  function make(E) {
    const { ITEMS, CLUES, norm, joined, namesAny, itemOf, sameWord, RULES } = E;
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
    const lookup = (list) => { const m = new Map(); list.forEach((w, i) => { if (w) m.set(norm(w), i); }); return m; };
    const SIZEOF = lookup(SIZE), HEAVYOF = lookup(HEAVY), PRICEOF = lookup(PRICE);
    const FITOF = new Map(Object.entries(FIT).map(([l, w]) => [norm(w), +l]));
    const ERAOF = new Map(Object.entries(ERA).map(([w, l]) => [norm(w), l]));
    const COLOROF = new Map(Object.entries(COLOR).map(([c, w]) => [norm(w), c])), SHAPEOF = new Map(Object.entries(SHAPE).map(([c, w]) => [norm(w), c]));
    const EXTRAOF = new Map(Object.entries(EXTRA).map(([w, l]) => [norm(w), l]));
    const item = (w) => { const i = itemOf(w); return i < 0 ? null : ITEMS[i]; };
    const level = (fill, table, key) => { const n = norm(fill); if (table.has(n)) return table.get(n); const it = item(fill); if (it && it[key] != null) return it[key]; return key !== 'price' && key !== 'era' && EXTRAOF.has(n) ? EXTRAOF.get(n) : null; };
    const cmp = (a, b, dir) => (a == null || b == null || a === b ? null : dir > 0 ? a > b : a < b);
    const NUM = { 15: ['size', SIZEOF, 1], 16: ['size', SIZEOF, -1], 17: ['weight', HEAVYOF, 1], 18: ['weight', HEAVYOF, -1], 20: ['size', SIZEOF, 1], 19: ['size', FITOF, -1], 88: ['price', PRICEOF, -1], 89: ['price', PRICEOF, 1], 75: ['era', ERAOF, -1] };
    const LAD = { 15: SIZE, 16: SIZE, 17: HEAVY, 18: HEAVY, 20: SIZE, 88: PRICE, 89: PRICE };
    // every card's known fills, and how many pictures each is true of
    const SETS = {}, COUNT = {};
    for (const c in V) { COUNT[c] = new Map(); SETS[c] = ITEMS.map((t) => { const s = new Set(V[c](t).map(norm)); s.forEach((v) => COUNT[c].set(v, (COUNT[c].get(v) || 0) + 1)); return s; }); }
    const idx = new Map(ITEMS.map((t, i) => [t, i]));
    const colorsOf = (fill) => { const n = norm(fill); if (COLOR[n]) return [n]; if (COLOROF.has(n)) return [COLOROF.get(n)]; const it = item(fill); return it ? D(it, 'col').filter((c) => c !== 'many') : null; };
    const shapesOf = (fill) => { const n = norm(fill); if (SHAPE[n]) return [n]; if (SHAPEOF.has(n)) return [SHAPEOF.get(n)]; const it = item(fill); return it && D(it, 'shape').length ? D(it, 'shape') : null; };

    // is this detail true of this picture? true, false, or null when the bot can't tell
    function truth(card, fill, t) {
      if (NUM[card]) { const [key, table, dir] = NUM[card]; return cmp(t[key], level(fill, table, key), dir); }
      if (card === 11) { const c = colorsOf(fill); return !c || !c.length || D(t, 'col').includes('many') ? null : c.some((x) => D(t, 'col').includes(x)); }
      if (card === 12) { const c = shapesOf(fill); return c ? c.some((x) => D(t, 'shape').includes(x)) : null; }
      if (card === 97 || card === 98) { const l = norm(fill); if (l.length !== 1) return null; const n = norm(t.name); return card === 97 ? n.includes(l) : n[0] === l; }
      if (!V[card]) return null;
      const n = norm(fill);
      if (SETS[card][idx.get(t)].has(n)) return true;
      return COUNT[card].has(n) ? false : null;
    }
    const TALLY = new Map();
    const tally = (card, fill) => { const key = card + '|' + norm(fill); if (!TALLY.has(key)) TALLY.set(key, ITEMS.reduce((k, t) => k + (truth(card, fill, t) === true ? 1 : 0), 0)); return TALLY.get(key); };
    // every fill the bot could give on this card that is true of the lost item S and of the wrong item A
    function options(card, S, A, word) {
      const out = [], add = (fill) => out.push({ fill, count: tally(card, fill) });
      if (card === 97 || card === 98) {
        const a = norm(S.name), b = norm(A ? A.name : word);
        if (card === 98) { if (a[0] === b[0]) add(a[0].toUpperCase()); }
        else for (const l of new Set(a)) if (b.includes(l) && /[a-z]/.test(l)) add(l.toUpperCase());
        return out;
      }
      if (!A) return out;
      if (LAD[card]) { const [key, , dir] = NUM[card]; LAD[card].forEach((w, l) => { if (w && cmp(S[key], l, dir) && cmp(A[key], l, dir)) add(w); }); return out; }
      if (card === 19) { for (const l in FIT) if (S.size < +l && A.size < +l) add(FIT[l]); return out; }
      if (card === 75) { ERAX.forEach((w, l) => { if (w && S.era != null && A.era != null && S.era < l && A.era < l) add(w); }); return out; }
      if (card === 11) { for (const c of D(S, 'col')) if (COLOR[c] && D(A, 'col').includes(c)) add(COLOR[c]); return out; }
      if (card === 12) { for (const c of D(S, 'shape')) if (SHAPE[c] && D(A, 'shape').includes(c)) add(SHAPE[c]); return out; }
      if (!V[card]) return out;
      const a = SETS[card][idx.get(A)];
      for (const v of V[card](S)) if (a.has(norm(v))) out.push({ fill: v, count: COUNT[card].get(norm(v)) });
      return out;
    }
    const shares = (card, t, A) => { if (!V[card] || !A) return false; const a = SETS[card][idx.get(A)]; for (const v of SETS[card][idx.get(t)]) if (a.has(v)) return true; return false; };
    const slotItem = (sl) => (sl.item != null ? ITEMS[sl.item] : item(sl.word));
    const pick = (g, a) => a[Math.floor(g.rng() * a.length)];

    function chooseDetail(g) {
      const S = ITEMS[g.secretItem], used = new Set(g.clues.map((c) => norm(c.fill))), cands = [], last = [];
      const legal = (card, fill) => fill && fill.length <= RULES.maxFill && !joined(fill) && !namesAny(fill, S.names) && !used.has(norm(fill)) && !(/\b(a|an) ___/.test(CLUES[card]) && /^([aeiou]|a |an |the )/i.test(fill));
      g.slots.forEach((sl, i) => {
        if (sl.status !== 'ok' || sl.secret) return;
        const A = slotItem(sl); if (A === S) return;
        for (const card of g.hand) {
          for (const o of options(card, S, A, sl.word)) if (legal(card, o.fill) && o.count >= 1) cands.push({ card, anchor: i, fill: o.fill, count: o.count });
          if (U[card] && legal(card, U[card])) last.push({ card, anchor: i, fill: U[card] });
        }
      });
      if (cands.length) { const min = Math.min(...cands.map((c) => c.count)); return pick(g, cands.filter((c) => c.count <= min * 1.4 + 1)); }
      if ((g.botRedraws || 0) < 6) return 'redraw';   // a bot with nothing true to say may throw back its hand up to six times a detail
      if (last.length) return pick(g, last);
      const i = g.slots.findIndex((sl) => sl.status === 'ok' && !sl.secret);
      return { card: g.hand.find((c) => c !== 97 && c !== 98 && !/\b(a|an) ___/.test(CLUES[c])) || g.hand[0], anchor: i, fill: 'something' };
    }
    // how well every picture fits the details so far; pictures the customer pointed at are out
    function scores(g) {
      const sc = ITEMS.map(() => 0);
      for (const c of g.clues) {
        const A = item(c.anchorWord);
        ITEMS.forEach((t, k) => { const tr = truth(c.card, c.fill, t); sc[k] += tr === true ? 3 : tr === false ? -4 : shares(c.card, t, A) ? 1 : 0; });
        if (A) sc[idx.get(A)] -= 99;
      }
      return sc;
    }
    function best(g, skip) {
      const sc = scores(g), order = ITEMS.map((_, k) => k).filter((k) => !skip(k)).sort((a, b) => sc[b] - sc[a]);
      const top = order.filter((k) => sc[k] >= sc[order[0]] - 1).slice(0, 4);
      return pick(g, top.length ? top : order);
    }
    const onCounter = (g, k) => g.slots.some((sl) => sl.status !== 'empty' && (sl.item === k || ITEMS[k].names.some((n) => sameWord(n, sl.word))));

    function step(g) {
      const bots = g.players.map((p, s) => (p.bot ? s : -1)).filter((s) => s >= 0);
      if (!bots.length) return false;
      const people = g.players.length - bots.length, K = g.knower, botK = K != null && g.players[K].bot;
      const act = (seat, a) => g.act(seat, a).ok;
      if (g.phase === 'role') return !people && act(bots.includes(g.suggested) ? g.suggested : bots[0], { t: 'claim' });
      if (g.phase === 'pick') return botK && act(K, { t: 'pick', i: Math.floor(g.rng() * 6) });
      if (g.phase === 'judge') return botK && act(K, { t: 'judge', ok: ITEMS[g.secretItem].names.some((n) => sameWord(n, g.accused.word)) });
      if (g.phase === 'end') return false;
      const clerks = g.guessers(), botClerks = clerks.filter((s) => g.players[s].bot), peopleClerks = clerks.length - botClerks.length;
      if (g.phase === 'sort') {
        for (let i = 0; i < g.slots.length; i++) {
          const sl = g.slots[i];
          if (sl.status !== 'judge' || !botClerks.includes(sl.owner)) continue;
          const t = slotItem(sl), tr = t ? truth(g.pending.card, g.pending.fill, t) : null;
          return act(sl.owner, { t: 'keep', slot: i, ok: tr !== false });
        }
        return false;
      }
      if (g.proposal) {   // agree with a person's suggestion, or with the lead bot when only bots are clerks
        const s = botClerks.find((b) => !g.proposal.agrees.includes(b));
        if (s != null && (!g.players[g.proposal.by].bot || !peopleClerks)) return act(s, { t: 'agree', word: g.proposal.word });
      }
      if (g.phase === 'counter') {
        for (let i = 0; i < g.slots.length; i++) {
          const sl = g.slots[i];
          if (sl.status !== 'empty' || !botClerks.includes(sl.owner)) continue;
          for (let tries = 0; tries < 6; tries++) { const k = best(g, (x) => onCounter(g, x)); if (act(sl.owner, { t: 'write', slot: i, word: ITEMS[k].name })) return true; }
          return false;
        }
        if (botK && g.counterReady()) {
          const c = chooseDetail(g);
          if (c === 'redraw') { g.botRedraws = (g.botRedraws || 0) + 1; return act(K, { t: 'redraw' }); }
          g.botRedraws = 0;
          return act(K, { t: 'clue', card: c.card, fill: c.fill, anchor: c.anchor });
        }
        return false;
      }
      if (g.phase === 'accuse' && !g.proposal && !peopleClerks && botClerks.length) return act(botClerks[0], { t: 'propose', word: ITEMS[best(g, () => false)].name });
      return false;
    }
    return { step, truth, options, scores, chooseDetail, V, U };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = make;
  else root.LostAndFoundBot = make;
})(typeof window !== 'undefined' ? window : globalThis);
