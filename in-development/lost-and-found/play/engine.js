/* Lost & Found — rules engine.
   A customer has lost something. The clerks bring things up from the back and set them on the counter, and
   the customer can only describe their item with details that are also true of something wrong that's there.
   Runs in the host's browser through the shared table (assets/js/dev-table.js) and in node for sim.js.

   Each customer starts with a player stepping up to be the customer (anyone can). They pick their lost item,
   in secret, from a card of six pictures, so they know what it looks like but have no word for it. The other
   players are the clerks. A second card is dealt and four of its things go up on the counter as written
   words, one on each claim tag; every tag belongs to a clerk. Each round:
     1. The clerks fill any empty tags: every item on the counter must fit every detail so far, and all four
        must differ. That's on the clerks; what they bring up goes straight on the counter.
     2. The customer plays one detail card from a hand of five and fills in its blank ("It's mostly made of
        fabric"). The detail has to be true of at least one WRONG thing on the counter, so it can't single out the
        lost item even when it's up there. That's on the customer's
        honor: the game doesn't check it.
     3. Each clerk decides whether the item on their tag still fits; what doesn't goes back on the shelf. One
        item always stays on the counter from round to round. Put the lost item back on the shelf and everyone
        loses on the spot.
   After the last detail the clerks hand over one thing together. Name the lost item (any fair name for the
   picture) and everyone wins; anything else and everyone loses. The clerks may also hand something over
   early, once.
   In the code a counter item is a slot, a detail is a clue, handing over is accusing and a customer's visit
   is a case. There is no clock and no score: it's all or nothing. Every tunable number is in RULES. */
