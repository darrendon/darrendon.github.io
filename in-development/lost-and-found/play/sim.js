// Headless check of the rules engine with scripted players: node sim.js [games per player count]
// There are no bots in Lost & Found (people judge every detail in plain English), so the scripted players
// write random items, the customer points at a random wrong item, the clerks sort at random, and everyone
// sometimes tries something illegal. Fails loudly if a rule breaks.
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
let cases = 0, wins = 0, early = 0, judged = 0, writes = 0, details = 0, stepBacks = 0, secretShelved = 0, lastStand = 0;

for (let n = D.RULES.minPlayers; n <= D.RULES.maxPlayers; n++) {
  for (let g = 0; g < G; g++) {
    const rounds = [4, 5, 6][g % 3];
    const game = new D.Game(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), { rounds, knower: g % n }, { seed: 1 + g * 31 + n });
    for (let visit = 0; visit < 2; visit++) {
      // ---- who's the customer: anyone can step up, and step back before picking
      assert(game.phase === 'role' && game.knower == null, 'a customer starts with choosing the customer');
      assert(!game.act(0, { t: 'pick', i: 0 }).ok && !game.act(0, { t: 'write', slot: 0, word: 'x' }).ok, 'played before anyone was the customer');
      for (let s = 0; s < n; s++) assert(game.view(s).hand === undefined && game.view(s).secret === undefined, 'cards seen before the deal');
      if (Math.random() < 0.15) {
        const s0 = Math.floor(Math.random() * n);
        assert(game.act(s0, { t: 'claim' }).ok && game.knower === s0, 'claim');
        assert(!game.act((s0 + 1) % n, { t: 'unclaim' }).ok, 'someone else stepped the customer back');
        assert(game.act(s0, { t: 'unclaim' }).ok && game.phase === 'role' && game.suggested === s0, 'step back');
        stepBacks++;
      }
      const K = Math.random() < 0.5 ? game.suggested : Math.floor(Math.random() * n);
      assert(game.act(K, { t: 'claim' }).ok && game.knower === K && game.phase === 'pick', 'claim the customer');
      const Gs = game.guessers();
      assert(Gs.length === n - 1 && !Gs.includes(K), 'the clerks are everyone but the customer');
      for (const s of Gs) { const v = game.view(s); assert(v.secret === undefined && v.card === undefined && v.hand === undefined, 'a clerk saw the customer’s card'); }
      assert(game.view(K).card.length === 6 && game.view(K).hand.length === D.RULES.hand, 'the customer sees their card and hand');
      assert(!game.act(Gs[0], { t: 'pick', i: 0 }).ok, 'a clerk picked the item');
      assert(!game.act(K, { t: 'pick', i: 7 }).ok, 'bad pick accepted');
      const pi = Math.floor(Math.random() * 6);
      assert(game.act(K, { t: 'pick', i: pi }).ok && game.phase === 'counter', 'pick');
      const secret = game.secret;
      assert(game.view(K).secretPic && game.view(K).secret === undefined, 'the customer sees the picture, not the word');
      assert(game.slots.every((s) => s.status === 'ok' && s.dealt), 'the first four items are dealt onto the counter');
      assert(!game.slots.some((s) => D.norm(s.word) === D.norm(secret)), 'the dealt counter holds the lost item');
      const played = new Set();
      let steps = 0, done = false;
      while (!done && (game.phase === 'counter' || game.phase === 'sort')) {
        assert(steps++ < 5000, 'stuck on the counter');
        const held = {}; Gs.forEach((s) => { held[s] = 0; });
        for (const sl of game.slots) { assert(Gs.includes(sl.owner), 'a tag with no clerk'); held[sl.owner]++; }
        if (Gs.length <= D.RULES.slots) { const h = Object.values(held); assert(Math.max(...h) - Math.min(...h) <= 1, 'tags shared unevenly: ' + JSON.stringify(held)); }
        for (const s of Gs) { const v = game.view(s); assert(v.secret === undefined && v.hand === undefined && v.slots.every((x) => x.secret === undefined), 'a clerk saw hidden information'); }
        if (game.phase === 'counter' && Math.random() < 0.01) {   // handing something over early
          const w = Math.random() < 0.4 ? secret : pick(POOL);
          assert(game.act(Gs[0], { t: 'propose', word: w }).ok, 'propose');
          assert(!game.act(K, { t: 'agree' }).ok, 'the customer agreed');
          for (const s of Gs.slice(1)) assert(game.act(s, { t: 'agree', word: w }).ok, 'agree');
          assert(game.phase === 'end' || game.phase === 'judge', 'everyone agreed but nothing was handed over');
          early++; done = true; break;
        }
        // ---- clerks fill their empty tags; items go straight on the counter
        for (let i = 0; i < game.slots.length; i++) {
          const sl = game.slots[i];
          if (sl.status !== 'empty') continue;
          const other = Gs.find((s) => s !== sl.owner);
          if (other != null) assert(!game.act(other, { t: 'write', slot: i, word: 'spoon' }).ok, 'wrote on someone else’s tag');
          assert(!game.act(K, { t: 'write', slot: i, word: 'spoon' }).ok, 'the customer brought something up');
          const taken = game.slots.find((o) => o.status !== 'empty');
          if (taken) assert(!game.act(sl.owner, { t: 'write', slot: i, word: 'The ' + taken.word.toUpperCase() }).ok, 'a duplicate item');
          let tries = 0;
          while (sl.status === 'empty' && tries++ < 20) {
            const w = Math.random() < 0.06 ? secret : pick(POOL);
            if (game.act(sl.owner, { t: 'write', slot: i, word: w }).ok) { writes++; assert(sl.status === 'ok', 'a new item goes straight on the counter'); }
          }
          if (Math.random() < 0.1 && !sl.survived) { assert(game.act(sl.owner, { t: 'unwrite', slot: i }).ok, 'take back'); i--; }
        }
        assert(game.counterReady(), 'the counter didn’t fill');
        // ---- the customer marks a true synonym now and then, and may throw back the hand once
        const typo = game.slots.findIndex((s) => !s.dealt && !s.secret);
        if (typo >= 0 && Math.random() < 0.05 && !game.slots.some((s) => s.secret)) { assert(game.act(K, { t: 'mine', slot: typo }).ok && game.slots[typo].secret, 'mark a synonym'); }
        if (Math.random() < 0.05) game.act(K, { t: 'redraw' });
        assert(game.redrawsLeft >= 0 && game.redrawsLeft <= D.RULES.redraws, 'redraws');
        assert(game.hand.length === D.RULES.hand && new Set(game.hand).size === D.RULES.hand, 'hand size');
        // ---- illegal details
        const c = game.hand[0];
        const fill = pick(FILLS.filter((f) => !D.namesItem(f, secret)));
        assert(!game.act(Gs[0], { t: 'clue', card: c, fill }).ok, 'a clerk gave a detail');
        assert(!game.act(K, { t: 'clue', card: c, fill: '' }).ok, 'empty blank');
        assert(!game.act(K, { t: 'clue', card: c, fill: 'soap and water' }).ok, 'two ideas in one blank');
        assert(!game.act(K, { t: 'clue', card: c, fill: secret }).ok, 'named the lost item');
        assert(!game.act(K, { t: 'clue', card: 999, fill }).ok, 'a card not in hand');
        // ---- a legal detail: nothing to point at, and the game doesn't check what it's true of
        const card2 = pick(game.hand);
        assert(!played.has(card2), 'a detail card came back for the same customer');
        const r = game.act(K, { t: 'clue', card: card2, fill });
        assert(r.ok, 'legal detail refused: ' + r.error);
        played.add(card2); details++;
        assert(game.phase === 'sort' && game.slots.every((s) => s.status === 'judge'), 'the clerks sort the whole counter');
        assert(!game.act(Gs[0], { t: 'write', slot: 0, word: 'kazoo' }).ok, 'wrote while sorting');
        assert(!game.act(Gs[0], { t: 'propose', word: 'kazoo' }).ok, 'handed over while sorting');
        // ---- each clerk decides about their own tags
        const want = {};
        for (let i = 0; i < game.slots.length; i++) {
          const sl = game.slots[i], o = sl.owner;
          assert(sl.status === 'judge', 'a tag waiting to be sorted');
          assert(!game.act(K, { t: 'keep', slot: i, ok: true }).ok, 'the customer sorted the counter');
          const other = Gs.find((s) => s !== o); if (other != null) assert(!game.act(other, { t: 'keep', slot: i, ok: true }).ok, 'sorted someone else’s tag');
          want[i] = sl.secret ? Math.random() < 0.9 : Math.random() < 0.5;
        }
        const words = game.slots.map((s) => game.label(s));
        const order = Object.keys(want).map(Number);
        // one item always stays: shelving all four is refused at the last tag
        if (Math.random() < 0.25 && !order.slice(0, -1).some((i) => game.slots[i].secret)) {
          for (const i of order.slice(0, -1)) assert(game.act(game.slots[i].owner, { t: 'keep', slot: i, ok: false }).ok, 'shelve');
          const z = order[order.length - 1];
          assert(!game.act(game.slots[z].owner, { t: 'keep', slot: z, ok: false }).ok && game.phase === 'sort', 'the whole counter went back to the shelf');
          lastStand++;
        }
        if (order.every((i) => !want[i])) want[pick(order)] = true;
        // change your mind once before the last tag is decided
        if (order.length > 1) { game.act(game.slots[order[0]].owner, { t: 'keep', slot: order[0], ok: !want[order[0]] }); }
        for (const i of order) assert(game.act(game.slots[i].owner, { t: 'keep', slot: i, ok: want[i] }).ok, 'keep');
        const last = game.clues[game.clues.length - 1];
        const lostIt = order.some((i) => !want[i] && words[i] && D.isItem(words[i], game.secretItem) || (!want[i] && game.result && game.result.how === 'shelved'));
        if (game.phase === 'end') {   // the lost item went back on the shelf
          assert(game.result.how === 'shelved' && !game.result.win && game.shelvedWord && lostIt, 'shelving the lost item ends the visit');
          assert(game.view(Gs[0]).secret === secret && game.view(Gs[0]).shelvedWord === game.shelvedWord && !game.view(K).canUndo, 'the end shows what was shelved');
          secretShelved++; done = true; break;
        }
        assert(!lostIt, 'the lost item was shelved and the visit went on');
        assert(last && last.kept.length >= 1, 'one item always stays');
        assert(last.kept.length === order.filter((i) => want[i]).length && last.shelved.length === order.filter((i) => !want[i]).length, 'the clerks’ choices stand');
        for (const i of order) if (!want[i]) assert(last.shelved.includes(words[i]), 'shelved what they shelved');
        if (game.phase === 'counter') for (const sl of game.slots) if (sl.status === 'empty') assert(Gs.includes(sl.owner), 'an empty tag with no clerk');
      }
      // ---- handing it over
      if (game.phase === 'accuse') {
        assert(game.clues.length === rounds, 'details given: ' + game.clues.length + ' of ' + rounds);
        assert(!game.act(K, { t: 'clue', card: game.hand[0], fill: 'x' }).ok, 'a detail after the last one');
        assert(!game.act(K, { t: 'propose', word: 'mug' }).ok, 'the customer handed something over');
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
      assert(game.phase === 'end' && game.result, 'the customer goes home');
      if (game.accused && D.norm(game.accused.word) === D.norm(secret)) assert(game.result.win && game.result.how === 'exact', 'the right item lost');
      const ve = game.view(Gs[0]); assert(ve.secret === secret && ve.card.length === 6, 'the end shows the lost item');
      cases++; if (game.result.win) wins++;
      const k0 = game.knower;
      assert(game.act(Gs[0], { t: 'again' }).ok && game.phase === 'role' && game.suggested === (k0 + 1) % n && game.knower == null, 'the next customer is offered round the table');
    }
  }
}
const g8 = new D.Game(Array.from({ length: 8 }, (_, i) => ({ name: 'Player ' + i }))); g8.act(0, { t: 'claim' });
const size = JSON.stringify(g8.view(0)).length;

