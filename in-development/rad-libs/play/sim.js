// Headless check of the rules engine with scripted players: node sim.js [games per player count]
// There are no bots in Rad Libs (writers write real words about the secret word), so the scripted players
// write random legal words, the guesser flips a random number of cards and guesses right or wrong, and
// everyone sometimes tries something illegal. Fails loudly if a rule breaks.
const D = require('./engine.js');
const G = +process.argv[2] || 300;
const assert = (c, m) => { if (!c) throw new Error(m); };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// the decks
assert(D.SENTENCES.length === 175, '175 sentence cards');
assert(D.SENTENCES.every((s) => s.text.split('★').length === 2 && s.text.split('___').length === 2), 'every sentence has one ★ and one blank');
assert(new Set(D.SENTENCES.map((s) => s.text)).size === 175, 'no sentence twice');
const by = (t) => D.SENTENCES.filter((s) => s.type === t).length;
assert(by('opening') === 35 && by('middle') === 105 && by('ending') === 35, 'five six-player games of each type');
assert(D.SENTENCES.every((s) => !/\b(a|an) ★/i.test(s.text)), 'no “a ★”: a/an would be wrong for half the words');
const all = D.WORD_CARDS.flat();
assert(D.WORD_CARDS.length === 50 && D.WORD_CARDS.every((c) => c.length === 6), '50 cards of six');
assert(new Set(all.map(D.norm)).size === 300, 'no secret word twice');

// the word rules
const ok = [['lava', 'volcano'], ['grumpy', 'volcano'], ['explode', 'volcano'], ['explosively', 'volcano'], ['bowl', 'owl'], ['icy', 'iceberg'], ['save', 'goalie'], ['sticky', 'jelly bean']];
const bad = [['volcano', 'volcano'], ['volcanoes', 'volcano'], ['sunny', 'sun'], ['jelly', 'jellyfish'], ['cream', 'ice cream cone'], ['goal', 'goalie'], ['hot lava', 'volcano'], ['', 'sun'], ['l4va', 'volcano']];
for (const [w, s] of ok) assert(!D.wordWhy(w, s), 'should be allowed: ' + w + ' for ' + s + ' (' + D.wordWhy(w, s) + ')');
for (const [w, s] of bad) assert(D.wordWhy(w, s), 'should be refused: ' + w + ' for ' + s);
assert(D.sameWord('Penguins', 'penguin') && D.sameWord('the volcano', 'volcano') && D.sameWord('volcanoe', 'volcano') && !D.sameWord('shark', 'snail'), 'guess matching');

