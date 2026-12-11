// Headless check of the rules engine: node sim.js [customers per player count] [bot customers per table size]
// Scripted players hold up random things, the customer answers with random cards or says "That's mine!", and
// everyone sometimes tries something illegal. Then all-bot tables report how often the item is found.
// Fails loudly if a rule breaks.
const D = require('./engine.js');
const G = +process.argv[2] || 400;
const assert = (c, m) => { if (!c) { throw new Error(m); } };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// the word matcher
const yes = [['washcloth', 'Washcloth'], ['socks', 'sock'], ['a mug', 'mug'], ['the toaster', 'toaster'], ['ice cream cone', 'icecream cone'], ['frying pan', 'fryingpan'], ['jellyfish', 'jely fish'], ['strawberries', 'strawberry'], ['boxes', 'box'], ['pair of sunglasses', 'sunglasses']];
const no = [['carrot', 'parrot'], ['plate', 'plane'], ['cat', 'car'], ['dog', 'dig'], ['mug', 'rug'], ['bee', 'bed'], ['pig', 'pie'], ['', 'cat']];
for (const [a, b] of yes) assert(D.sameWord(a, b), 'should match: ' + a + ' / ' + b);
for (const [a, b] of no) assert(!D.sameWord(a, b), 'should not match: ' + a + ' / ' + b);
assert(D.namesItem('a wet sponge', 'sponge') && D.namesItem('fryingpan', 'frying pan') && !D.namesItem('plant', 'ant') && !D.namesItem('kitchen', 'kite'), 'naming the item');
assert(D.joined('soap and water') && D.joined('wet or dry') && D.joined('not soft') && !D.joined('a wet sponge') && !D.joined('bandana'), 'one-idea check');

// the decks
assert(D.CLUES.length === 100 && D.CLUES.every((c) => c.split('___').length === 2), 'every detail card has one blank');
assert(new Set(D.CLUES).size === 100, 'no detail card twice');
const all = D.WORD_CARDS.flat();
assert(D.WORD_CARDS.length === 36 && D.WORD_CARDS.every((c) => c.length === 6), '36 cards of six');
assert(new Set(all.map(D.norm)).size === 216, 'no picture twice in the deck');
{ const seen = new Map(); D.ITEMS.forEach((it, i) => it.names.forEach((n) => { const k = D.norm(n); assert(!seen.has(k) || seen.get(k) === i, 'one name on two pictures: ' + n); seen.set(k, i); })); }
for (const c of D.WORD_CARDS) for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) assert(!D.sameWord(c[i], c[j]), 'near-twins on one card: ' + c[i] + ' / ' + c[j]);

const POOL = all.concat(['towel', 'loofah', 'bath mat', 'robe', 'dish rag', 'napkin', 'handkerchief', 'bandana', 'scarf', 'mitten', 'sponge', 'washrag', 'face cloth']);
const FILLS = ['kitchen', 'fabric', 'a wet sponge', 'bathroom', 'chef', 'a drawer'];