// undo: your own last move comes back, bots' moves in between go with it, and nobody else's move can be undone
{
  const g = new D.Game([{ name: 'A' }, { name: 'B' }, { name: 'C' }], {}, { seed: 5 });
  assert(!g.act(0, { t: 'undo' }).ok, 'undo with nothing to undo');
  g.act(0, { t: 'claim' }); assert(g.view(0).canUndo && !g.view(1).canUndo, 'only the mover can undo');
  assert(g.act(0, { t: 'undo' }).ok && g.phase === 'role', 'undo stepping up');
  g.act(0, { t: 'claim' }); const card = g.secretCard; g.act(0, { t: 'pick', i: 2 }); const sec = g.secret;
  assert(g.act(0, { t: 'undo' }).ok && g.phase === 'pick' && g.secretCard === card && g.secret == null, 'undo the pick');
  g.act(0, { t: 'pick', i: 2 }); assert(g.secret === sec, 'same card after undo');
  const hand = g.hand.slice();
  assert(g.act(0, { t: 'clue', card: g.hand[0], fill: 'fabric' }).ok && g.phase === 'sort', 'detail');
  const o = g.slots.findIndex((s) => s.status === 'judge'), own = g.slots[o].owner;
  g.act(own, { t: 'keep', slot: o, ok: false });
  assert(!g.act(0, { t: 'undo' }).ok, 'someone else has moved since');
  assert(g.act(own, { t: 'undo' }).ok && g.slots[o].status === 'judge', 'undo a ruling');
  assert(g.act(0, { t: 'undo' }).ok && g.phase === 'counter' && g.hand.join() === hand.join() && !g.pending, 'undo the detail');
  g.act(0, { t: 'redraw' }); assert(!g.view(0).canUndo, 'throwing back the hand can’t be undone');
  // the customer's yes or no
  const h = new D.Game([{ name: 'A' }, { name: 'B' }], { rounds: 4 }, { seed: 9 });
  h.act(0, { t: 'claim' }); h.act(0, { t: 'pick', i: 0 }); h.act(1, { t: 'propose', word: 'zzz thing' });
  assert(h.phase === 'judge', 'judge'); h.act(0, { t: 'judge', ok: false });
  assert(h.phase === 'end' && h.lost === 1 && h.view(0).canUndo && !h.view(1).canUndo, 'the customer can undo their answer');
  h.act(0, { t: 'undo' }); assert(h.phase === 'judge' && h.lost === 0, 'answer undone'); h.act(0, { t: 'judge', ok: true });
  assert(h.won === 1, 'second answer');
  const e = new D.Game([{ name: 'A' }, { name: 'B' }], {}, { seed: 9 });
  e.act(0, { t: 'claim' }); e.act(0, { t: 'pick', i: 0 }); e.act(1, { t: 'propose', word: e.secret });
  assert(e.phase === 'end' && !e.view(0).canUndo && !e.view(1).canUndo, 'a revealed item can’t be undone');
  // a person seats a bot as the customer; a bot's moves are undone along with the person's
  const b = new D.Game([{ name: 'A' }, { name: 'Bot', bot: true }], {}, { seed: 3 });
  assert(!b.act(0, { t: 'claim', seat: 0 }).ok || b.knower === 0, 'claim for yourself'); b.act(0, { t: 'undo' });
  assert(b.act(0, { t: 'claim', seat: 1 }).ok && b.knower === 1, 'a bot is made the customer');
  let n = 0; while (b.botStep() && n++ < 20);
  assert(b.phase === 'sort' && b.view(0).secretPic === undefined, 'the bot gave a detail and kept its secret');
  const mine = b.slots.findIndex((s) => s.status === 'judge'); b.act(0, { t: 'keep', slot: mine, ok: true });
  while (b.botStep() && n++ < 40);
  assert(b.act(0, { t: 'undo' }).ok && b.slots[mine].status === 'judge', 'undo past the bot’s moves');
  const c = new D.Game([{ name: 'A' }, { name: 'B' }, { name: 'Bot', bot: true }], {}, { seed: 3 });
  assert(!c.act(2, { t: 'claim', seat: 0 }).ok && !c.act(0, { t: 'claim', seat: 1 }).ok, 'only bots can be volunteered, and only by people');
}
// everything the bots know: every card's fill is one idea and the bots never name the lost item
// then all-bot tables: how often the item gets returned, and how often the customer runs out of true things to say
// the bots' reading: words people write, and details the way people phrase them
{
  const B = D.Bot, is = (w, name) => assert((B.findThing(w) || {}).name === name, w + ' should be read as ' + name + ', got ' + (B.findThing(w) || {}).name);
  assert(B.known > 4000, 'the bots know a few thousand things');
  is('wash rag', 'washcloth'); is('coffee mug', 'coffee mug'); is('an old boot', 'boot'); is('hampster', 'hamster'); is('sneakers', 'sneaker'); is('kitchen sink', 'sink'); is('Teddy', 'teddy bear');
  assert(B.findThing('zzzq') === null, 'nonsense is nobody');
  const r = require('./read-test.js')();
  assert(r.ok >= r.total - 6, 'the bots misread too many details:\n' + r.miss.join('\n'));
  var READ = r.ok + ' of ' + r.total + ' test details read right';
}
const BOTN = +process.argv[3] || 3000, U = new Set(Object.values(D.Bot.U));
const botLines = [];
for (const n of [2, 3, 4, 6, 8]) {
  let won = 0, det = 0, last = 0, none = 0;
  for (let k = 0; k < BOTN; k++) {
    const g = new D.Game(Array.from({ length: n }, (_, i) => ({ name: 'Bot ' + i, bot: true })), {}, { seed: k * 13 + n });
    let steps = 0; while (g.phase !== 'end') { assert(g.botStep(), 'the bots got stuck in ' + g.phase); assert(steps++ < 500, 'a bot game ran too long'); }
    for (const s of g.guessers()) assert(g.players[s].bot, 'bot seat');
    if (g.result.win) won++;
    for (const c of g.clues) { det++; if (!U.has(c.fill) && c.fill !== 'something') assert(c.counter.some((w) => !D.isItem(w, g.secretItem) && D.Bot.findThing(w) && D.Bot.truth(c.card, c.fill, D.Bot.findThing(w)) >= 0.7), 'a bot detail fit no wrong item on the counter: ' + c.text); assert(c.fill === 'something' || U.has(c.fill) || D.Bot.truth(c.card, c.fill, D.ITEMS[g.secretItem]) > 0, 'a bot said something untrue of its own item: ' + c.text); assert(!D.joined(c.fill) && !D.namesAny(c.fill, D.ITEMS[g.secretItem].names), 'a bot broke the detail rules: ' + c.text); if (c.fill === 'something') none++; else if (U.has(c.fill)) last++; }
  }
  botLines.push(n + ' bots: ' + Math.round(100 * won / BOTN) + '% returned, ' + (100 * last / det).toFixed(1) + '% last-resort details, ' + (100 * none / det).toFixed(2) + '% blanks');
}
console.log('ok · ' + cases + ' customers at 2–8 players · ' + details + ' details · ' + writes + ' items brought up · ' + stepBacks + ' customers who stepped back · ' + early + ' early hand-overs · ' + judged + ' answers judged by the customer · ' + secretShelved + ' times the clerks shelved the lost item · ' + lastStand + ' tries to clear the whole counter refused · largest view ' + size + ' bytes');