(function (root) {
  'use strict';
  const RULES = {
    minPlayers: 2, maxPlayers: 8,
    rounds: 5,             // details the customer gets to give (table option: 4, 5 or 6)
    slots: 4,              // items on the counter
    hand: 5,               // detail cards in the customer's hand; play one, draw one
    redraws: 1,            // times a game the customer may throw back the whole hand for five new cards
    maxWord: 32,           // longest item name
    maxFill: 40,           // longest fill-in for a detail card's blank
  };

  /* The 100 detail cards. Each names one property with a blank the customer fills in; any card works at any
     point in the game, because the blank sets how sharp it is ("It's a kind of tool" or "...kitchen towel"). */
  const CLUES = [
    "It's mostly made of ___",
    "It has ___ inside it",
    "It has a ___",
    "It's covered in ___",
    "It's one part of a ___",
    "It comes from ___",
    "It's made by a ___",
    "It changes when it gets ___",
    "It has a ___ on one end",
    "It comes in a ___",
    "You'd recognize it by its ___",
    "It's about the same color as a ___",
    "It's shaped roughly like a ___",
    "It often has ___ on it",
    "It comes in different ___",
    "It's bigger than a ___",
    "It's smaller than a ___",
    "It's heavier than a ___",
    "It's lighter than a ___",
    "It fits inside a ___",
    "It's longer than a ___",
    "It makes a ___ sound",
    "It smells like ___",
    "It feels like ___",
    "It can hurt you if you ___ it",
    "It's safe to ___",
    "You'd find one in a ___",
    "It's usually kept in a ___",
    "You'd see lots of them at a ___",
    "It's often found near ___",
    "You'd buy one at a ___",
    "It's common in ___",
    "You'd pack it for a ___",
    "It could be in a ___'s bag",
    "It spends most of its time ___",
    "You'd find it at the bottom of a ___",
    "You usually see them in a ___",
    "You'd notice if it was missing from a ___",
    "People use it to ___",
    "You'd use it before you ___",
    "You'd use it after you ___",
    "It protects you from ___",
    "You use it on your ___",
    "It's used to hold ___",
    "It's used to make ___",
    "You'd use it during ___",
    "Without one, it's hard to ___",
    "It works best when it's ___",
    "It gets rid of ___",
    "You could use it instead of a ___",
    "You can ___ it",
    "It can ___",
    "You ___ it before using it",
    "You have to ___ it regularly",
    "It can be ___",
    "It usually touches your ___",
    "It ___ as you use it",
    "It's usually thrown away after ___",
    "It's usually moved by ___",
    "It's usually stored ___",
    "You'd replace it once it got ___",
    "You'd pick it up with your ___",
    "Rain would ___ it",
    "A dog would ___ it",
    "It usually ends up in the ___",
    "A ___ uses one every day",
    "It's designed for ___",
    "You'd ask a ___ for one",
    "Almost every ___ has one",
    "A ___ would find it useful",
    "It's popular with ___",
    "You'd keep it away from a ___",
    "If something went wrong with it, you'd call a ___",
    "It gets used most around ___",
    "People use it about once a ___",
    "It existed before the ___",
    "Using it takes about ___",
    "It's part of a ___ routine",
    "It often comes with a ___",
    "It's usually kept next to a ___",
    "It needs ___",
    "It's a kind of ___",
    "It's often in the same room as a ___",
    "It goes inside a ___",
    "You put ___ on it",
    "It's used together with ___",
    "There's usually more than one in a ___",
    "It usually comes in ___",
    "It usually costs less than ___",
    "It usually costs more than ___",
    "You'd give one as a ___ gift",
    "It's popular in ___",
    "You'd see one at a ___",
    "It's sold by the ___",
    "You'd see it on a ___ list",
    "You'd want one on a ___",
    "It's usually ___ when you get it",
    "Its name has the letter ___",
    "Its name starts with the letter ___",
    "You'd see a picture of it in a ___",
  ];

  /* The picture cards: six pictures to a card (items.js). The customer picks their lost item from one card
     and four pictures from another start on the counter. Each picture has a name the game checks answers
     against (and other names that count); the players only ever see the picture. */
  const NODE = typeof module !== 'undefined' && module.exports;
  const IT = NODE ? require('./items.js') : root.LostAndFoundItems;
  const ITEMS = IT.ITEMS, CARDS = IT.CARDS;
  const WORD_CARDS = CARDS.map((c) => c.map((i) => ITEMS[i].name));

  /* ---------------------------------------------------------------- matching words */
  function norm(s) {
    let t = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(a|an|the|some|my|pair of|a pair of) /, '');
    t = t.replace(/ /g, '');
    if (t.length > 4 && /ies$/.test(t)) t = t.slice(0, -3) + 'y';
    else if (t.length > 4 && /(ches|shes|sses|xes)$/.test(t)) t = t.slice(0, -2);
    else if (t.length > 3 && /s$/.test(t) && !/ss$/.test(t)) t = t.slice(0, -1);
    return t;
  }
  function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  // same word, forgiving case, articles, spaces, plurals and a small typo. Two different words from the deck
  // never match each other, however close (carrot and parrot, baseball cap and baseball bat).
  let VOCAB = null;
  function sameWord(a, b) {
    const x = norm(a), y = norm(b);
    if (!x || !y) return false;
    if (x === y) return true;
    if (!VOCAB) VOCAB = new Set(ITEMS.flatMap((it) => it.names).map(norm));
    if (VOCAB.has(x) && VOCAB.has(y)) return false;
    const n = Math.min(x.length, y.length);
    const slack = n >= 9 ? 2 : n >= 5 ? 1 : 0;
    return slack > 0 && editDistance(x, y) <= slack;
  }
  const clean = (s, max) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
  const fillClue = (prompt, fill) => prompt.replace('___', fill);
  // one idea per detail: no "and", "or" or "not" in the blank
  // the blank names the lost item: the whole fill, one of its words, or (for a long item) the item inside it
  const namesItem = (fill, item) => sameWord(fill, item) || String(fill).split(/[^A-Za-z']+/).some((w) => w && sameWord(w, item)) || (norm(item).length >= 6 && norm(fill).includes(norm(item)));
  // which picture a written word names (by any of its names), or -1
  let ITEM_OF = null;
  function itemOf(word) {
    if (!ITEM_OF) { ITEM_OF = new Map(); ITEMS.forEach((it, i) => it.names.forEach((n) => { if (!ITEM_OF.has(norm(n))) ITEM_OF.set(norm(n), i); })); }
    const i = ITEM_OF.get(norm(word)); return i == null ? -1 : i;
  }
  const isItem = (word, item) => item != null && ITEMS[item].names.some((n) => norm(n) === norm(word));
  const namesAny = (fill, names) => names.some((n) => namesItem(fill, n));
  const joined = (fill) => /\b(and|or|not|nor|but)\b|&|\//i.test(fill);

  function rngOfUnused(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------------------------------------------------------------- the game */
  class Game {
    // players: [{name}]; opts: {rounds, knower: the seat first offered the customer's role}; env: {seed} for tests
    constructor(players, opts, env) {
      opts = opts || {}; env = env || {};
      this.players = players.map((p) => ({ name: p.name, bot: !!p.bot }));
      this.N = this.players.length;
      this.rs = (env.seed || Math.floor(Math.random() * 2 ** 31)) >>> 0 || 1;   // the shuffle's state, so an undo can put it back
      this.rng = () => { let x = this.rs; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; this.rs = x; return x / 4294967296; };
      this.undoStack = [];
      this.rounds = [4, 5, 6].includes(+opts.rounds) ? +opts.rounds : RULES.rounds;
      // what every detail has to be true of (on the customer's honor; only the bots read this). The game uses 'wrong':
      // at least one wrong thing on the counter. Kept for comparing in tests: 'any' at least one thing, 'two' at least
      // two things with two always staying, 'two1' at least two things with one staying.
      this.detailRule = ['any', 'wrong', 'two', 'two1'].includes(opts.detailRule) ? opts.detailRule : 'wrong';
      this.minStay = this.detailRule === 'two' ? 2 : 1;
      this.gameNo = 0; this.won = 0; this.lost = 0;
      this.cardBag = []; this.clueBag = [];
      this.newCase(opts.knower == null ? 0 : opts.knower % this.N);
    }
    guessers() { const g = []; for (let s = 0; s < this.N; s++) if (s !== this.knower) g.push(s); return g; }
    drawCard() { if (!this.cardBag.length) this.cardBag = shuffle(CARDS.map((_, i) => i), this.rng); return this.cardBag.pop(); }
    drawClue() { if (!this.clueBag.length) this.clueBag = shuffle(CLUES.map((_, i) => i).filter((i) => !this.hand.includes(i)), this.rng); return this.clueBag.pop(); }

    // a new customer: first someone steps up to be the customer (the role phase), then the cards are dealt
    newCase(suggested) {
      this.phase = 'role';
      this.suggested = suggested;   // who the table offers the role to; anyone can take it
      this.knower = null;
      this.secret = null; this.secretItem = null; this.secretCard = null; this.openCard = null; this.shelvedWord = null;
      this.hand = []; this.redrawsLeft = RULES.redraws;
      this.round = 1;               // the detail about to be given
      this.clues = [];              // {card, prompt, fill, text, counter: [words then], kept: [words], shelved: [words]}
      this.pending = null;          // the detail the clerks are sorting the counter by: {card, prompt, fill, text, counter}
      this.wrote = {};              // seat → how many tags they've been handed (who gets the next one)
      this.slots = [];
      this.proposal = null;         // {word, by, agrees: [seats]}
      this.accused = null;          // {word, by, round}
      this.result = null;           // {win, how: 'exact'|'judged'}
    }
    setUp(knower) {
      this.knower = knower;
      this.phase = 'pick';
      this.secretCard = this.drawCard();
      let open = this.drawCard(); while (open === this.secretCard) open = this.drawCard();
      this.openCard = open;
      this.hand = []; for (let i = 0; i < RULES.hand; i++) this.hand.push(this.drawClue());
      this.wrote = {};
      const pics = shuffle(CARDS[open], this.rng).slice(0, RULES.slots);
      this.slots = pics.map((i) => ({ word: ITEMS[i].name, item: i, owner: -1, status: 'ok', secret: false, dealt: true, survived: 0, note: null }));
      this.assignOwners(true);
    }

    // every tag has a clerk: with fewer clerks than tags some hold two; with more, tags go round
    assignOwners(all) {
      const G = this.guessers(), held = {};
      G.forEach((s) => { held[s] = 0; });
      this.slots.forEach((sl) => { if (!all && sl.owner >= 0 && sl.status !== 'empty') held[sl.owner]++; });
      this.slots.forEach((sl) => {
        if (!all && sl.owner >= 0 && sl.status !== 'empty') return;
        let best = -1;
        for (const s of G) if (best < 0 || held[s] < held[best] || (held[s] === held[best] && (this.wrote[s] || 0) < (this.wrote[best] || 0))) best = s;
        sl.owner = best; held[best]++;
        if (!all) this.wrote[best] = (this.wrote[best] || 0) + 1;
      });
    }
    label(sl) { return sl.word; }   // everything on the counter is a written word, the opening four included
    counterReady() { return this.slots.length > 0 && this.slots.every((s) => s.status === 'ok'); }

    /* Undo: before every move the game keeps a copy of itself. A player can take back their own last move as
       long as no other person has moved since (bots' moves in between are taken back with it). Throwing back
       the hand and anything that shows the clerks the lost item can't be undone, except the customer's own
       yes or no at the end. */
    snap() { const o = {}; for (const k of SNAP) o[k] = this[k]; return JSON.stringify(o); }
    undoFor(seat) {
      let i = this.undoStack.length - 1;
      while (i >= 0 && this.undoStack[i].bot) i--;
      return i >= 0 && this.undoStack[i].seat === seat ? i : -1;
    }
    act(seat, a) {
      a = a || {};
      if (a.t === 'undo') {
        const i = this.undoFor(seat);
        if (i < 0) return { ok: false, error: 'There’s nothing of yours to undo.' };
        Object.assign(this, JSON.parse(this.undoStack[i].snap));
        this.undoStack.length = i;
        return { ok: true };
      }
      const before = this.snap(), r = this.move(seat, a);
      if (r.ok) {
        const bot = !!(this.players[seat] && this.players[seat].bot);
        if (a.t === 'redraw' || a.t === 'again' || (this.phase === 'end' && a.t !== 'judge')) this.undoStack = [];
        else { this.undoStack.push({ seat, bot, t: a.t, snap: before }); if (this.undoStack.length > 60) this.undoStack.shift(); }
      }
      return r;
    }
    move(seat, a) {
      const no = (error) => ({ ok: false, error });
      const isK = this.knower != null && seat === this.knower;
      const t = a.t;

      if (t === 'again') {
        if (this.phase !== 'end') return no('This customer hasn’t gone home yet.');
        this.gameNo++;
        this.newCase((this.knower + 1) % this.N);
        return { ok: true };
      }

      if (this.phase === 'role') {
        if (t !== 'claim') return no('First, someone has to be the customer.');
        if (seat < 0 || seat >= this.N) return no('Pick a seat at the table.');
        if (a.seat != null && a.seat !== seat) {   // a person can sit a bot down as the customer
          const k = a.seat | 0;
          if (!this.players[k] || !this.players[k].bot) return no('Only a bot can be volunteered. Everyone else steps up themselves.');
          if (this.players[seat].bot) return no('Bots don’t pick the customer.');
          this.setUp(k);
        } else this.setUp(seat);
        return { ok: true };
      }

      if (this.phase === 'pick') {
        if (t === 'unclaim') {
          if (!isK) return no('Only the customer can step back.');
          this.newCase(this.knower);
          return { ok: true };
        }
        if (t !== 'pick') return no(isK ? 'First pick the item you lost.' : 'The customer is picking what they lost.');
        if (!isK) return no('Only the customer picks the lost item.');
        const i = a.i | 0;
        if (i < 0 || i >= 6) return no('Pick one of the six items on your card.');
        this.secretItem = CARDS[this.secretCard][i];
        this.secret = ITEMS[this.secretItem].name;
        this.slots.forEach((s) => { s.secret = isItem(s.word, this.secretItem); });
        this.phase = 'counter';
        return { ok: true };
      }

      if (t === 'propose') {
        if (this.phase !== 'counter' && this.phase !== 'accuse') return no('You can’t hand anything over right now.');
        if (isK) return no('The customer can’t hand over their own item.');
        const w = clean(a.word, RULES.maxWord);
        if (!w) return no('Type what you think the customer lost.');
        this.proposal = { word: w, by: seat, agrees: [seat] };
        this.maybeAccuse();
        return { ok: true };
      }
      if (t === 'agree') {
        if (!this.proposal) return no('Nobody has suggested anything yet.');
        if (isK) return no('The customer stays out of it.');
        if (a.word != null && clean(a.word, RULES.maxWord) !== this.proposal.word) return no('The suggestion changed. Take another look.');
        const k = this.proposal.agrees.indexOf(seat);
        if (k >= 0) { if (seat === this.proposal.by) this.proposal = null; else this.proposal.agrees.splice(k, 1); }
        else { this.proposal.agrees.push(seat); this.maybeAccuse(); }
        return { ok: true };
      }

      if (this.phase === 'counter') {
        if (t === 'write') {   // a clerk brings something up to their empty tag; it goes straight on the counter
          const sl = this.slots[a.slot | 0];
          if (!sl) return no('No such tag.');
          if (isK) return no('The customer can’t bring things up to the counter.');
          if (sl.owner !== seat) return no('That tag belongs to ' + this.players[sl.owner].name + '.');
          if (sl.status !== 'empty') return no('That item is already on the counter.');
          const w = clean(a.word, RULES.maxWord);
          if (!w) return no('Write something first.');
          if (/\d/.test(w) && !/[a-z]/i.test(w)) return no('Write the name of a thing.');
          const dup = this.slots.find((o) => o !== sl && o.status !== 'empty' && (sameWord(o.word, w) || (o.item != null && isItem(w, o.item))));
          if (dup) return no(dup.word + ' is already on the counter. Every item has to be different.');
          sl.word = w; sl.item = null; sl.status = 'ok'; sl.secret = isItem(w, this.secretItem); sl.dealt = false; sl.note = null; sl.survived = 0;
          return { ok: true };
        }
        if (t === 'unwrite') {
          const sl = this.slots[a.slot | 0];
          if (!sl || sl.owner !== seat || sl.status !== 'ok' || sl.dealt || sl.survived) return no('You can only take back something you just brought up.');
          sl.status = 'empty'; sl.word = ''; sl.secret = false;
          return { ok: true };
        }
        if (t === 'mine') {   // the customer privately marks a true synonym of their item
          if (!isK) return no('Only the customer knows that.');
          const sl = this.slots[a.slot | 0];
          if (!sl || sl.status === 'empty') return no('That tag is empty.');
          if (isItem(sl.word, this.secretItem)) return no('That one is your item word for word.');
          if (!sl.secret && this.slots.some((o) => o !== sl && o.secret)) return no('Another item on the counter is already yours. Two can’t both be it.');
          sl.secret = !sl.secret;
          return { ok: true };
        }
        if (t === 'redraw') {
          if (!isK) return no('Only the customer has detail cards.');
          const bot = this.players[seat].bot;   // a bot only knows so much, so it may throw back more than once
          if (this.redrawsLeft <= 0 && !bot) return no('You’ve already thrown back your hand for this customer.');
          if (this.redrawsLeft > 0) this.redrawsLeft--;
          const old = this.hand; this.hand = [];
          for (let i = 0; i < RULES.hand; i++) this.hand.push(this.drawClue());
          this.clueBag = old.concat(this.clueBag).filter((c) => !this.hand.includes(c));   // thrown-back cards go to the bottom
          return { ok: true };
        }
        if (t === 'clue') {   // "It's like that one: …" — a detail card, its blank, and the wrong item it's true of
          if (!isK) return no('Only the customer describes the item.');
          if (!this.counterReady()) return no('Wait until all ' + RULES.slots + ' tags have something on them.');
          const card = a.card | 0;
          if (!this.hand.includes(card)) return no('That card isn’t in your hand.');
          const fill = clean(a.fill, RULES.maxFill);
          if (!fill) return no('Fill in the blank.');
          if (joined(fill)) return no('One idea per detail: no “and”, “or” or “not” in the blank.');
          if (namesAny(fill, ITEMS[this.secretItem].names)) return no('You can’t name your own item.');
          // The detail has to be true of at least one wrong thing on the counter. That's on the customer's honor:
          // the game doesn't check it, and the clerks decide what it's true of.
          const prompt = CLUES[card];
          this.pending = { card, prompt, fill, text: fillClue(prompt, fill), counter: this.slots.map((sl) => sl.word) };
          this.slots.forEach((sl) => { sl.status = 'judge'; sl.note = null; });
          this.proposal = null;
          this.phase = 'sort';
          return { ok: true };
        }
        return no(isK ? 'Wait for the counter to fill, then describe your item.' : 'Bring something up to your empty tag, or suggest what to hand over.');
      }

      if (this.phase === 'sort') {   // each clerk decides whether the item on their tag still fits
        if (t !== 'keep') return no(isK ? 'The clerks are sorting the counter.' : 'Decide whether your item still fits the new detail.');
        const i = a.slot | 0, sl = this.slots[i];
        if (!sl) return no('No such tag.');
        if (isK || sl.owner !== seat) return no(sl.owner >= 0 ? 'That tag belongs to ' + this.players[sl.owner].name + '.' : 'Not your tag.');
        if (sl.status !== 'judge' && sl.status !== 'kept' && sl.status !== 'shelf') return no('Nothing to decide there.');
        // one item always stays on the counter from round to round, so the last tag standing can't be shelved
        if (!a.ok && this.slots.filter((s, k) => k !== i && s.status !== 'shelf').length < this.minStay) return no((this.minStay === 1 ? 'One item always stays' : 'Two items always stay') + ' on the counter. Keep this one, or bring another back first.');
        sl.status = a.ok ? 'kept' : 'shelf';
        if (this.slots.every((s) => s.status === 'kept' || s.status === 'shelf')) this.finishSort();
        return { ok: true };
      }

      if (this.phase === 'judge') {
        if (t !== 'judge') return no(isK ? 'Is it your item?' : 'The customer is taking a look.');
        if (!isK) return no('Only the customer knows.');
        this.finish(!!a.ok, 'judged');
        return { ok: true };
      }
      if (this.phase === 'accuse') return no(isK ? 'The clerks are deciding what to hand over.' : 'No more details. Agree on what to hand over.');
      return no('This customer has gone home.');
    }

    // every tag has a ruling: shelve what doesn't fit, file the detail, refill or close the counter
    finishSort() {
      const p = this.pending, kept = [], shelved = [];
      // the lost item went back on the shelf: the customer goes home empty-handed on the spot
      const gone = this.slots.find((sl) => sl.status === 'shelf' && sl.secret);
      if (gone) {
        this.clues.push({ card: p.card, prompt: p.prompt, fill: p.fill, text: p.text, counter: p.counter,
          kept: this.slots.filter((sl) => sl.status === 'kept').map((sl) => sl.word), shelved: this.slots.filter((sl) => sl.status === 'shelf').map((sl) => sl.word) });
        this.pending = null;
        this.shelvedWord = gone.word;
        this.finish(false, 'shelved');
        return;
      }
      this.slots.forEach((sl, i) => {
        if (sl.status === 'kept') { kept.push(this.label(sl)); sl.status = 'ok'; sl.survived++; }
        else { shelved.push(this.label(sl)); sl.note = { word: this.label(sl), why: 'clue' }; sl.status = 'empty'; sl.word = ''; sl.item = null; sl.dealt = false; sl.secret = false; sl.survived = 0; }
      });
      this.clues.push({ card: p.card, prompt: p.prompt, fill: p.fill, text: p.text, counter: p.counter, kept, shelved });
      this.hand.splice(this.hand.indexOf(p.card), 1); this.hand.push(this.drawClue());
      this.pending = null;
      if (this.round >= this.rounds) { this.phase = 'accuse'; this.slots.forEach((sl) => { if (sl.status === 'empty') sl.owner = -1; }); }
      else { this.round++; this.phase = 'counter'; this.assignOwners(false); }
    }

    // everyone behind the counter has agreed: hand it over
    maybeAccuse() {
      const p = this.proposal;
      if (!p || p.agrees.length < this.guessers().length) return;
      this.accused = { word: p.word, by: p.by, round: this.clues.length };
      this.proposal = null;
      if (isItem(p.word, this.secretItem)) this.finish(true, 'exact');
      else this.phase = 'judge';
    }
    finish(win, how) {
      this.result = { win, how };
      if (win) this.won++; else this.lost++;
      this.phase = 'end';
    }

    botStep() { return Bot ? Bot.step(this) : false; }
    botDelay() { return 1300; }
    over() { return false; }

    view(seat) {
      const isK = this.knower != null && seat === this.knower, open = this.phase === 'end';
      const v = {
        seat, phase: this.phase, players: this.players, knower: this.knower, suggested: this.suggested, isKnower: isK, guessers: this.knower == null ? [] : this.guessers(),
        round: this.round, rounds: this.rounds, cluesPlayed: this.clues.length, gameNo: this.gameNo, won: this.won, lost: this.lost,
        clues: this.clues.map((c) => ({ text: c.text, prompt: c.prompt, fill: c.fill, kept: c.kept.slice(), shelved: c.shelved.slice() })),
        pending: this.pending ? { prompt: this.pending.prompt, fill: this.pending.fill, text: this.pending.text } : null,
        slots: this.slots.map((s) => ({ word: s.word, label: s.word, pic: false, owner: s.owner, status: s.status, survived: s.survived, dealt: s.dealt, note: s.note, secret: (isK || open) ? s.secret : undefined })),
        ready: this.counterReady(),
        proposal: this.proposal ? { word: this.proposal.word, by: this.proposal.by, agrees: this.proposal.agrees.slice() } : null,
        accused: this.accused, result: this.result,
        maxWord: RULES.maxWord, maxFill: RULES.maxFill,
      };
      if (this.phase === 'end') v.shelvedWord = this.shelvedWord;
      v.canUndo = this.undoFor(seat) >= 0;
      if ((isK || open) && this.secretItem != null) { v.secretPic = ITEMS[this.secretItem].pic; v.secretNames = ITEMS[this.secretItem].names.slice(); }
      if (open) v.secret = this.secret;
      if (isK && this.phase === 'pick') v.card = CARDS[this.secretCard].map((i) => ITEMS[i].pic);
      if (isK) { v.hand = this.hand.map((i) => ({ id: i, prompt: CLUES[i] })); v.redrawsLeft = this.redrawsLeft; }
      if (open) { v.card = CARDS[this.secretCard].map((i) => ITEMS[i].pic); v.cardHit = CARDS[this.secretCard].indexOf(this.secretItem); }
      return v;
    }
  }

  const SNAP = ['rs', 'phase', 'suggested', 'knower', 'secret', 'secretItem', 'secretCard', 'openCard', 'hand', 'redrawsLeft', 'round', 'clues', 'pending', 'wrote', 'slots', 'proposal', 'accused', 'result', 'gameNo', 'won', 'lost', 'cardBag', 'clueBag', 'shelvedWord'];
  const api = { Game, RULES, CLUES, ITEMS, CARDS, WORD_CARDS, sameWord, norm, fillClue, joined, namesItem, namesAny, itemOf, isItem };
  const makeBot = NODE ? require('./bot.js') : root.LostAndFoundBot;
  const Bot = makeBot ? makeBot(api) : null;
  api.Bot = Bot;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LostAndFound = api;
})(typeof window !== 'undefined' ? window : globalThis);
