/* Rad Libs — rules engine (online tables only, no bots).
   A cooperative fill-in-the-blank party game. One player is the guesser; everyone else secretly writes one
   word onto a sentence card without seeing the sentence, and the guesser reads the finished story aloud,
   saying "BEEP" wherever the secret word goes. Runs in the host's browser through the shared table
   (assets/js/dev-table.js) and in node for sim.js.

   Each round:
     1. The guesser picks a number from 1 to 6 on a word card they can't see. Everyone else sees the word.
     2. Sentence cards are dealt face down to the writers in story order, clockwise from the guesser:
        one Opening, Middles, one Ending. A writer sees only the card's back (Opening/Middle/Ending and the
        part of speech) and writes one word about the secret word. With 3 players each writer takes two.
     3. The guesser flips the cards one at a time and reads the story. After any card they may guess:
        right with a card still face down is 2 stars, right after the last card is 1, wrong is 0.
   Seven rounds; the table compares its stars with the scale in RANKS. A guess that isn't spelled like the
   secret word goes to the writers, who say whether it's the same thing. Every tunable number is in RULES. */
(function (root) {
  'use strict';
  const RULES = {
    minPlayers: 3, maxPlayers: 6,
    rounds: 7,             // rounds in a game; the guesser moves one seat left each round
    early: 2,              // stars for a right guess with at least one card still face down
    late: 1,               // stars for a right guess after every card is face up
    cardsPerWriter: (n) => (n === 3 ? 2 : 1),   // 3 players: each writer writes two cards
    maxWord: 24,           // longest word a writer can write
    maxGuess: 32,          // longest guess
  };
  // the scale in the rulebook, out of rounds × early stars
  const RANKS = [[14, 'Totally rad!'], [11, 'Radical'], [8, 'Pretty rad'], [4, 'Kinda rad'], [0, 'Not very rad']];
  const POS = {
    noun: { label: 'Noun', ask: 'A thing' },
    adjective: { label: 'Adjective', ask: 'What’s it like?' },
    verb: { label: 'Verb', ask: 'What does it do?' },
    adverb: { label: 'Adverb', ask: 'How? (-ly)' },
  };

  /* The 175 sentence cards: enough for five games at six players with no card twice. ★ is the secret word
     (read as BEEP), ___ is the writer's blank. Kept in step with Darren's Bleep Sentence Cards sheet.
     O = Opening, M = Middle, E = Ending; n/a/v/d = noun, adjective, verb, adverb. */
  const SENTENCES = `
O|a|Nobody at the family reunion expected the ★ to be so ___.
O|a|Ladies and gentlemen, please welcome to the stage the extremely ___ ★!
O|a|It was a dark and stormy night, and the ★ was feeling ___.
O|a|Our story begins in a small town, where the ★ was famous for being ___.
O|n|Once upon a time, the ★ walked into a bar carrying the ___.
O|n|The ★ woke up one morning and realized it had swallowed the ___.
O|n|Every Tuesday, the ★ met the ___ for brunch.
O|v|For years, the ★ dreamed of one thing: to ___ on live television.
O|v|Doctors told the ★ it would never ___ again.
O|v|The ★ only had one rule: never ___ before noon.
O|d|On the first day of school, the ★ walked into homeroom ___.
O|d|The ★ arrived at the wedding ___, which nobody appreciated.
O|a|Experts agree the ★ has always been a little ___.
O|a|The ★ had just turned forty and was feeling surprisingly ___.
O|a|Good evening, and welcome to the news at six. Tonight’s top story: the dangerously ___ ★.
O|a|Nobody wanted to sit next to the ★ on the plane, because it was so ___.
O|a|On the first day of summer camp, the ★ was voted Most ___.
O|a|Every family has one relative who is a bit too ___, and ours is the ★.
O|a|The ★ looked in the mirror and whispered, “Today, I will be ___.”
O|n|It all started when the ★ found the ___ in the back of the fridge.
O|n|The ★ had saved up for years to buy the ___.
O|n|Long ago, the ★ was raised in the forest by the ___.
O|n|On its first day at the new job, the ★ was assigned to work with the ___.
O|n|At the yard sale, the ★ was being sold as a set with the ___.
O|n|Legend says the ★ was born inside the ___.
O|v|All the ★ ever wanted was to ___ at the Olympics.
O|v|The ★ set three alarms so it could ___ before sunrise.
O|v|The ★ was the first in its family to ___ professionally.
O|v|Ever since it was little, the ★ was told it could not ___.
O|v|The ★ moved to the big city to ___ on Broadway.
O|v|On New Year’s Eve, the ★ made a resolution to ___ less.
O|d|The ★ signed up for the spelling bee ___.
O|d|The ★ boarded the cruise ship ___ and waved goodbye.
O|d|On the morning of the big game, the ★ stretched ___.
O|d|The ★ opened its birthday presents ___ while everyone watched.
M|n|Things got worse when the ★ was banned from the all-you-can-eat buffet for hiding the ___ in its pants.
M|n|Around lunchtime, the ★ traded its entire life savings for the ___.
M|n|The neighbors complained that the ★ kept leaving the ___ on their lawn.
M|n|Without warning, the ★ was chased down the highway by the ___.
M|n|At the PTA meeting, the ★ gave a forty-slide presentation about the ___.
M|n|To the ★’s horror, the ___ showed up wearing the same outfit.
M|n|The police found the ★ asleep in the produce aisle, hugging the ___.
M|n|Then the ★ started a podcast, and the only guest was the ___.
M|n|Later that night, the ★ tried to sneak into the movies hidden inside the ___.
M|n|At the pet store, the ★ insisted on adopting the ___.
M|n|Then the ★ tried to return the ___ without a receipt.
M|n|By dinnertime, the ★ had built a shrine to the ___ in the garage.
M|n|Meanwhile, the ★ lost a staring contest to the ___.
M|n|The ★ got a tattoo of the ___ on its lower back.
M|n|Later, the ★ ran for class president against the ___.
M|n|At the museum, the ★ was mistaken for the ___ and put on display.
M|n|The ★ was asked to leave the library for reading out loud to the ___.
M|n|Things got awkward when the ★ invited the ___ to prom.
M|n|The ★ spent the whole afternoon arguing with the ___ about taxes.
M|n|Then the ★ got stuck in an elevator with the ___.
M|n|At the zoo, the ★ climbed into the enclosure to hug the ___.
M|n|Around midnight, the ★ called its ex, the ___.
M|n|Without asking, the ★ borrowed the ___ and never gave it back.
M|n|During the camping trip, the ★ was carried off by the ___.
M|n|The ★ tried to pay for groceries with the ___.
M|n|At the science fair, the ★ entered the ___ and somehow won.
M|n|Then the ★ adopted the ___ and named it Kevin.
M|n|Halfway through the flight, the ★ demanded to speak to the ___.
M|n|That weekend, the ★ wrote a very long love letter to the ___.
M|n|To impress its date, the ★ bought the ___ an expensive dinner.
M|n|At the haunted house, the ★ was frightened by the ___.
M|n|The ★’s landlord found the ___ living in its closet.
M|v|Meanwhile, the ★ signed up for a community college class on how to ___.
M|v|At the job interview, the ★ was asked to ___ for the hiring manager.
M|v|Everyone gasped when the ★ began to ___ in the middle of the church service.
M|v|Of course, the ★ refused to ___ without a full marching band.
M|v|Later, the ★ was caught trying to ___ in the hotel pool.
M|v|The ★ hired a personal trainer just to learn how to ___ properly.
M|v|Grandma always said the ★ would ___ someday, and Grandma was right.
M|v|Then, live on the evening news, the ★ started to ___ and would not stop.
M|v|At the talent show, the ★ attempted to ___ blindfolded.
M|v|Then the ★ tried to ___ during a moment of silence.
M|v|At the wedding reception, the ★ grabbed the microphone and began to ___.
M|v|Nobody could stop the ★ once it started to ___ at the buffet.
M|v|Meanwhile, the ★ posted a video teaching people how to ___.
M|v|The lifeguard blew the whistle because the ★ kept trying to ___.
M|v|At the parent-teacher conference, the ★ suddenly decided to ___.
M|v|The ★ promised the judge it would never ___ in public again.
M|v|On the first date, the ★ tried very hard not to ___.
M|v|The ★ was kicked out of yoga class for trying to ___.
M|v|For its science project, the ★ taught a hamster to ___.
M|v|At the airport, security asked the ★ to ___ one more time.
M|v|The ★ went viral for trying to ___ on a trampoline.
M|v|Then the ★ snuck into the neighbor’s backyard to ___.
M|v|In the middle of math class, the ★ stood up to ___.
M|v|The ★ was fined fifty dollars for trying to ___ on the subway.
M|v|At the library, the ★ got shushed for trying to ___.
M|v|The coach told the ★ it needed to ___ harder.
M|v|Before bed, the ★ likes to ___ for twenty minutes.
M|v|The ★ entered a contest to see who could ___ the longest.
M|a|By noon, the ★ had gotten so ___ that the mayor declared a state of emergency.
M|a|Meanwhile, the ★ joined a dating app and described itself as “fun, loyal, and ___.”
M|a|Sadly, the ★ was not ___ enough to sit at the cool kids’ lunch table.
M|a|At the talent show, the judges called the ★ “the most ___ thing we’ve ever seen.”
M|a|The ★’s therapist gently suggested it was being a little too ___.
M|a|Things took a turn when the ★ got a haircut that made it look extremely ___.
M|a|One online review simply read: “The ★ was ___. Two stars.”
M|a|Somehow, the ★ was even more ___ in person.
M|a|By the end of the day, the ★ was so ___ that its own mother didn’t recognize it.
M|a|The ★’s new roommate described it as “kind of ___.”
M|a|Things went downhill when the ★ drank three energy drinks and became incredibly ___.
M|a|At the job interview, the ★ said its greatest weakness was being too ___.
M|a|Even the substitute teacher thought the ★ was way too ___.
M|a|The ★ dyed its hair and suddenly looked very ___.
M|a|The doctor took one look at the ★ and said, “Wow, that’s ___.”
M|a|After the makeover, the ★ felt fresh, confident, and ___.
M|a|Nobody had ever seen the ★ looking so ___.
M|a|Unfortunately, the ★ was far too ___ to fit through the drive-thru.
M|a|On the class trip, the ★ was the most ___ one on the bus.
M|a|The ★’s grandma knitted it a sweater that said “Certified ___.”
M|a|The fortune teller warned the ★ that it would soon become ___.
M|a|The ★ tried a new face cream and woke up looking ___.
M|a|The ★ was so ___ that the neighbors started a petition.
M|a|At the family barbecue, Uncle Rick called the ★ “a little too ___.”
M|a|The ★ failed its driving test for being too ___.
M|a|The ★ got a job at the mall but was fired for being too ___.
M|a|The ★ showed up to the costume party dressed as something ___.
M|a|The ★’s morning smoothie made it feel extra ___.
M|d|Then the ★ slow-danced ___ with the vice principal.
M|d|When the fire alarm went off, the ★ left the building ___.
M|d|At the DMV, the ★ waited in line ___ for six hours.
M|d|The ★ ate an entire rotisserie chicken ___ in the parking lot.
M|d|During the family photo, the ★ smiled ___.
M|d|The ★ read the bedtime story ___.
M|d|Then the ★ parallel parked ___ in front of the whole neighborhood.
M|d|The ★ sang the national anthem ___ at the ballgame.
M|d|At the spa, the ★ relaxed ___ in the mud bath.
M|d|The ★ ordered a large coffee ___.
M|d|When nobody was looking, the ★ climbed the flagpole ___.
M|d|The ★ apologized to the neighbors ___.
M|d|The ★ strutted down the runway ___ at fashion week.
M|d|During the job interview, the ★ shook hands ___.
M|d|The ★ cannonballed into the swimming pool ___.
M|d|The ★ flossed its teeth ___ before the dentist appointment.
M|d|The ★ answered the phone ___.
E|n|And to this day, the ★ is legally married to the ___.
E|n|In the end, the ★ was replaced by the ___, and honestly, nobody noticed.
E|n|The ★ now lives happily in Florida with its best friend, the ___.
E|n|And that is why there’s a statue of the ★ riding the ___ in front of City Hall.
E|n|The ★ and the ___ are now in a band together, and they’re terrible.
E|n|In the end, the ★ was knighted by the queen and given the ___.
E|n|Today, the ★ is the proud owner of the ___.
E|n|And that’s how the ★ ended up on the cover of a magazine with the ___.
E|n|These days, the ★ teaches a night class about the ___.
E|n|The ★’s autobiography is called “Me and the ___.”
E|n|The ★ retired to a farm upstate with the ___.
E|v|The moral of the story: never let the ★ ___ at a funeral.
E|v|To this day, if you listen closely, you can still hear the ★ ___.
E|v|And that, children, is why the ★ is no longer allowed to ___ at the water park.
E|v|These days, the ★ makes six figures teaching celebrities how to ___.
E|v|Next time you’re at the mall, look up, and you might just see the ★ ___.
E|v|The ★ still can’t ___, but it’s trying its best.
E|v|To this day, the ★ refuses to ___ unless it’s paid in cash.
E|v|And that’s why there’s now a law that the ★ may only ___ on weekends.
E|v|The ★’s grandchildren still beg it to ___ at Thanksgiving.
E|a|The ★ was later elected mayor with the slogan “Stay ___.”
E|a|Hollywood is now making a movie about the ★ called “Too ___ to Die.”
E|a|Scientists still can’t explain how the ★ got so ___.
E|a|The ★’s tombstone simply reads: “It was ___.”
E|a|And from that day forward, the ★ was never ___ again.
E|a|The ★ won the city’s award for Most ___ Citizen.
E|a|The ★’s reality show, “Keeping It ___,” is now in its fifth season.
E|a|In the end, everyone agreed the ★ was just misunderstood and very ___.
E|a|The ★’s new perfume is called “Simply ___.”
E|a|Looking back, the ★ admits it was being a little ___.
E|a|The next day’s headline read: “Local ★ Too ___ for Its Own Good.”
E|d|And the ★ lived ___ ever after.
E|d|The ★ took a bow ___, and the crowd went wild.
E|d|And then the ★ rode off into the sunset ___.
E|d|Finally, the ★ fell asleep ___, dreaming of tomorrow.
`.trim().split('\n').map((l, id) => {
    const [t, p, text] = l.split('|');
    return { id, type: { O: 'opening', M: 'middle', E: 'ending' }[t], pos: { n: 'noun', a: 'adjective', v: 'verb', d: 'adverb' }[p], text };
  });

  /* The 50 secret word cards. Each mixes an animal, a person, a food, an object, a place or thing in nature,
     and a wild card, in a different order on every card, so the number you pick says nothing about the word. */
  const WORD_CARDS = [
    "penguin|ninja|onion|wig|desert island|sneeze",
    "babysitter|coconut|sunglasses|cave|hiccup|giraffe",
    "lemon|high heel|swamp|tattoo|octopus|mail carrier",
    "bowling ball|mountain|mustache|raccoon|referee|cheese",
    "campfire|belly button|flamingo|chef|broccoli|garden hose",
    "eyebrow|kangaroo|lumberjack|bagel|snow globe|lightning bolt",
    "hamster|ballerina|garlic|pillow|volcano|toenail",
    "vampire|chili pepper|toilet|tornado|nightmare|shark",
    "popsicle|shopping cart|iceberg|magic carpet|pigeon|zombie",
    "wheelbarrow|rainbow|crystal ball|sloth|wizard|fortune cookie",
    "cactus|disco ball|llama|clown|cotton candy|hot tub",
    "parade|porcupine|surgeon|jelly bean|treadmill|snowman",
    "peacock|substitute teacher|egg|lava lamp|waterfall|fireworks",
    "DJ|avocado|fire extinguisher|moon|piggy bank|goldfish",
    "potato|smoke detector|sun|report card|gorilla|bodybuilder",
    "remote control|cloud|parking ticket|skunk|detective|gingerbread house",
    "lighthouse|traffic cone|camel|mermaid|turkey|piñata",
    "stop sign|owl|knight|soup|toaster|castle",
    "lobster|scuba diver|sandwich|vacuum|igloo|mailbox",
    "auctioneer|cereal|umbrella|haunted house|vending machine|squirrel",
    "bacon|toothbrush|roller coaster|karaoke machine|hippo|toddler",
    "trampoline|submarine|metal detector|chameleon|grandpa|peanut butter",
    "hot air balloon|jigsaw puzzle|rooster|bride|smoothie|refrigerator",
    "rubber band|jellyfish|cheerleader|bubble gum|alarm clock|rocket",
    "beaver|janitor|nachos|rubber duck|school bus|paper airplane",
    "weather reporter|pie|lawn mower|ice cream truck|sock puppet|koala",
    "mushroom|ceiling fan|helicopter|teddy bear|mosquito|butler",
    "bathtub|tractor|yo-yo|panda|pilot|carrot",
    "sailboat|whoopee cushion|walrus|ghost|wedding cake|couch",
    "boomerang|bulldog|robot|pizza|microwave|monster truck",
    "snail|alien|taco|blender|garbage truck|pogo stick",
    "tooth fairy|pancake|flashlight|tree house|water balloon|eagle",
    "popcorn|backpack|swimming pool|snowball|zebra|sumo wrestler",
    "sock|bowling alley|sandbox|turtle|yoga instructor|watermelon",
    "car wash|swing set|bat|barista|burrito|mirror",
    "hula hoop|moose|beekeeper|spaghetti|candle|elevator",
    "parrot|umpire|pickle|hammer|escalator|jack-in-the-box",
    "caveman|donut|ladder|Ferris wheel|pinball machine|crab",
    "hot dog|scissors|carousel|gumball machine|ostrich|opera singer",
    "stapler|sandcastle|bubble bath|poodle|goalie|marshmallow",
    "scarecrow|wrecking ball|rattlesnake|lifeguard|banana|piano",
    "birdhouse|dolphin|dentist|lasagna|bicycle|pumpkin",
    "ladybug|pirate|pretzel|skateboard|sunflower|slot machine",
    "astronaut|cupcake|balloon|tumbleweed|crossword puzzle|bear",
    "sushi|kite|glacier|baby tooth|toad|mime",
    "telescope|geyser|trophy|pelican|magician|waffle",
    "quicksand|treasure chest|mule|firefighter|meatball|typewriter",
    "time machine|unicorn|plumber|burger|guitar|thunderstorm",
    "dragon|librarian|corn dog|drum|earthquake|birthday party",
    "cowboy|ice cream cone|crown|comet|wedding|dinosaur",
  ].map((c) => c.split('|'));

  /* ---------------------------------------------------------------- matching words */
  function norm(s) {
    let t = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(a|an|the|some|my) /, '');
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
  // the same word, forgiving case, articles, spaces, plurals and a small typo; two different secret words never match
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
  // the secret word with an ending on it: sunny for sun, penguins, piratey, magically for magic
  const ENDINGS = ['', 's', 'es', 'y', 'ey', 'ly', 'ily', 'ish', 'like', 'er', 'ers', 'ing', 'ed', 'ie', 'ies', 'ness', 'ful', 'ic', 'ical', 'ically'];
  function formOf(w, secret) {
    const x = norm(w), y = String(secret).toLowerCase().replace(/[^a-z]/g, '');
    if (!x || !y || !x.startsWith(y.slice(0, Math.max(3, y.length - 1)))) return false;
    for (const stem of [y, y.slice(0, -1), y + y.slice(-1)]) if (x.startsWith(stem) && ENDINGS.includes(x.slice(stem.length))) return true;
    return false;
  }
  // one half of a one-word compound: jelly for jellyfish, cake for pancake, goal for goalie
  const partOf = (w, secret) => { const x = norm(w), y = String(secret).toLowerCase().replace(/[^a-z]/g, ''); return x.length >= 4 && x !== y && (y.startsWith(x) || y.endsWith(x)); };
  // why a writer's word isn't allowed, or '' if it is
  function wordWhy(word, secret) {
    const w = clean(word, 200);
    if (!w) return 'Write a word first.';
    if (/\s/.test(w)) return 'One word only.';
    if (!/^[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ'’-]*$/.test(w)) return 'Letters only: one real word.';
    if (w.length > RULES.maxWord) return 'That word is too long.';
    if (sameWord(w, secret)) return 'That’s the secret word itself.';
    if (formOf(w, secret)) return 'That’s a form of the secret word.';
    if (String(secret).split(/[\s-]+/).some((p) => p.length >= 3 && sameWord(p, w)) || partOf(w, secret)) return 'That’s part of the secret word.';
    return '';
  }
  const fillIn = (text, word, secretShown) => text.replace('★', secretShown || 'BEEP').replace('___', word);

  function rngOf(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------------------------------------------------------------- the game */
  class Game {
    // players: [{name}]; opts: {}; env: {seed} for tests
    constructor(players, opts, env) {
      env = env || {};
      this.players = players.map((p) => ({ name: p.name }));
      this.N = this.players.length;
      this.rng = rngOf(env.seed || (Math.random() * 4294967296) >>> 0);
      this.gameNo = 0;
      this.newGame(env.guesser != null ? env.guesser : Math.floor(this.rng() * this.N));
    }
    newGame(first) {
      this.gameNo++;
      this.first = first;
      this.round = 0; this.stars = 0; this.history = [];
      this.decks = { opening: [], middle: [], ending: [] };
      for (const s of shuffle(SENTENCES, this.rng)) this.decks[s.type].push(s.id);
      this.wordDeck = shuffle(WORD_CARDS.map((c, i) => i), this.rng);
      this.nextRound();
    }
    nextRound() {
      this.round++;
      this.guesser = (this.first + this.round - 1) % this.N;
      this.card = this.wordDeck.pop();
      if (this.card == null) { this.wordDeck = shuffle(WORD_CARDS.map((c, i) => i), this.rng); this.card = this.wordDeck.pop(); }
      this.pick = null; this.secret = null;
      this.slots = []; this.flipped = 0; this.guess = null; this.result = null;
      this.phase = 'pick';
    }
    writers() { const w = []; for (let k = 1; k < this.N; k++) w.push((this.guesser + k) % this.N); return w; }
    draw(type) {
      if (!this.decks[type].length) this.decks[type] = shuffle(SENTENCES.filter((s) => s.type === type).map((s) => s.id), this.rng);
      return this.decks[type].pop();
    }
    deal() {
      // story order, clockwise from the guesser: with three players the writers go round twice
      const w = this.writers(), K = w.length * RULES.cardsPerWriter(this.N);
      for (let k = 0; k < K; k++) {
        const type = k === 0 ? 'opening' : k === K - 1 ? 'ending' : 'middle';
        this.slots.push({ card: this.draw(type), writer: w[k % w.length], word: null });
      }
    }

    act(seat, a) {
      a = a || {};
      const t = a.t, isG = seat === this.guesser;
      const no = (error) => ({ ok: false, error });
      if (t === 'again') {
        if (this.phase !== 'over') return no('The game isn’t over yet.');
        this.newGame((this.first + 1) % this.N); return { ok: true };
      }
      if (this.phase === 'pick') {
        if (t !== 'pick') return no(isG ? 'Pick a number from 1 to 6.' : 'The guesser is picking a number.');
        if (!isG) return no('Only the guesser picks the number.');
        const i = a.i | 0; if (i < 0 || i > 5) return no('Pick a number from 1 to 6.');
        this.pick = i; this.secret = WORD_CARDS[this.card][i];
        this.deal(); this.phase = 'write';
        return { ok: true };
      }
      if (this.phase === 'write') {
        if (t === 'write' || t === 'unwrite') {
          const s = this.slots[a.slot | 0];
          if (!s) return no('That card isn’t on the table.');
          if (s.writer !== seat) return no(isG ? 'You’re the guesser: wait for the story.' : 'That card is someone else’s.');
          if (t === 'unwrite') { s.word = null; return { ok: true }; }
          const w = clean(a.word, 200), why = wordWhy(w, this.secret);
          if (why) return no(why);
          s.word = w;
          if (this.slots.every((x) => x.word)) this.phase = 'story';
          return { ok: true };
        }
        return no(isG ? 'The writers are still writing.' : 'Write your word on your card.');
      }
      if (this.phase === 'story') {
        if (!isG) return no(t === 'guess' ? 'Only the guesser guesses.' : 'The guesser is reading the story.');
        if (t === 'flip') {
          if (this.flipped >= this.slots.length) return no('Every card is face up. Make your guess.');
          this.flipped++; return { ok: true };
        }
        if (t === 'guess') {
          if (!this.flipped) return no('Flip the first card before you guess.');
          const g = clean(a.word, RULES.maxGuess);
          if (!g) return no('Type your guess.');
          this.guess = { word: g, early: this.flipped < this.slots.length, at: this.flipped };
          if (sameWord(g, this.secret)) this.finish(true, 'exact');
          else this.phase = 'judge';
          return { ok: true };
        }
        return no('Flip the next card, or guess.');
      }
      if (this.phase === 'judge') {
        if (t !== 'judge') return no(isG ? 'The writers are checking your guess.' : 'Is it the same thing as the secret word?');
        if (isG) return no('The writers decide whether your guess counts.');
        this.finish(!!a.ok, 'judged');
        return { ok: true };
      }
      if (this.phase === 'result') {
        if (t !== 'next') return no('On to the next round.');
        if (this.round >= RULES.rounds) { this.phase = 'over'; return { ok: true }; }
        this.nextRound(); return { ok: true };
      }
      return no('This game is over.');
    }
    finish(win, how) {
      const got = win ? (this.guess.early ? RULES.early : RULES.late) : 0;
      this.stars += got;
      this.flipped = this.slots.length;               // the rest of the story is read out either way
      this.result = { win, how, stars: got };
      this.history.push({ round: this.round, guesser: this.guesser, secret: this.secret, guess: this.guess.word, at: this.guess.at, of: this.slots.length, stars: got });
      this.phase = 'result';
    }
    maxStars() { return RULES.rounds * RULES.early; }
    rank() { return RANKS.find(([min]) => this.stars >= min * this.maxStars() / 14)[1]; }

    botStep() { return false; }
    over() { return false; }

    view(seat) {
      const isG = seat === this.guesser, open = this.phase === 'result' || this.phase === 'over' || this.phase === 'judge';
      const v = {
        seat, phase: this.phase, players: this.players, guesser: this.guesser, isGuesser: isG, writers: this.writers(),
        round: this.round, rounds: RULES.rounds, stars: this.stars, maxStars: this.maxStars(), gameNo: this.gameNo,
        flipped: this.flipped, guess: this.guess, result: this.result, history: this.history.slice(),
        rank: this.phase === 'over' ? this.rank() : null, ranks: RANKS, early: RULES.early, late: RULES.late,
        maxWord: RULES.maxWord, maxGuess: RULES.maxGuess, cardNo: this.card + 1, pick: this.pick,
      };
      if (!isG || open) { v.secret = this.secret; v.card = WORD_CARDS[this.card].slice(); }
      v.slots = this.slots.map((s, k) => {
        const c = SENTENCES[s.card], up = k < this.flipped || this.phase === 'over' || this.phase === 'result';
        const o = { type: c.type, pos: c.pos, writer: s.writer, done: !!s.word, up };
        if (up) { o.text = c.text; o.word = s.word; }
        else if (s.writer === seat) o.word = s.word;     // your own card: you see your word, never the sentence
        return o;
      });
      return v;
    }
  }

  const api = { Game, RULES, RANKS, POS, SENTENCES, WORD_CARDS, sameWord, norm, wordWhy, fillIn };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RadLibs = api;
})(typeof window !== 'undefined' ? window : globalThis);
