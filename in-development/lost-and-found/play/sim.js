// Headless check of the rules engine with scripted players: node sim.js [cases per player count]
// There are no bots in Lost & Found (the customer judges every clue in plain English), so the scripted
// players write random suspects, the customer keeps a random legal set, and everyone sometimes tries
// something illegal. Fails loudly if a rule breaks.
const D = require('./engine.js');
const G = +process.argv[2] || 400;
const assert = (c, m) => { if (!c) { throw new Error(m); } };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// the word matcher
const yes = [['washcloth', 'Washcloth'], ['socks', 'sock'], ['a mug', 'mug'], ['the toaster', 'toaster'], ['ice cream cone', 'icecream cone'], ['frying pan', 'fryingpan'], ['jellyfish', 'jely fish'], ['strawberries', 'strawberry'], ['boxes', 'box'], ['pair of sunglasses', 'sunglasses']];
const no = [['carrot', 'parrot'], ['baseball cap', 'baseball bat'], ['cat', 'car'], ['dog', 'dig'], ['mug', 'rug'], ['bee', 'bed'], ['pig', 'pie'], ['', 'cat']];
for (const [a, b] of yes) assert(D.sameWord(a, b), 'should match: ' + a + ' / ' + b);
for (const [a, b] of no) assert(!D.sameWord(a, b), 'should not match: ' + a + ' / ' + b);
assert(D.namesItem('a wet sponge', 'sponge') && D.namesItem('fryingpan', 'frying pan') && !D.namesItem('plant', 'ant') && !D.namesItem('kitchen', 'kite'), 'naming the item');
assert(D.joined('soap and water') && D.joined('wet or dry') && D.joined('not soft') && !D.joined('a wet sponge') && !D.joined('bandana'), 'one-idea check');

// the decks
assert(D.CLUES.length === 100 && D.CLUES.every((c) => c.split('___').length === 2), 'every clue has one blank');
assert(new Set(D.CLUES).size === 100, 'no clue twice');
const all = D.WORD_CARDS.flat();
assert(D.WORD_CARDS.length === 50 && D.WORD_CARDS.every((c) => c.length === 6), '50 cards of six');
assert(new Set(all.map(D.norm)).size === 300, 'no word twice in the deck');
for (const c of D.WORD_CARDS) for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) assert(!D.sameWord(c[i], c[j]), 'near-twins on one card: ' + c[i] + ' / ' + c[j]);

const POOL = all.concat(['towel', 'loofah', 'bath mat', 'robe', 'dish rag', 'napkin', 'handkerchief', 'bandana', 'scarf', 'mitten', 'sponge', 'washrag', 'face cloth']);
let cases = 0, wins = 0, early = 0, refused = 0, judged = 0, writes = 0, clueCount = 0;

