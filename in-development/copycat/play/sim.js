#!/usr/bin/env node
/* Copycat — headless checks and bot-only games on a fake clock.
   node sim.js [games]   (default 3000)
   Checks the word bank (no spelling shared by two answers in one category, every category has 20+ answers),
   the matching rules, then plays bot-only games at every table size and reports how rounds go. */
'use strict';
const C = require('./engine.js');
const N = +process.argv[2] || 3000;
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('FAIL', msg); } };

/* 1. the bank */
C.CATS.forEach(([name, , , src], ci) => {
  const seen = new Map();
  src.split('|').forEach((tier) => tier.split(',').forEach((entry) => entry.split('=').forEach((n) => {
    const k = C.norm(n), first = entry.split('=')[0];
    if (seen.has(k) && seen.get(k) !== first) check(false, `${name}: "${n}" is a spelling of both ${seen.get(k)} and ${first}`);
    seen.set(k, first);
  })));
  check(C.BANKS[ci].answers.length >= 20, `${name}: only ${C.BANKS[ci].answers.length} answers`);
  check(src.split('|').length === 3 || src.split('|').length === 4, `${name}: ${src.split('|').length} tiers`);
});
check(C.CATS.length === 100, `${C.CATS.length} categories, not 100`);

/* 2. matching */
const cat = (name) => C.CATS.findIndex((c) => c[0] === name);
const same = (c, a, b) => C.sameAnswer(C.keyOf(cat(c), a), C.keyOf(cat(c), b));
[
  ['Soda brands', 'Coke', 'Coca-Cola', true], ['Soda brands', 'coke', 'Diet Coke', true], ['Soda brands', 'Coke', 'Pepsi', false],
  ['Disney animated films', 'Frozen', 'Frozen 2', false], ['Disney animated films', 'Frozen II', 'frozen 2', true],
  ['Disney animated films', 'The Lion King', 'lion king', true], ['Pixar films', 'Toy Story', 'Toy Story 2', false],
  ['US presidents', 'Lincoln', 'Abraham Lincoln', true], ['US presidents', 'John Adams', 'John Quincy Adams', false],
  ['Dog breeds', 'Bulldog', 'French Bulldog', false], ['Dog breeds', 'Labrador', 'lab', true], ['Dog breeds', 'Dalmation', 'Dalmatian', true],
  ['Birds', 'Penguins', 'penguin', true], ['Birds', 'Flamingo', 'flamingos', true], ['Birds', 'Owl', 'Crow', false],
  ['Greetings', 'Hi', 'Hey', false], ['Greetings', 'Sup', "What's up", true], ['Hats', 'Beret', 'Beanie', false],
  ['One-syllable words that rhyme with "bee"', 'Sea', 'See', false], ['Pizza toppings', 'Mushrooms', 'mushroom', true],
  ['Video game consoles', 'PS2', 'PlayStation 2', true], ['Video game consoles', 'PS2', 'PS3', false],
  ['Marvel movies', 'Iron Man', 'Iron Man 2', false], ['Superheroes', 'Spiderman', 'Spider-Man', true],
  ['Countries in Europe', 'England', 'UK', true], ['Fictional dogs', 'Scooby', 'Scooby-Doo', true],
  ['Cheeses', 'Gruyère', 'gruyere', true], ["McDonald's menu items", 'McNuggets', 'Chicken McNuggets', true],
  ['Superpowers', 'Flying', 'flight', true], ['Candy brands', "M&M's", 'MMs', true],
  ['Shapes', 'Octopusgon', 'Octagon', false],
].forEach(([c, a, b, want]) => check(same(c, a, b) === want, `${c}: "${a}" vs "${b}" should ${want ? '' : 'not '}match`));

/* 3. a scripted round: two players match, the third scores */
(function () {
  let t = 0;
  const g = new C.Game([{ name: 'A' }, { name: 'B' }, { name: 'C' }], {}, { now: () => t });
  check(g.target === 15, '3 players play to 15');
  check(new C.Game(Array.from({ length: 8 }, () => ({ name: 'x' })), {}, { now: () => t }).target === 10, '8 players play to 10');
  check(new C.Game(Array.from({ length: 5 }, () => ({ name: 'x' })), { length: 'quick' }, { now: () => t }).target === 8, 'a quick 5-player game plays to 8');
  check(!('rule' in g.view(0).card) && !('group' in g.view(0).card), 'the card shows only the category');
  g.cat = cat('Birds'); g.botPlan = [null, null, null];
  t += C.RULES.readMs; g.botStep();
  check(g.phase === 'write', 'writing starts after the card is read');
  check(g.act(0, { t: 'add', text: 'Robin' }).ok, 'add an answer');
  check(!g.act(0, { t: 'add', text: 'robins' }).ok, 'no duplicate answers on one list');
  g.act(0, { t: 'add', text: 'Puffin' }); g.act(1, { t: 'add', text: 'robin' }); g.act(2, { t: 'add', text: 'Toucan' }); g.act(2, { t: 'add', text: 'Heron' });
  t += g.writeMs + C.RULES.graceMs; g.botStep();
  check(g.phase === 'reveal', 'reveal after time is up');
  check(g.result.busted.join() === 'true,true,false', 'A and B are copycats');
  check(g.result.pts.join() === '0,0,2', 'C scores 2: ' + g.result.pts.join());
  check(g.act(0, { t: 'strike', p: 1, i: 0 }).ok, 'A challenges B\'s robin');
  check(g.result.pts.join() === '2,0,2', 'struck answer no longer matches: ' + g.result.pts.join());
  check(!g.act(1, { t: 'strike', p: 1, i: 0 }).ok, 'no challenging your own answer');
  check(!g.act(0, { t: 'next' }).ok, 'reveal stays up a moment');
  t += C.RULES.revealMinMs; check(g.act(0, { t: 'next' }).ok, 'next round');
  check(g.scores.join() === '2,0,2' && g.round === 2, 'scores carry over');
})();

/* 4. bot-only games */
console.log('players  rounds  pts/round  bust%  list  longest');
for (let P = C.RULES.minPlayers; P <= C.RULES.maxPlayers; P++) {
  let rounds = 0, pts = 0, busts = 0, seats = 0, listLen = 0, longest = 0;
  const games = Math.ceil(N / 6);
  for (let k = 0; k < games; k++) {
    let t = 0;
    const g = new C.Game(Array.from({ length: P }, (_, i) => ({ name: 'Bot' + i, bot: true })), {}, { now: () => t });
    let r = 0;
    while (g.phase !== 'end' && r < 200) {
      t += 250; g.botStep();
      if (g.phase === 'reveal') {
        g.result.pts.forEach((p) => { pts += p; }); g.result.busted.forEach((b) => { busts += b ? 1 : 0; });
        g.lists.forEach((l) => { listLen += l.length; }); seats += P;
        t += C.RULES.revealMinMs; g.act(0, { t: 'next' }); r++;
      }
    }
    check(g.phase === 'end', `a ${P}-player game ended`);
    rounds += r; longest = Math.max(longest, r);
  }
  console.log(String(P).padStart(7), (rounds / games).toFixed(1).padStart(7), (pts / seats).toFixed(2).padStart(10), (100 * busts / seats).toFixed(0).padStart(6), (listLen / seats).toFixed(1).padStart(5), String(longest).padStart(8));
}
console.log(fails ? fails + ' FAILED' : 'all checks passed');
process.exit(fails ? 1 : 0);
