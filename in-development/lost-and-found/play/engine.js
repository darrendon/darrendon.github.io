/* Lost & Found — rules engine (online tables only, no bots).
   A customer has lost something. The clerks bring items up from the back and set them on the counter, and
   the customer can only describe their item by comparing it to what's there: "Mine's soft, like that one."
   Runs in the host's browser through the shared table (assets/js/dev-table.js) and in node for sim.js.

   One player is the customer (the Knower) and picks their lost item, in secret, from a word card of six.
   The other players are the clerks. A second word card is dealt and four of its words go up on the
   counter as the first finds. Each round:
     1. The clerks fix the counter: every item on it must fit every detail so far, and all four must differ.
        The clerk who owns an empty tag brings up something new; the customer says whether it fits.
     2. The customer plays one detail card from a hand of five and fills in its blank. The detail must be true
        of the lost item, true of at least one WRONG item on the counter and false for at least one.
        An item that is the lost item (or a true synonym) never counts as the wrong one.
     3. Items the detail is false for go back on the shelf; the clerks bring up new ones. The rest stay put.
   After the last detail the clerks hand over one thing together. Hand over the lost item (or a true synonym)
   and everyone wins; anything else and everyone loses. The clerks may also hand something over early, once.
   In the code, a counter item is a slot, a detail is a clue, handing over is accusing and a customer's visit is a case.

   There is no clock and no score: it's all or nothing. Every tunable number is in RULES. */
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

  /* The 50 word cards, six everyday things each: four objects, a food and an animal, nothing you can't touch,
     no places, brands or names, no word twice. The customer's item comes from one card, the first items on the counter from another. */
  const WORD_CARDS = [
    "frying pan|pretzel|blanket|bath towel|rabbit|guitar",
    "wheelbarrow|milk|trophy|vacuum cleaner|fox|paintbrush",
    "ladle|pickle|toolbox|crayon|couch|mosquito",
    "spatula|light bulb|mug|squirrel|honey|picture frame",
    "shampoo|coconut|stick|keyboard|postage stamp|sheep",
    "fork|chicken|sushi|skateboard|hammer|toothbrush",
    "razor|screwdriver|butterfly|hairbrush|candle|soup",
    "waffle|compass|camel|laptop|snowman|bowling ball",
    "scooter|tent|eyeglasses|turtle|telescope|salt",
    "hamburger|doormat|jellyfish|mask|snowball|belt",
    "skunk|pumpkin|spoon|toilet paper|fence|ticket",
    "wall clock|owl|flashlight|jigsaw puzzle|butter|bucket",
    "popcorn|drum|game controller|rope|horse|phone charger",
    "dice|thermometer|snake|smartphone|broom|peanut butter",
    "hourglass|roll of tape|tiger|rug|pancake|wallet",
    "ruler|gift box|map|raccoon|broccoli|rubber duck",
    "glue stick|baseball cap|colander|marbles|bacon|dog",
    "pajamas|apple|calendar|crab|bookshelf|piggy bank",
    "pencil|lizard|chocolate bar|basketball|washcloth|helmet",
    "grapes|duck|rake|pinecone|highlighter|scarf",
    "slipper|cereal|cow|alarm clock|whisk|zipper",
    "potato|tape measure|crown|giraffe|bubble wand|paint can",
    "corn on the cob|shower curtain|shovel|cutting board|whale|first aid kit",
    "notebook|coin|hamster|donut|ribbon|coat hanger",
    "sled|pig|toaster|watermelon|magnet|button",
    "ketchup|goldfish|mitten|teddy bear|stapler|rock",
    "headphones|pillow|starfish|lemon|book|key",
    "paint roller|lollipop|eraser|goose|globe|vase",
    "shark|sandwich|sponge|acorn|teapot|wagon",
    "bread|chalk|sock|spider|cookie jar|raincoat",
    "egg|window|jump rope|remote control|bandage|elephant",
    "leaf|rice|tennis racket|scissors|sticker|snail",
    "canoe|lamp|cookie|ice cube tray|monkey|sandpaper",
    "carrot|paper clip|laundry basket|lion|ceiling fan|deck of cards",
    "eagle|wrench|garden hose|television|spaghetti|mop",
    "piano|umbrella|ant|bicycle|orange juice|swing set",
    "frog|feather|pizza|lunchbox|suitcase|park bench",
    "calculator|cheese|frisbee|sneaker|whistle|deer",
    "ladder|toothpaste|cat|fire hydrant|sweater|cotton candy",
    "bar of soap|octopus|mirror|hot dog|soccer ball|mailbox",
    "bathtub|binoculars|bee|padlock|balloon|coffee",
    "rolling pin|sunglasses|flower|mushroom|sandcastle|ladybug",
    "zebra|seashell|bell|baseball bat|passport|strawberry",
    "necklace|roller skates|banana|comb|kangaroo|doll",
    "traffic cone|dolphin|camera|marshmallow|anchor|measuring cup",
    "thermos|taco|penguin|napkin|sleeping bag|battery",
    "microphone|backpack|turkey|kettle|blender|pineapple",
    "yo-yo|cupcake|bear|can opener|envelope|kite",
    "onion|parrot|trampoline|apron|dish rack|oven mitt",
    "wolf|trash can|newspaper|sticky note|loofah|ice cream cone",
  ].map((c) => c.split('|'));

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
    if (!VOCAB) VOCAB = new Set(WORD_CARDS.flat().map(norm));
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
  const joined = (fill) => /\b(and|or|not|nor|but)\b|&|\//i.test(fill);

  function rngOf(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------------------------------------------------------------- the game */
  class Game {
    // players: [{name}]; opts: {rounds, knower}; env: {seed} for tests
    constructor(players, opts, env) {
      opts = opts || {}; env = env || {};
      this.players = players.map((p) => ({ name: p.name }));
      this.N = this.players.length;
      this.rng = rngOf(env.seed || Math.floor(Math.random() * 2 ** 31));
      this.rounds = [4, 5, 6].includes(+opts.rounds) ? +opts.rounds : RULES.rounds;
      this.gameNo = 0; this.won = 0; this.lost = 0;
      this.cardBag = []; this.clueBag = [];
      this.newCase(opts.knower == null ? 0 : opts.knower % this.N);
    }
    guessers() { const g = []; for (let s = 0; s < this.N; s++) if (s !== this.knower) g.push(s); return g; }
    drawCard() { if (!this.cardBag.length) this.cardBag = shuffle(WORD_CARDS.map((_, i) => i), this.rng); return this.cardBag.pop(); }
    drawClue() { if (!this.clueBag.length) this.clueBag = shuffle(CLUES.map((_, i) => i).filter((i) => !this.hand.includes(i)), this.rng); return this.clueBag.pop(); }

    newCase(knower) {
      this.knower = knower;
      this.phase = 'pick';
      this.secretCard = this.drawCard();
      let open = this.drawCard(); while (open === this.secretCard) open = this.drawCard();
      this.openCard = open;
      this.secret = null;
      this.hand = []; for (let i = 0; i < RULES.hand; i++) this.hand.push(this.drawClue());
      this.redrawsLeft = RULES.redraws;
      this.round = 1;               // the clue about to be played
      this.clues = [];              // {prompt, fill, text, kept: [words], shelved: [words]}
      this.wrote = {};              // seat → how many items they've brought up (who brings up the next one)
      this.slots = [];
      const words = shuffle(WORD_CARDS[open], this.rng).slice(0, RULES.slots);
      for (let i = 0; i < RULES.slots; i++) this.slots.push({ word: words[i], owner: -1, status: 'ok', secret: false, dealt: true, survived: 0, note: null });
      this.assignOwners(true);
      this.proposal = null;         // {word, by, agrees: [seats]}
      this.accused = null;          // {word, by}
      this.result = null;           // {win, how: 'exact'|'judged'}
      this.log = [];
    }

    // every board has a clerk: with fewer clerks than boards some hold two; with more, boards go round
    assignOwners(all) {
      const G = this.guessers(), held = {};
      G.forEach((s) => { held[s] = 0; });
      this.slots.forEach((sl) => { if (!all && sl.owner >= 0 && sl.status !== 'empty') held[sl.owner]++; });
      this.slots.forEach((sl, i) => {
        if (!all && sl.owner >= 0 && sl.status !== 'empty') return;
        let best = -1;
        for (const s of G) if (best < 0 || held[s] < held[best] || (held[s] === held[best] && (this.wrote[s] || 0) < (this.wrote[best] || 0))) best = s;
        sl.owner = best; held[best]++;
        if (!all) this.wrote[best] = (this.wrote[best] || 0) + 1;   // count the board they've been handed
      });
    }
    counterReady() { return this.slots.every((s) => s.status === 'ok'); }

    act(seat, a) {
      a = a || {};
      const no = (error) => ({ ok: false, error });
      const isK = seat === this.knower;
      const t = a.t;

      if (t === 'again') {
        if (this.phase !== 'end') return no('This customer hasn’t gone home yet.');
        this.gameNo++;
        this.newCase((this.knower + 1) % this.N);
        return { ok: true };
      }

      if (this.phase === 'pick') {
        if (t !== 'pick') return no(isK ? 'First pick the item you lost.' : 'The customer is picking what they lost.');
        if (!isK) return no('Only the customer picks the lost item.');
        const i = a.i | 0;
        if (i < 0 || i >= 6) return no('Pick one of the six items on your card.');
        this.secret = WORD_CARDS[this.secretCard][i];
        this.slots.forEach((s) => { s.secret = norm(s.word) === norm(this.secret); });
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
        if (t === 'write') {
          const sl = this.slots[a.slot | 0];
          if (!sl) return no('No such board.');
          if (isK) return no('The customer can’t bring things up to the counter.');
          if (sl.owner !== seat) return no('That board belongs to ' + this.players[sl.owner].name + '.');
          if (sl.status === 'ok') return no('That item is already on the counter.');
          const w = clean(a.word, RULES.maxWord);
          if (!w) return no('Write something first.');
          if (/\d/.test(w) && !/[a-z]/i.test(w)) return no('Write the name of a thing.');
          const dup = this.slots.find((o) => o !== sl && o.status !== 'empty' && sameWord(o.word, w));
          if (dup) return no(dup.word + ' is already on the counter. Every item has to be different.');
          sl.word = w; sl.status = 'pending'; sl.secret = norm(w) === norm(this.secret); sl.dealt = false; sl.note = null;
          return { ok: true };
        }
        if (t === 'unwrite') {
          const sl = this.slots[a.slot | 0];
          if (!sl || sl.owner !== seat || sl.status !== 'pending') return no('You can only take back an item the customer hasn’t checked yet.');
          sl.status = 'empty'; sl.word = ''; sl.secret = false;
          return { ok: true };
        }
        if (t === 'fit') {
          if (!isK) return no('Only the customer says whether an item fits.');
          const sl = this.slots[a.slot | 0];
          if (!sl || sl.status !== 'pending') return no('That board has nothing to check.');
          if (a.ok) { sl.status = 'ok'; sl.note = null; }
          else {
            if (sl.secret && a.why !== 'same') return no('That’s your item: it fits every detail.');
            sl.note = { word: sl.word, why: a.why === 'same' ? 'same' : 'fit' };
            sl.status = 'empty'; sl.word = ''; sl.secret = false;
          }
          return { ok: true };
        }
        if (t === 'mine') {   // the customer privately marks a true synonym of their item
          if (!isK) return no('Only the customer knows that.');
          const sl = this.slots[a.slot | 0];
          if (!sl || sl.status === 'empty') return no('That board is empty.');
          if (norm(sl.word) === norm(this.secret)) return no('That one is your item word for word.');
          if (!sl.secret && this.slots.some((o) => o !== sl && o.secret)) return no('Another item on the counter is already yours. Two can’t both be it.');
          sl.secret = !sl.secret;
          return { ok: true };
        }
        if (t === 'redraw') {
          if (!isK) return no('Only the customer has detail cards.');
          if (this.redrawsLeft <= 0) return no('You’ve already thrown back your hand for this customer.');
          this.redrawsLeft--;
          const old = this.hand; this.hand = [];
          for (let i = 0; i < RULES.hand; i++) this.hand.push(this.drawClue());
          this.clueBag = this.clueBag.concat(old).filter((c) => !this.hand.includes(c));
          return { ok: true };
        }
        if (t === 'clue') {
          if (!isK) return no('Only the customer describes the item.');
          if (!this.counterReady()) return no('Wait until all ' + RULES.slots + ' items are on the counter.');
          const card = a.card | 0;
          if (!this.hand.includes(card)) return no('That card isn’t in your hand.');
          const fill = clean(a.fill, RULES.maxFill);
          if (!fill) return no('Fill in the blank.');
          if (joined(fill)) return no('One idea per detail: no “and”, “or” or “not” in the blank.');
          if (namesItem(fill, this.secret)) return no('You can’t name your own item.');
          const keep = new Set((a.keep || []).map((x) => x | 0).filter((x) => x >= 0 && x < this.slots.length));
          for (let i = 0; i < this.slots.length; i++) if (this.slots[i].secret && !keep.has(i)) return no(this.slots[i].word + ' is your item, so the detail is true of it. It stays.');
          const wrongKept = [...keep].filter((i) => !this.slots[i].secret);
          if (!wrongKept.length) return no('The detail has to be true of at least one wrong item on the counter.' + (this.slots.some((s) => s.secret) ? ' Your own item doesn’t count.' : ''));
          if (keep.size >= this.slots.length) return no('The detail has to be false for at least one item. Send something back to the shelf.');
          const prompt = CLUES[card];
          const kept = [], shelved = [];
          this.slots.forEach((sl, i) => {
            if (keep.has(i)) { kept.push(sl.word); sl.survived++; sl.note = null; }
            else { shelved.push(sl.word); sl.note = { word: sl.word, why: 'clue' }; sl.status = 'empty'; sl.word = ''; sl.secret = false; sl.survived = 0; }
          });
          this.clues.push({ prompt, fill, text: fillClue(prompt, fill), kept, shelved });
          this.hand.splice(this.hand.indexOf(card), 1); this.hand.push(this.drawClue());
          this.proposal = null;
          if (this.round >= this.rounds) { this.phase = 'accuse'; this.slots.forEach((sl) => { if (sl.status === 'empty') sl.owner = -1; }); }
          else { this.round++; this.assignOwners(false); }
          return { ok: true };
        }
        return no(isK ? 'Check the new items, then describe yours.' : 'Bring something up to your empty tag, or suggest what to hand over.');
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

    // everyone behind the counter has agreed: put it to the customer
    maybeAccuse() {
      const p = this.proposal;
      if (!p || p.agrees.length < this.guessers().length) return;
      this.accused = { word: p.word, by: p.by, round: this.clues.length };
      this.proposal = null;
      if (norm(p.word) === norm(this.secret)) this.finish(true, 'exact');
      else this.phase = 'judge';
    }
    finish(win, how) {
      this.result = { win, how };
      if (win) this.won++; else this.lost++;
      this.phase = 'end';
    }

    botStep() { return false; }
    over() { return false; }

    view(seat) {
      const isK = seat === this.knower, open = this.phase === 'end';
      const v = {
        seat, phase: this.phase, players: this.players, knower: this.knower, isKnower: isK, guessers: this.guessers(),
        round: this.round, rounds: this.rounds, cluesPlayed: this.clues.length, gameNo: this.gameNo, won: this.won, lost: this.lost,
        clues: this.clues.map((c) => ({ text: c.text, prompt: c.prompt, fill: c.fill, kept: c.kept.slice(), shelved: c.shelved.slice() })),
        slots: this.slots.map((s) => ({ word: s.word, owner: s.owner, status: s.status, survived: s.survived, dealt: s.dealt, note: s.note, secret: (isK || open) ? s.secret : undefined })),
        ready: this.counterReady(),
        proposal: this.proposal ? { word: this.proposal.word, by: this.proposal.by, agrees: this.proposal.agrees.slice() } : null,
        accused: this.accused, result: this.result,
        maxWord: RULES.maxWord, maxFill: RULES.maxFill,
      };
      if (isK || open) v.secret = this.secret;
      if (isK && this.phase === 'pick') v.card = WORD_CARDS[this.secretCard].slice();
      if (isK) { v.hand = this.hand.map((i) => ({ id: i, prompt: CLUES[i] })); v.redrawsLeft = this.redrawsLeft; }
      if (open) v.card = WORD_CARDS[this.secretCard].slice();
      return v;
    }
  }

  const api = { Game, RULES, CLUES, WORD_CARDS, sameWord, norm, fillClue, joined, namesItem };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LostAndFound = api;
})(typeof window !== 'undefined' ? window : globalThis);
