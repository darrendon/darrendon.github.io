// Headless check of the rules engine: node sim.js [scripted games per player count] [bot games per player count]
// There are no bots in Rad Libs (writers write real words about the secret word), so the scripted players
// write random legal words, the guesser flips a random number of cards and guesses right or wrong, and
// everyone sometimes tries something illegal. Fails loudly if a rule breaks.
const D = require('./engine.js');
const G = +process.argv[2] || 300;
const assert = (c, m) => { if (!c) throw new Error(m); };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// the decks
assert(D.STORIES.length === 35, '35 story cards: five games without a repeat');
assert(D.STORIES.every((st) => st.title.includes('★') && st.lines.length === 5), 'a title with the secret word, and five lines');
assert(D.STORIES.every((st) => st.lines.every((l) => l.text.split('___').length === 2 && l.text.split('★').length <= 2)), 'one blank a line, the secret word at most once');
assert(D.STORIES.every((st) => st.lines.every((l) => !/\b(a|an) (★|___)/i.test(l.text))), 'no “a ★” or “a ___”: a/an would be wrong for half the words');
assert(new Set(D.STORIES.map((st) => st.title)).size === 35, 'no story twice');
assert(D.STORIES.every((st) => [0, 2, 4].some((k) => st.lines[k].pos === 'noun')), 'a noun in lines 1, 3 or 5, so every round at every count has one');
const all = D.WORD_CARDS.flat();
assert(D.WORD_CARDS.length === 50 && D.WORD_CARDS.every((c) => c.length === 4), '50 cards of four');
assert(new Set(all.map(D.norm)).size === 200, 'no secret word twice');
assert(all.every((w) => D.CLUES[w]), 'the bots know every secret word');
const slot = (k) => new Set(D.WORD_CARDS.map((c) => c[k]));
assert(['goalie', 'beach', 'toaster', 'penguin'].every((w, k) => slot(k).has(w)), 'every card lists its words in category order: person, place, thing, wild card');

// the word rules
const ok = [['lava', 'volcano'], ['grumpy', 'volcano'], ['explode', 'volcano'], ['explosively', 'volcano'], ['bowl', 'owl'], ['icy', 'iceberg'], ['save', 'goalie'], ['sticky', 'jelly bean']];
const bad = [['volcano', 'volcano'], ['volcanoes', 'volcano'], ['sunny', 'sun'], ['jelly', 'jellyfish'], ['cream', 'ice cream cone'], ['goal', 'goalie'], ['hot lava', 'volcano'], ['', 'sun'], ['l4va', 'volcano']];
for (const [w, s] of ok) assert(!D.wordWhy(w, s), 'should be allowed: ' + w + ' for ' + s + ' (' + D.wordWhy(w, s) + ')');
for (const [w, s] of bad) assert(D.wordWhy(w, s), 'should be refused: ' + w + ' for ' + s);
assert(D.sameWord('Penguins', 'penguin') && D.sameWord('the volcano', 'volcano') && D.sameWord('volcanoe', 'volcano') && !D.sameWord('shark', 'snail'), 'guess matching');