// the same tables with every bot detail reworded the way a person might put it (a thesaurus neighbor or a plural)
let rewon = 0, reshelved = 0;
for (let k = 0; k < BOTN; k++) {
  const g = new D.Game(Array.from({ length: 4 }, (_, i) => ({ name: 'Bot ' + i, bot: true })), {}, { seed: k * 17 + 3 });
  g.botDetail = (c) => { if (c === 'redraw' || c.card === 97 || c.card === 98) return c; const f = D.Bot.paraphrase(c.fill, g.rng); return f && f.length <= D.RULES.maxFill && !D.joined(f) && !D.namesAny(f, D.ITEMS[g.secretItem].names) ? Object.assign({}, c, { fill: f }) : c; };
  let steps = 0; while (g.phase !== 'end') { assert(g.botStep(), 'the bots got stuck on a reworded detail in ' + g.phase); assert(steps++ < 500, 'a reworded game ran too long'); }
  if (g.result.win) rewon++; if (g.result.how === 'shelved') reshelved++;
}
botLines.push('4 bots with every detail reworded: ' + Math.round(100 * rewon / BOTN) + '% returned, ' + (100 * reshelved / BOTN).toFixed(1) + '% lost by shelving the lost item');
botLines.push(READ + ' · ' + D.Bot.known + ' things known');
console.log('bots · ' + BOTN + ' customers per table · ' + botLines.join(' · '));