let cases = 0, wins = 0, judged = 0, holds = 0, answers = 0, stepBacks = 0, outs = 0, size = 0;
for (let N = 2; N <= 8; N++) {
  for (let r = 0; r < G; r++) {
    const tries = [8, 10, 12][r % 3];
    const game = new D.Game(Array.from({ length: N }, (_, i) => ({ name: 'P' + i })), { tries }, { seed: N * 1000 + r + 1 });
    assert(game.tries === tries, 'tries option');
    for (let c = 0; c < 2; c++) {   // two customers in a row at each table
      // ---- someone steps up
      assert(game.phase === 'role' && game.knower == null, 'a new customer starts with no one in the role');
      assert(!game.act(0, { t: 'pick', i: 0 }).ok, 'picked before anyone stepped up');
      const K = Math.random() < 0.6 ? game.suggested : Math.floor(Math.random() * N);
      assert(game.act(K, { t: 'claim' }).ok && game.knower === K && game.phase === 'pick', 'claim');
      if (Math.random() < 0.15) { assert(game.act(K, { t: 'unclaim' }).ok && game.phase === 'role', 'step back'); stepBacks++; assert(game.act(K, { t: 'claim' }).ok, 're-claim'); }
      const Gs = game.guessers();
      assert(Gs.length === N - 1 && !Gs.includes(K) && Gs.includes(game.asker), 'clerks and the first asker');
      assert(!game.act(Gs[0], { t: 'pick', i: 0 }).ok, 'a clerk picked the lost item');
      assert(!game.act(K, { t: 'pick', i: 9 }).ok, 'picked off the card');
      assert(game.act(K, { t: 'pick', i: Math.floor(Math.random() * 6) }).ok && game.phase === 'ask', 'pick');
      const secret = game.secret;
      for (const s of Gs) { const v = game.view(s); assert(v.secret === undefined && v.secretPic === undefined && v.hand === undefined, 'a clerk saw hidden information'); }
      assert(game.view(K).secretPic && game.view(K).secret === undefined && game.view(K).hand.length === D.RULES.hand, 'the customer sees the picture and their hand');
      const askers = [];
      while (game.phase === 'ask') {
        const a = game.asker; askers.push(a);
        // ---- illegal holds
        assert(!game.act(K, { t: 'hold', word: 'sock' }).ok, 'the customer held something up');
        const other = Gs.find((s) => s !== a); if (other != null) assert(!game.act(other, { t: 'hold', word: 'sock' }).ok, 'held up out of turn');
        assert(!game.act(a, { t: 'hold', word: '  ' }).ok, 'an empty tag');
        if (game.history.length) assert(!game.act(a, { t: 'hold', word: game.history[0].word.toUpperCase() }).ok, 'held up the same thing twice');
        assert(!game.act(K, { t: 'clue', card: game.hand[0], fill: 'x' }).ok, 'answered before anything was held up');
        // ---- hold something up
        let w; do { w = Math.random() < 0.05 ? secret : pick(POOL); } while (game.history.some((h) => D.sameWord(h.word, w)));
        assert(game.act(a, { t: 'hold', word: w }).ok, 'hold');
        holds++;
        if (game.phase === 'end') { assert(D.isItem(w, game.secretItem) && game.result.win && game.result.how === 'exact', 'found it word for word'); break; }
        assert(game.phase === 'answer' && game.current.word === w, 'the customer takes a look');
        assert(!game.act(a, { t: 'clue', card: game.hand[0], fill: 'fabric' }).ok && !game.act(a, { t: 'mine' }).ok, 'a clerk answered');
        // ---- illegal answers
        const card = pick(game.hand), fill = pick(FILLS.filter((f) => !D.namesItem(f, secret)));
        assert(!game.act(K, { t: 'clue', card: 999, fill }).ok, 'a card not in hand');
        assert(!game.act(K, { t: 'clue', card, fill: '' }).ok, 'empty blank');
        assert(!game.act(K, { t: 'clue', card, fill: 'soap and water' }).ok, 'two ideas in one blank');
        assert(!game.act(K, { t: 'clue', card, fill: secret }).ok, 'named the lost item');
        if (Math.random() < 0.05 && game.redrawsLeft) { const before = game.hand.join(); assert(game.act(K, { t: 'redraw' }).ok && game.hand.join() !== before && game.redrawsLeft === 0, 'throw back the hand'); assert(!game.act(K, { t: 'redraw' }).ok, 'threw back twice'); }
        // ---- answer
        if (Math.random() < 0.03) { assert(game.act(K, { t: 'mine' }).ok && game.result.win && game.result.how === 'judged', 'that’s mine'); judged++; break; }
        const used = game.triesUsed(), c2 = pick(game.hand);
        assert(game.act(K, { t: 'clue', card: c2, fill }).ok, 'answer');
        answers++;
        assert(!game.hand.includes(c2) && game.hand.length === D.RULES.hand, 'play one, draw one');
        const last = game.history[game.history.length - 1];
        assert(last.word === w && last.fill === fill && last.text === D.fillClue(D.CLUES[c2], fill) && game.triesUsed() === used + 1, 'the answer is on record');
        if (game.phase === 'end') { assert(game.triesUsed() === tries && !game.result.win && game.result.how === 'out', 'out of tries'); outs++; break; }
        assert(game.phase === 'ask' && game.asker !== a || Gs.length === 1, 'the turn passes to the next clerk');
      }
      // turns go round the clerks in order
      for (let k = 1; k < askers.length; k++) assert(askers[k] === Gs[(Gs.indexOf(askers[k - 1]) + 1) % Gs.length], 'turn order');
      assert(game.phase === 'end' && game.result, 'the customer goes home');
      assert(game.triesUsed() <= tries, 'more tries than allowed');
      const ve = game.view(Gs[0]); assert(ve.secret === secret && ve.card.length === 6 && ve.cardHit >= 0, 'the end shows the lost item');
      cases++; if (game.result.win) wins++;
      size = Math.max(size, JSON.stringify(game.view(K)).length);
      const k0 = game.knower;
      assert(game.act(Gs[0], { t: 'again' }).ok && game.phase === 'role' && game.suggested === (k0 + 1) % N, 'next customer');
    }
  }
}