for (let n = D.RULES.minPlayers; n <= D.RULES.maxPlayers; n++) {
  for (let g = 0; g < G; g++) {
    const rounds = [4, 5, 6][g % 3];
    const game = new D.Game(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), { rounds, knower: g % n }, { seed: 1 + g * 31 + n });
    let cases_here = 0;
    while (cases_here < 2) {
      const K = game.knower, Gs = game.guessers();
      assert(Gs.length === n - 1 && !Gs.includes(K), 'clerks are everyone but the customer');
      // ---- pick
      assert(game.phase === 'pick', 'a case starts with the pick');
      for (const s of Gs) { const v = game.view(s); assert(v.secret === undefined && v.card === undefined && v.hand === undefined, 'a clerk saw the customer’s card'); }
      assert(game.view(K).card.length === 6 && game.view(K).hand.length === D.RULES.hand, 'the customer sees their card and hand');
      assert(!game.act(Gs[0], { t: 'pick', i: 0 }).ok, 'a clerk picked the item');
      assert(!game.act(K, { t: 'pick', i: 7 }).ok, 'bad pick accepted');
      assert(!game.act(Gs[0], { t: 'write', slot: 0, word: 'x' }).ok, 'wrote before the pick');
      const card = game.view(K).card, secret = card[Math.floor(Math.random() * 6)];
      assert(game.act(K, { t: 'pick', i: card.indexOf(secret) }).ok && game.secret === secret, 'pick');
      assert(game.slots.every((s) => s.status === 'ok' && s.dealt), 'the first four suspects are dealt onto the counter');
      assert(!game.slots.some((s) => D.norm(s.word) === D.norm(secret)), 'the dealt counter holds the lost item');
      const played = new Set();
      let steps = 0;
      while (game.phase === 'counter') {
        assert(steps++ < 5000, 'stuck on the counter');
        // ownership: every board belongs to a clerk, shared as evenly as possible
        const held = {}; Gs.forEach((s) => { held[s] = 0; });
        for (const sl of game.slots) { assert(Gs.includes(sl.owner), 'a board with no clerk'); held[sl.owner]++; }
        if (Gs.length <= D.RULES.slots) { const h = Object.values(held); assert(Math.max(...h) - Math.min(...h) <= 1, 'boards shared unevenly: ' + JSON.stringify(held)); }
        // hidden information
        for (const s of Gs) { const v = game.view(s); assert(v.secret === undefined && v.hand === undefined && v.slots.every((x) => x.secret === undefined), 'a clerk saw hidden information'); }
        // early accusation, now and then
        if (Math.random() < 0.01) {
          const w = Math.random() < 0.4 ? secret : pick(POOL);
          assert(game.act(Gs[0], { t: 'propose', word: w }).ok, 'propose');
          assert(!game.act(K, { t: 'agree' }).ok, 'the customer agreed');
          for (const s of Gs.slice(1)) assert(game.act(s, { t: 'agree', word: w }).ok, 'agree');
          assert(game.phase === 'end' || game.phase === 'judge', 'everyone agreed but no accusation');
          early++;
          break;
        }
        // clerks fill their empty boards
        for (let i = 0; i < game.slots.length; i++) {
          const sl = game.slots[i];
          if (sl.status !== 'empty') continue;
          const other = Gs.find((s) => s !== sl.owner);
          if (other != null) assert(!game.act(other, { t: 'write', slot: i, word: 'spoon' }).ok, 'wrote on someone else’s board');
          assert(!game.act(K, { t: 'write', slot: i, word: 'spoon' }).ok, 'the customer wrote a suspect');
          const taken = game.slots.find((o) => o.status !== 'empty');
          if (taken && Math.random() < 0.2) { assert(!game.act(sl.owner, { t: 'write', slot: i, word: 'The ' + taken.word.toUpperCase() }).ok, 'a duplicate suspect'); refused++; }
          const w = Math.random() < 0.06 ? secret : pick(POOL);
          const r = game.act(sl.owner, { t: 'write', slot: i, word: w });
          if (r.ok) { writes++; assert(sl.status === 'pending', 'written suspect waits for the customer'); }
        }
        // the customer checks each new suspect
        for (let i = 0; i < game.slots.length; i++) {
          const sl = game.slots[i];
          if (sl.status !== 'pending') continue;
          assert(!game.act(Gs[0], { t: 'fit', slot: i, ok: true }).ok, 'a clerk ruled on a suspect');
          if (sl.secret) { assert(!game.act(K, { t: 'fit', slot: i, ok: false }).ok, 'the lost item was ruled out'); assert(game.act(K, { t: 'fit', slot: i, ok: true }).ok, 'fit'); continue; }
          if (Math.random() < 0.25) assert(game.act(K, { t: 'fit', slot: i, ok: false, why: Math.random() < 0.5 ? 'same' : 'fit' }).ok && sl.status === 'empty', 'ruled out');
          else assert(game.act(K, { t: 'fit', slot: i, ok: true }).ok && sl.status === 'ok', 'fits');
        }
        if (!game.counterReady()) { assert(!game.act(K, { t: 'clue', card: game.hand[0], fill: 'kitchen', keep: [0] }).ok, 'a clue with an empty board'); continue; }
        // the customer may throw back the hand once
        if (Math.random() < 0.05) { const r = game.act(K, { t: 'redraw' }); assert(r.ok === (game.redrawsLeft >= 0 && r.ok), 'redraw'); }
        assert(game.redrawsLeft >= 0 && game.redrawsLeft <= D.RULES.redraws, 'redraws');
        assert(game.hand.length === D.RULES.hand && new Set(game.hand).size === D.RULES.hand, 'hand size');
        // illegal clues
        const c = game.hand[0], wrong = game.slots.map((s, i) => (s.secret ? -1 : i)).filter((i) => i >= 0), sec = game.slots.findIndex((s) => s.secret);
        assert(!game.act(Gs[0], { t: 'clue', card: c, fill: 'kitchen', keep: [wrong[0]] }).ok, 'a clerk gave a clue');
        assert(!game.act(K, { t: 'clue', card: c, fill: '', keep: [wrong[0]] }).ok, 'empty blank');
        assert(!game.act(K, { t: 'clue', card: c, fill: 'soap and water', keep: [wrong[0]] }).ok, 'two ideas in one blank');
        assert(!game.act(K, { t: 'clue', card: c, fill: secret, keep: [wrong[0]] }).ok, 'named the lost item');
        assert(!game.act(K, { t: 'clue', card: c, fill: 'kitchen', keep: [0, 1, 2, 3] }).ok, 'a clue false for nothing');
        assert(!game.act(K, { t: 'clue', card: c, fill: 'kitchen', keep: sec >= 0 ? [sec] : [] }).ok, 'a clue true of no wrong suspect');
        if (sec >= 0) assert(!game.act(K, { t: 'clue', card: c, fill: 'kitchen', keep: [wrong[0]] }).ok, 'the lost item went back on the shelf');
        assert(!game.act(K, { t: 'clue', card: 999, fill: 'kitchen', keep: [wrong[0]] }).ok, 'a card not in hand');
        // a legal clue: keep the lost item, at least one wrong suspect, shelve at least one
        const sh = wrong.slice().sort(() => Math.random() - 0.5), k = 1 + Math.floor(Math.random() * (sh.length - 1));   // keep 1 … all but one of the wrong suspects
        const keep = sh.slice(0, k).concat(sec >= 0 ? [sec] : []).sort((a, b) => a - b);
        const card2 = pick(game.hand), before = game.clues.length, keptWords = keep.map((i) => game.slots[i].word);
        assert(!played.has(card2), 'a clue card came back the same case');
        const r = game.act(K, { t: 'clue', card: card2, fill: pick(['kitchen', 'fabric', 'a wet sponge', 'bathroom', 'chef'].filter((f) => !D.namesItem(f, secret))), keep });
        assert(r.ok, 'legal clue refused: ' + r.error);
        played.add(card2); clueCount++;
        assert(game.clues.length === before + 1, 'clue recorded');
        assert(game.clues[before].kept.join() === keptWords.join(), 'the kept suspects stay');
        assert(game.slots.filter((s) => s.status !== 'empty').length === keep.length, 'shelved suspects leave the counter');
        if (game.phase === 'counter') for (const sl of game.slots) if (sl.status === 'empty') assert(Gs.includes(sl.owner), 'an empty board with no clerk');
      }
      // ---- the accusation
      if (game.phase === 'accuse') {
        assert(game.clues.length === rounds, 'clues played: ' + game.clues.length + ' of ' + rounds);
        assert(!game.act(K, { t: 'clue', card: game.hand[0], fill: 'x', keep: [0] }).ok, 'a clue after the last one');
        assert(!game.act(K, { t: 'propose', word: 'mug' }).ok, 'the customer accused');
        const survivors = game.slots.filter((s) => s.status === 'ok').map((s) => s.word);
        const w = Math.random() < 0.5 ? secret : pick(survivors.length ? survivors : POOL);
        if (Gs.length > 1) {
          assert(game.act(Gs[1], { t: 'propose', word: 'decoy' }).ok, 'propose');
          assert(!game.act(Gs[0], { t: 'agree', word: 'something else' }).ok, 'agreed to a changed suggestion');
        }
        assert(game.act(Gs[0], { t: 'propose', word: w }).ok, 'propose');
        for (const s of Gs.slice(1)) assert(game.act(s, { t: 'agree', word: w }).ok, 'agree');
      }
      if (game.phase === 'judge') {
        judged++;
        assert(D.norm(game.accused.word) !== D.norm(secret), 'an exact answer went to the customer');
        assert(!game.act(Gs[0], { t: 'judge', ok: true }).ok, 'a clerk judged');
        assert(game.act(game.knower, { t: 'judge', ok: Math.random() < 0.1 }).ok, 'judge');
      }
      assert(game.phase === 'end' && game.result, 'the case closes');
      if (D.norm(game.accused.word) === D.norm(secret)) assert(game.result.win && game.result.how === 'exact', 'right answer lost');
      const ve = game.view(Gs[0]); assert(ve.secret === secret && ve.card.length === 6, 'the end shows the lost item');
      cases++; if (game.result.win) wins++;
      // ---- another case: the next player is the customer
      const k0 = game.knower;
      assert(!game.act(K, { t: 'pick', i: 0 }).ok || game.phase !== 'end', 'acted after the end');
      assert(game.act(Gs[0], { t: 'again' }).ok && game.knower === (k0 + 1) % n && game.phase === 'pick', 'again rotates the customer');
      cases_here++;
    }
  }
}
const size = JSON.stringify(new D.Game(Array.from({ length: 8 }, (_, i) => ({ name: 'Player ' + i }))).view(0)).length;
console.log('ok · ' + cases + ' cases at 2–8 players · ' + clueCount + ' clues · ' + writes + ' suspects written · ' + early + ' early accusations · ' + judged + ' answers judged by the customer · ' + refused + ' duplicates refused · largest view ' + size + ' bytes');