const WORDS = ['grumpy', 'loudly', 'erupt', 'lava', 'sparkly', 'quickly', 'swim', 'fish', 'sticky', 'sing', 'shiny', 'happily'];
let games = 0, rounds = 0, refused = 0, hits = 0, misses = 0, judged = 0, repeats = 0;
const dist = {};
for (let n = D.RULES.minPlayers; n <= D.RULES.maxPlayers; n++) {
  let game = null, seen = new Set();
  for (let g = 0; g < G; g++) {
    if (g % 5 === 0) { game = new D.Game(Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), {}); seen = new Set(); }   // five games in a row at one table see every story once
    let steps = 0;
    while (game.phase !== 'over') {
      assert(++steps < 2000, 'game stuck in ' + game.phase);
      const r = (seat, a) => { const res = game.act(seat, a); if (!res.ok) refused++; return res; };
      if (Math.random() < 0.15) r(Math.floor(Math.random() * n), pick([{ t: 'flip' }, { t: 'guess', word: 'x' }, { t: 'pick', i: 9 }, { t: 'write', slot: 0, word: 'two words' }, { t: 'again' }]));
      const gs = game.guesser, W = game.writers();
      for (let s = 0; s < n; s++) {               // nobody sees what they shouldn't
        const v = game.view(s);
        if (s === gs && ['pick', 'write', 'story'].includes(game.phase)) assert(v.secret === undefined && v.card === undefined, 'guesser saw the word');
        v.slots.forEach((sl, k) => { if (!sl.up) { assert(sl.text === undefined || sl.writer === s, 'someone saw a line that isn’t theirs'); if (sl.writer !== s) assert(sl.word === undefined, 'someone saw another writer’s word'); } });
      }
      if (game.phase === 'pick') {
        assert(!game.act(W[0], { t: 'pick', i: 0 }).ok, 'a writer picked the number');
        const i = Math.floor(Math.random() * D.CATEGORIES.length);
        assert(game.view(gs).categories[i] && game.view(gs).card === undefined, 'the guesser sees the categories, not the words');
        assert(r(gs, { t: 'pick', i }).ok, 'pick');
        assert(game.view(gs).category === D.CATEGORIES[i] && game.secret === D.WORD_CARDS[game.card][i], 'the number is the category');
        const K = (n - 1) * (n === 3 ? 2 : 1), lines = game.slots.map((s) => s.line);
        assert(game.slots.length === K, 'dealt ' + game.slots.length + ' lines at ' + n + ' players');
        assert(game.slots.some((s) => D.STORIES[game.story].lines[s.line].pos === 'noun'), 'a round without a noun');
        assert(JSON.stringify(lines) === JSON.stringify({ 3: [0, 2, 4], 4: [0, 1, 2, 4], 5: [0, 1, 2, 3, 4] }[K]), 'lines ' + lines + ' for ' + K + ' clues');
        assert(game.slots.every((s, k) => s.writer === W[k % W.length] && s.writer !== gs), 'dealt clockwise from the guesser');
        assert(game.view(gs).title === undefined && game.view(W[0]).title, 'the guesser can’t see the title while the writers write; the writers can');
        for (const w of W) game.view(w).slots.forEach((sl, k) => assert(!!sl.text === (game.slots[k].writer === w), 'a writer sees exactly their own lines'));
        assert(game.view(gs).slots.every((sl) => !sl.text), 'the guesser sees no line before the story');
        if (seen.has(game.story)) repeats++; seen.add(game.story);   // only when every story left in the deck names the secret word
        assert(!D.namesSecret(D.STORIES[game.story], game.secret), 'the story names the secret word: ' + game.secret);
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
        assert(!game.act(W[0], { t: 'flip' }).ok, 'a writer flipped');
        if (game.flipped < game.slots.length) { assert(!game.act(gs, { t: 'guess', word: game.secret }).ok, 'guessed before the whole story was read'); assert(r(gs, { t: 'flip' }).ok, 'flip'); continue; }
        assert(!game.act(gs, { t: 'flip' }).ok, 'flipped past the end');
        const right = Math.random() < 0.6, fuzzy = Math.random() < 0.3;
        const word = right ? (fuzzy ? game.secret + 's' : game.secret.toUpperCase()) : pick(WORDS.concat(['no idea']));
        const before = game.stars;
        assert(r(gs, { t: 'guess', word }).ok, 'guess');
        if (game.phase === 'judge') {
          judged++;
          assert(!game.act(gs, { t: 'judge', ok: true }).ok, 'the guesser judged their own guess');
          const yes = Math.random() < 0.3; assert(r(pick(W), { t: 'judge', ok: yes }).ok, 'judge');
          assert(game.stars - before === (yes ? D.RULES.star : 0), 'stars after judging');
          yes ? hits++ : misses++;
        } else {
          assert(right, 'a wrong guess matched: ' + word + ' / ' + game.secret);
          assert(game.stars - before === D.RULES.star, 'stars'); hits++;
        }
        assert(game.phase === 'result', 'the round is over');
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
    if (g % 5 < 4) assert(game.act(0, { t: 'again' }).ok && game.phase === 'pick' && game.round === 1 && game.stars === 0, 'play again');
    games++;
  }
}
assert(repeats <= rounds * 0.005, 'too many repeated stories: ' + repeats);
console.log('ok:', games, 'games,', rounds, 'rounds |', repeats, 'repeated stories |', hits, 'right,', misses, 'wrong,', judged, 'judged |', refused, 'refused moves |', JSON.stringify(dist));

// Bot tables: every seat a bot, played through botStep alone. Prints how the bots score at each player count.
const B = +process.argv[3] || 2000;
for (let n = D.RULES.minPlayers; n <= D.RULES.maxPlayers; n++) {
  let stars = 0, right = 0, wrong = 0;
  const ranks = {}, byCat = {};
  for (let g = 0; g < B; g++) {
    const game = new D.Game(Array.from({ length: n }, (_, i) => ({ name: 'B' + i, bot: true })), {});
    let steps = 0;
    while (game.phase !== 'over') {
      assert(++steps < 5000, 'bot game stuck in ' + game.phase);
      const before = game.phase;
      assert(game.botStep(), 'no bot moved in ' + before);
      if (before !== 'result' && game.phase === 'result') {
        const h = game.history[game.history.length - 1];
        h.stars ? right++ : wrong++;
        const c = (byCat[h.category] = byCat[h.category] || [0, 0]); c[0] += h.stars; c[1]++;
        for (const s of game.slots) assert(!D.wordWhy(s.word, game.secret), 'a bot wrote an illegal word: ' + s.word + ' for ' + game.secret);
      }
    }
    stars += game.stars; ranks[game.view(0).rank] = (ranks[game.view(0).rank] || 0) + 1;
  }
  console.log(n + 'p bots: avg ' + (stars / B).toFixed(1) + '/7 stars | right ' + (100 * right / (right + wrong)).toFixed(0) + '% | by category ' + Object.entries(byCat).map(([k, [a, b]]) => k + ' ' + (100 * a / b).toFixed(0) + '%').join(', ') + ' | ' + JSON.stringify(ranks));
}