// undo: your own last move comes back, bots' moves in between go with it, and nobody else's move can be undone
{
  const g = new D.Game([{ name: 'A' }, { name: 'B' }, { name: 'C' }], {}, { seed: 5 });
  assert(!g.act(0, { t: 'undo' }).ok, 'undo with nothing to undo');
  g.act(0, { t: 'claim' }); assert(g.view(0).canUndo && !g.view(1).canUndo, 'only the mover can undo');
  assert(g.act(0, { t: 'undo' }).ok && g.phase === 'role', 'undo stepping up');
  g.act(0, { t: 'claim' }); g.act(0, { t: 'pick', i: 2 }); const sec = g.secret;
  assert(g.act(0, { t: 'undo' }).ok && g.phase === 'pick' && g.secret == null, 'undo the pick');
  g.act(0, { t: 'pick', i: 2 }); assert(g.secret === sec, 'same card after undo');
  const a = g.asker; g.act(a, { t: 'hold', word: 'sock' });
  assert(g.act(a, { t: 'undo' }).ok && g.phase === 'ask' && !g.current, 'undo holding something up');
  g.act(a, { t: 'hold', word: 'sock' }); const hand = g.hand.slice();
  g.act(0, { t: 'clue', card: g.hand[0], fill: 'fabric' });
  assert(!g.act(a, { t: 'undo' }).ok, 'someone else has moved since');
  assert(g.act(0, { t: 'undo' }).ok && g.phase === 'answer' && g.hand.join() === hand.join() && g.history.length === 0, 'undo an answer');
  g.act(0, { t: 'redraw' }); assert(!g.view(0).canUndo, 'throwing back the hand can’t be undone');
  g.act(0, { t: 'mine' }); assert(g.phase === 'end' && g.view(0).canUndo && !g.view(1).canUndo, 'the customer can undo “That’s mine!”');
  g.act(0, { t: 'undo' }); assert(g.phase === 'answer' && g.won === 0, '“That’s mine!” undone');
  const e = new D.Game([{ name: 'A' }, { name: 'B' }], {}, { seed: 9 });
  e.act(0, { t: 'claim' }); e.act(0, { t: 'pick', i: 0 }); e.act(1, { t: 'hold', word: e.secret });
  assert(e.phase === 'end' && !e.view(0).canUndo && !e.view(1).canUndo, 'a revealed item can’t be undone');
  // a person seats a bot as the customer; a bot's moves are undone along with the person's
  const b = new D.Game([{ name: 'A' }, { name: 'Bot', bot: true }], {}, { seed: 3 });
  assert(b.act(0, { t: 'claim', seat: 1 }).ok && b.knower === 1, 'a bot is made the customer');
  let n = 0; while (b.botStep() && n++ < 20);
  assert(b.phase === 'ask' && b.asker === 0 && b.view(0).secretPic === undefined, 'the bot picked and kept its secret');
  b.act(0, { t: 'hold', word: 'zzz thing' }); while (b.botStep() && n++ < 40);
  assert(b.phase === 'ask' && b.history.length === 1 && b.history[0].text, 'the bot answered');
  assert(b.act(0, { t: 'undo' }).ok && b.phase === 'ask' && b.history.length === 0, 'undo past the bot’s answer');
  const c = new D.Game([{ name: 'A' }, { name: 'B' }, { name: 'Bot', bot: true }], {}, { seed: 3 });
  assert(!c.act(2, { t: 'claim', seat: 0 }).ok && !c.act(0, { t: 'claim', seat: 1 }).ok, 'only bots can be volunteered, and only by people');
}

