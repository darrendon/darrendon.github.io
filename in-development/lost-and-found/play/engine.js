/* Lost & Found — rules engine.
   A customer has lost something. They know exactly what it looks like but can't think what it's called, so
   the clerks hold things up one at a time: "Is this yours?" "No, but mine is also…"
   Runs in the host's browser through the shared table (assets/js/dev-table.js) and in node for sim.js.

   Each customer starts with a player stepping up to be the customer (anyone can). They pick their lost item,
   in secret, from a card of six pictures. The other players are the clerks. Then, taking turns:
     1. A clerk writes anything at all on the tag and holds it up. If it's the lost item, everyone wins.
     2. Otherwise the customer either says "That's mine!" (it's a fair name for it, or a typo) or plays a
        detail card from a hand of five and fills in its blank with something true of BOTH their item and
        the thing held up: "No, but mine is also mostly made of fabric." That's on the customer's honor, and
        it means a detail can only be as specific as the thing held up is close.
   The clerks get a limited number of tries (RULES.tries). Run out and the customer goes home empty-handed.
   There is no score: it's all or nothing. Every tunable number is in RULES. */
(function (root) {
  'use strict';
  const RULES = {
    minPlayers: 2, maxPlayers: 8,
    tries: 10,             // tags the clerks get to hold up for each customer (table option below)
    tryOptions: [8, 10, 12],
    hand: 5,               // detail cards in the customer's hand; play one, draw one
    redraws: 1,            // times a customer may throw back the whole hand for five new cards
    maxWord: 32,           // longest thing written on a tag
    maxFill: 40,           // longest fill-in for a detail card's blank
  };

  /* The 98 detail cards. Each names one property with a blank the customer fills in; any card works at any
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
    // players: [{name, bot}]; opts: {tries, knower: the seat first offered the customer's role}; env: {seed} for tests
    constructor(players, opts, env) {
      opts = opts || {}; env = env || {};
      this.players = players.map((p) => ({ name: p.name, bot: !!p.bot }));
      this.N = this.players.length;
      this.rs = (env.seed || Math.floor(Math.random() * 2 ** 31)) >>> 0 || 1;   // the shuffle's state, so an undo can put it back
      this.rng = () => { let x = this.rs; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; this.rs = x; return x / 4294967296; };
      this.undoStack = [];
      this.tries = RULES.tryOptions.includes(+opts.tries) ? +opts.tries : RULES.tries;
      // for tests: opts.hand changes the hand size (3–7), and 0 means no hand at all: any card, any time
      this.handSize = opts.hand === 0 ? 0 : opts.hand >= 3 && opts.hand <= 7 ? opts.hand | 0 : RULES.hand;
      this.gameNo = 0; this.won = 0; this.lost = 0;
      this.cardBag = []; this.clueBag = [];
      this.newCase(opts.knower == null ? 0 : opts.knower % this.N);
    }
    guessers() { const g = []; for (let s = 0; s < this.N; s++) if (s !== this.knower) g.push(s); return g; }
    drawCard() { if (!this.cardBag.length) this.cardBag = shuffle(CARDS.map((_, i) => i), this.rng); return this.cardBag.pop(); }
    drawClue() { if (!this.clueBag.length) this.clueBag = shuffle(CLUES.map((_, i) => i).filter((i) => !this.hand.includes(i)), this.rng); return this.clueBag.pop(); }

    // a new customer: first someone steps up to be the customer (the role phase), then they pick what they lost
    newCase(suggested) {
      this.phase = 'role';
      this.suggested = suggested;   // who the table offers the role to; anyone can take it
      this.knower = null;
      this.secret = null; this.secretItem = null; this.secretCard = null;
      this.hand = []; this.redrawsLeft = RULES.redraws;
      this.asker = null;            // the clerk whose turn it is to hold something up
      this.current = null;          // the tag being held up: {word, by}
      this.history = [];            // every tag held up: {word, by, card, prompt, fill, text} or {word, by, found: 'exact'|'judged'}
      this.result = null;           // {win, how: 'exact'|'judged'|'out'}
    }
    setUp(knower) {
      this.knower = knower;
      this.phase = 'pick';
      this.secretCard = this.drawCard();
      this.dealHand();
      const G = this.guessers();
      this.asker = G[Math.floor(this.rng() * G.length)];
    }
    dealHand() {
      if (!this.handSize) { this.hand = CLUES.map((_, i) => i); return; }
      this.hand = []; for (let i = 0; i < this.handSize; i++) this.hand.push(this.drawClue());
    }
    triesUsed() { return this.history.length; }
    passTurn() { const G = this.guessers(); this.asker = G[(G.indexOf(this.asker) + 1) % G.length]; }

    /* Undo: before every move the game keeps a copy of itself. A player can take back their own last move as
       long as no other person has moved since (bots' moves in between are taken back with it). Throwing back
       the hand and anything that shows the clerks the lost item can't be undone, except the customer's own
       "That's mine!", in case of a slip. */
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
        if ((a.t === 'redraw' && !bot) || a.t === 'again' || (this.phase === 'end' && a.t !== 'mine')) this.undoStack = [];   // a bot's throw-back can be undone along with a person's move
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
        this.phase = 'ask';
        return { ok: true };
      }

      if (t === 'redraw') {
        if (!isK) return no('Only the customer has detail cards.');
        if (this.phase !== 'ask' && this.phase !== 'answer') return no('Not now.');
        const bot = this.players[seat].bot;   // a bot only knows so much, so it may throw back more than once
        if (this.redrawsLeft <= 0 && !bot) return no('You’ve already thrown back your hand for this customer.');
        if (this.redrawsLeft > 0) this.redrawsLeft--;
        if (!this.handSize) return no('Every card is already yours.');
        const old = this.hand; this.hand = [];
        for (let i = 0; i < this.handSize; i++) this.hand.push(this.drawClue());
        this.clueBag = old.concat(this.clueBag).filter((c) => !this.hand.includes(c));   // thrown-back cards go to the bottom
        return { ok: true };
      }

      if (this.phase === 'ask') {   // the clerk whose turn it is writes something on the tag and holds it up
        if (t !== 'hold') return no(isK ? 'Wait for a clerk to hold something up.' : seat === this.asker ? 'Write something on the tag and hold it up.' : 'It’s ' + this.players[this.asker].name + '’s turn to hold something up.');
        if (isK) return no('The customer doesn’t hold things up.');
        if (seat !== this.asker) return no('It’s ' + this.players[this.asker].name + '’s turn to hold something up.');
        const w = clean(a.word, RULES.maxWord);
        if (!w) return no('Write something on the tag first.');
        if (/\d/.test(w) && !/[a-z]/i.test(w)) return no('Write the name of a thing.');
        const dup = this.history.find((h) => sameWord(h.word, w));
        if (dup) return no('You already held up ' + dup.word + '. Try something else.');
        if (isItem(w, this.secretItem)) {   // that's it, word for word
          this.history.push({ word: w, by: seat, found: 'exact' });
          this.finish(true, 'exact');
          return { ok: true };
        }
        this.current = { word: w, by: seat };
        this.phase = 'answer';
        return { ok: true };
      }

      if (this.phase === 'answer') {   // "Is this yours?" "No, but…" or "That's mine!"
        if (!isK) return no('The customer is taking a look.');
        if (t === 'mine') {   // a true synonym or a typo of the lost item
          this.history.push({ word: this.current.word, by: this.current.by, found: 'judged' });
          this.current = null;
          this.finish(true, 'judged');
          return { ok: true };
        }
        if (t !== 'clue') return no('Play a detail card, or say it’s yours.');
        const card = a.card | 0;
        if (!this.hand.includes(card)) return no('That card isn’t in your hand.');
        const fill = clean(a.fill, RULES.maxFill);
        if (!fill) return no('Fill in the blank.');
        if (joined(fill)) return no('One idea per detail: no “and”, “or” or “not” in the blank.');
        if (namesAny(fill, ITEMS[this.secretItem].names)) return no('You can’t name your own item.');
        // The detail has to be true of both the lost item and the thing held up. That's on the customer's honor.
        const prompt = CLUES[card];
        this.history.push({ word: this.current.word, by: this.current.by, card, prompt, fill, text: fillClue(prompt, fill) });
        if (this.handSize) { this.hand.splice(this.hand.indexOf(card), 1); this.hand.push(this.drawClue()); }
        this.current = null;
        if (this.triesUsed() >= this.tries) { this.finish(false, 'out'); return { ok: true }; }
        this.passTurn();
        this.phase = 'ask';
        return { ok: true };
      }
      return no('Not now.');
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
        asker: this.asker, tries: this.tries, triesUsed: this.triesUsed(), gameNo: this.gameNo, won: this.won, lost: this.lost,
        history: this.history.map((h) => ({ word: h.word, by: h.by, prompt: h.prompt, fill: h.fill, text: h.text, found: h.found })),
        current: this.current ? { word: this.current.word, by: this.current.by } : null,
        result: this.result, maxWord: RULES.maxWord, maxFill: RULES.maxFill,
      };
      v.canUndo = this.undoFor(seat) >= 0;
      if ((isK || open) && this.secretItem != null) { v.secretPic = ITEMS[this.secretItem].pic; v.secretNames = ITEMS[this.secretItem].names.slice(); }
      if (open) v.secret = this.secret;
      if (isK && this.phase === 'pick') v.card = CARDS[this.secretCard].map((i) => ITEMS[i].pic);
      if (isK) { v.hand = this.hand.map((i) => ({ id: i, prompt: CLUES[i] })); v.redrawsLeft = this.redrawsLeft; }
      if (open) { v.card = CARDS[this.secretCard].map((i) => ITEMS[i].pic); v.cardHit = CARDS[this.secretCard].indexOf(this.secretItem); }
      return v;
    }
  }

  const SNAP = ['rs', 'phase', 'suggested', 'knower', 'secret', 'secretItem', 'secretCard', 'hand', 'redrawsLeft', 'handSize', 'asker', 'current', 'history', 'result', 'gameNo', 'won', 'lost', 'cardBag', 'clueBag'];
  const api = { Game, RULES, CLUES, ITEMS, CARDS, WORD_CARDS, sameWord, norm, fillClue, joined, namesItem, namesAny, itemOf, isItem };
  const makeBot = NODE ? require('./bot.js') : root.LostAndFoundBot;
  const Bot = makeBot ? makeBot(api) : null;
  api.Bot = Bot;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LostAndFound = api;
})(typeof window !== 'undefined' ? window : globalThis);