const WORDS = ['grumpy', 'loudly', 'erupt', 'lava', 'sparkly', 'quickly', 'swim', 'fish', 'sticky', 'sing', 'shiny', 'happily'];
let games = 0, rounds = 0, refused = 0, early = 0, late = 0, misses = 0, judged = 0;
const dist = {};
for (let n = D.RULES.minPlayers; n <= D.RULES.maxPlayers; n++) {
  for (let g = 0; g < G; g++) {
    const game = new D.Game(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), {});
    const seen = new Set();
    let steps = 0;
    while (game.phase !== 'over') {
      assert(++steps < 2000, 'game stuck in ' + game.phase);
      const r = (seat, a) => { const res = game.act(seat, a); if (!res.ok) refused++; return res; };
      if (Math.random() < 0.15) r(Math.floor(Math.random() * n), pick([{ t: 'flip' }, { t: 'guess', word: 'x' }, { t: 'pick', i: 9 }, { t: 'write', slot: 0, word: 'two words' }, { t: 'again' }]));
      const gs = game.guesser, W = game.writers();
      for (let s = 0; s < n; s++) {               // nobody sees what they shouldn't
        const v = game.view(s);
        if (s === gs && ['pick', 'write', 'story'].includes(game.phase)) assert(v.secret === undefined && v.card === undefined, 'guesser saw the word');
        v.slots.forEach((sl, k) => { if (!sl.up) { assert(sl.text === undefined, 'a face-down sentence leaked'); if (sl.writer !== s) assert(sl.word === undefined, 'someone saw another writer’s word'); } });
      }
      if (game.phase === 'pick') {
        assert(!game.act(W[0], { t: 'pick', i: 0 }).ok, 'a writer picked the number');
        assert(r(gs, { t: 'pick', i: Math.floor(Math.random() * 6) }).ok, 'pick');
        const K = (n - 1) * (n === 3 ? 2 : 1);
        assert(game.slots.length === K, 'dealt ' + game.slots.length + ' cards at ' + n + ' players');
        assert(game.slots[0] && D.SENTENCES[game.slots[0].card].type === 'opening' && D.SENTENCES[game.slots[K - 1].card].type === 'ending', 'story order');
        assert(game.slots.every((s, k) => s.writer === W[k % W.length] && s.writer !== gs), 'dealt clockwise from the guesser');
        for (const s of game.slots) { assert(!seen.has(s.card), 'a sentence card came up twice in one game'); seen.add(s.card); }
      } else if (game.phase === 'write') {
        const open = game.slots.map((s, k) => k).filter((k) => !game.slots[k].word);
        const k = pick(open), s = game.slots[k];
        assert(!game.act(gs, { t: 'write', slot: k, word: 'lava' }).ok, 'the guesser wrote');
        const other = W.find((w) => w !== s.writer);
        if (other != null && n > 3) assert(!game.act(other, { t: 'write', slot: k, word: 'lava' }).ok, 'wrote on someone else’s card');
        assert(!game.act(s.writer, { t: 'write', slot: k, word: game.secret }).ok, 'wrote the secret word');
        assert(!game.act(s.writer, { t: 'write', slot: k, word: 'two words' }).ok, 'wrote two words');
        if (Math.random() < 0.1 && open.length > 1) { game.act(s.writer, { t: 'write', slot: k, word: 'lava' }); assert(r(s.writer, { t: 'unwrite', slot: k }).ok && !game.slots[k].word, 'take it back'); }
        else { let w = pick(WORDS); while (D.wordWhy(w, game.secret)) w = pick(WORDS); assert(r(s.writer, { t: 'write', slot: k, word: w }).ok, 'write'); }
      } else if (game.phase === 'story') {
        if (!game.flipped) { assert(!game.act(gs, { t: 'guess', word: game.secret }).ok, 'guessed before a card was up'); assert(r(gs, { t: 'flip' }).ok, 'flip'); continue; }
        assert(!game.act(W[0], { t: 'flip' }).ok, 'a writer flipped');
        if (game.flipped < game.slots.length && Math.random() < 0.6) { r(gs, { t: 'flip' }); continue; }
        const right = Math.random() < 0.6, fuzzy = Math.random() < 0.3;
        const word = right ? (fuzzy ? game.secret + 's' : game.secret.toUpperCase()) : pick(WORDS.concat(['no idea']));
        const wasEarly = game.flipped < game.slots.length, before = game.stars;
        assert(r(gs, { t: 'guess', word }).ok, 'guess');
        if (game.phase === 'judge') {
          judged++;
          assert(!game.act(gs, { t: 'judge', ok: true }).ok, 'the guesser judged their own guess');
          const yes = Math.random() < 0.3; assert(r(pick(W), { t: 'judge', ok: yes }).ok, 'judge');
          assert(game.stars - before === (yes ? (wasEarly ? 2 : 1) : 0), 'stars after judging');
          yes ? (wasEarly ? early++ : late++) : misses++;
        } else {
          assert(right, 'a wrong guess matched: ' + word + ' / ' + game.secret);
          assert(game.stars - before === (wasEarly ? D.RULES.early : D.RULES.late), 'stars');
          wasEarly ? early++ : late++;
        }
        assert(game.phase === 'result' && game.flipped === game.slots.length, 'the whole story goes face up');
      } else if (game.phase === 'judge') {        // a stray guess from the random moves above
        assert(r(pick(W), { t: 'judge', ok: false }).ok && game.result.stars === 0, 'judge a stray guess'); misses++;
      } else if (game.phase === 'result') {
        rounds++;
        assert(r(pick(W.concat([gs])), { t: 'next' }).ok, 'next');
        if (game.phase === 'pick') assert(game.guesser === (gs + 1) % n, 'the guesser moves one seat left');
      }
    }
    assert(game.history.length === D.RULES.rounds, 'seven rounds');
    assert(game.stars === game.history.reduce((a, h) => a + h.stars, 0) && game.stars <= game.maxStars(), 'star total');
    assert(game.view(0).rank, 'a rank at the end');
    dist[game.view(0).rank] = (dist[game.view(0).rank] || 0) + 1;
    assert(game.act(0, { t: 'again' }).ok && game.phase === 'pick' && game.round === 1 && game.stars === 0, 'play again');
    games++;
  }
}
console.log('ok:', games, 'games,', rounds, 'rounds |', early, 'early,', late, 'late,', misses, 'misses,', judged, 'judged |', refused, 'refused moves |', JSON.stringify(dist));