// the bots' reading: words people write, and details the way people phrase them
{
  const B = D.Bot, is = (w, name) => assert((B.findThing(w) || {}).name === name, w + ' should be read as ' + name + ', got ' + (B.findThing(w) || {}).name);
  assert(B.known > 4000, 'the bots know a few thousand things');
  is('wash rag', 'washcloth'); is('coffee mug', 'coffee mug'); is('an old boot', 'boot'); is('hampster', 'hamster'); is('sneakers', 'sneaker'); is('kitchen sink', 'sink'); is('Teddy', 'teddy bear'); is('can', 'can');
  assert(B.findThing('zzzq') === null, 'nonsense is nobody');
  const r = require('./read-test.js')();
  assert(r.ok >= r.total - 6, 'the bots misread too many details:\n' + r.miss.join('\n'));
  var READ = r.ok + ' of ' + r.total + ' test details read right';
}

// all-bot tables: how often the clerks find it, and whether the customer ever says anything untrue of its own item
const BOTN = +process.argv[3] || 600, U = new Set(Object.values(D.Bot.U)), botLines = [];
const playBots = (n, seed, tries, reword) => {
  const g = new D.Game(Array.from({ length: n }, (_, i) => ({ name: 'Bot ' + i, bot: true })), { tries }, { seed });
  if (reword) g.botDetail = (c) => { if (c === 'redraw' || c.card === 97 || c.card === 98) return c; const f = D.Bot.paraphrase(c.fill, g.rng); return f && f.length <= D.RULES.maxFill && !D.joined(f) && !D.namesAny(f, D.ITEMS[g.secretItem].names) ? Object.assign({}, c, { fill: f }) : c; };
  let steps = 0; while (g.phase !== 'end') { assert(g.botStep(), 'the bots got stuck in ' + g.phase); assert(steps++ < 400, 'a bot game ran too long'); }
  return g;
};
for (const n of [2, 4, 8]) {
  let won = 0, det = 0, last = 0, used = 0;
  for (let k = 0; k < BOTN; k++) {
    const g = playBots(n, k * 13 + n, D.RULES.tries, false);
    if (g.result.win) { won++; used += g.triesUsed(); }
    for (const h of g.history) if (h.text) {
      det++;
      assert(!D.joined(h.fill) && !D.namesAny(h.fill, D.ITEMS[g.secretItem].names), 'a bot broke the detail rules: ' + h.text);
      if (U.has(h.fill) || h.fill === 'something') last++;
      else assert(D.Bot.truth(h.card, h.fill, D.ITEMS[g.secretItem]) > 0, 'a bot said something untrue of its own item: ' + h.text);
    }
  }
  botLines.push(n + ' bots: ' + Math.round(100 * won / BOTN) + '% found (in ' + (used / Math.max(1, won)).toFixed(1) + ' tries on average), ' + (100 * last / det).toFixed(1) + '% last-resort answers');
}
{ let won = 0; for (let k = 0; k < BOTN; k++) if (playBots(4, k * 17 + 3, D.RULES.tries, true).result.win) won++; botLines.push('4 bots with every answer reworded: ' + Math.round(100 * won / BOTN) + '% found'); }
botLines.push(READ + ' · ' + D.Bot.known + ' things known');

console.log('ok · ' + cases + ' customers at 2–8 players · ' + holds + ' things held up · ' + answers + ' answers · ' + judged + ' “That’s mine!” · ' + outs + ' run out of tries · ' + stepBacks + ' customers who stepped back · largest view ' + size + ' bytes');
console.log('bots · ' + BOTN + ' customers per table · ' + D.RULES.tries + ' tries · ' + botLines.join(' · '));
