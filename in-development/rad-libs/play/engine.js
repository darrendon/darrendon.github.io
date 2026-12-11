/* Rad Libs — rules engine and bots.
   A cooperative fill-in-the-blank party game. One player is the guesser; everyone else secretly writes one
   word into a story without seeing it, and the guesser reads the finished story aloud, saying "BLANK"
   wherever the secret word goes. Runs in the host's browser through the shared table
   (assets/js/dev-table.js) and in node for sim.js.

   Each round:
     1. The guesser picks a number from 1 to 4 on a word card they can't see; each number is a category
        (CATEGORIES), so they know what kind of thing it is. Everyone else sees the word.
     2. A story card comes up: a title and five lines, each line with one blank. Lines 2 and 4 can be
        skipped and the story still makes sense, so a round uses 5, 4 or 3 lines, one for every clue: with 5
        clues all of them, with 4 all but line 4, with 3 only lines 1, 3 and 5. The lines are dealt clockwise
        from the guesser. Each writer sees the title and their own line, never anyone else's, and fills its
        blank with one word that fits the line and points at the secret word. With 3 players each writer
        takes two.
     3. The guesser reads the title, then the story one line at a time, and only then guesses, once: right
        is a star.
   Seven rounds; the table compares its stars with the scale in RANKS. A guess that isn't spelled like the
   secret word goes to the writers, who say whether it's the same thing. Every tunable number is in RULES.
   Bots write from CLUES (a short word list for every secret word) and guess by scoring every secret word
   against the story's words; see botStep. */
(function (root) {
  'use strict';
  const RULES = {
    minPlayers: 3, maxPlayers: 6,
    rounds: 7,             // rounds in a game; the guesser moves one seat left each round
    star: 1,               // stars for a right guess (made after the whole story is read)
    cluesPerWriter: (n) => (n === 3 ? 2 : 1),   // 3 players: each writer writes two lines
    skippable: [3, 1],     // with fewer than 5 clues, drop line 4 first, then line 2 (0-based 3 and 1)
    maxWord: 24,           // longest word a writer can write
    maxGuess: 32,          // longest guess
    // bots
    recall: 0.4,           // chance a bot guesser makes the link from one of the story's words to its secret words
  };
  // the scale in the rulebook, out of 7 stars
  const RANKS = [[7, 'Totally rad!'], [6, 'Radical'], [4, 'Pretty rad'], [2, 'Kinda rad'], [0, 'Not very rad']];
  const POS = {
    noun: { label: 'Noun', ask: 'A thing' },
    adjective: { label: 'Adjective', ask: 'What’s it like?' },
    verb: { label: 'Verb', ask: 'What does it do?' },
    adverb: { label: 'Adverb', ask: 'How? (-ly)' },
  };

  /* The 35 story cards: enough for five games with no story twice. Each is a title and five lines; ★ is the
     secret word (read as BLANK), ___ the writer's blank. Lines 2 and 4 can be skipped. Kept in step with
     the Story Cards tab of Darren's Rad Libs card sheet. n/a/v/d = noun, adjective, verb, adverb. Lines 1, 3
     and 5 always hold at least one noun, the strongest kind of clue, so every round has one. Every blank is
     about the ★ itself (what it's like, what it does, how, or a thing that goes with it), never about
     someone else in the story, so a writer can always aim it at the secret word. */
  const POS_OF = { n: 'noun', a: 'adjective', v: 'verb', d: 'adverb' };
  const STORIES = [];
  for (const l of `
# The ★ Goes to the Dentist
a|The ★ hadn’t been to the dentist in years, and its smile was looking pretty ___.
n|In the waiting room, it nervously flipped through a magazine about the ___.
v|The moment the dentist said “open wide,” the ★ began to ___.
d|The ★ leaned back in the chair and smiled ___.
n|Now the ★ only brushes its teeth with the ___.
# The ★’s First Day at Summer Camp
v|The ★ got dropped off at summer camp and immediately tried to ___.
a|Its bunkmate whispered that the ★ was “kind of ___.”
n|At the campfire, the ★ told a scary story about the ___.
v|During the talent show, the ★ stood up to ___ for the whole camp.
d|On the last day, the ★ hugged the counselors ___ and promised to come back next summer.
# The ★ Runs for Mayor
n|Tired of potholes, the ★ announced it was running for mayor and promised to put the ___ on every corner.
n|Its campaign posters showed the ★ shaking hands with the ___.
d|At the big debate, the ★ answered every question ___.
a|Its opponent called the ★ “dangerously ___.”
v|The ★ won in a landslide and celebrated by stepping up to the podium to ___.
# The ★ Goes on a First Date
a|The ★ spent two hours getting ready for its first date and looked very ___.
v|At the restaurant, it tried very hard not to ___ in front of the waiter.
n|Halfway through dinner, the ★ ordered the ___ for dessert.
d|The ★ told jokes ___ all night long.
n|They’re getting married next spring, right in the middle of the ___.
# The ★ Takes a Road Trip
n|The ★ packed the car with snacks, a map, and the ___.
a|Three hours in, the ★ was already feeling extremely ___.
v|At a gas station in the middle of nowhere, the ★ pulled over to ___.
n|Then it took a wrong turn and ended up at a museum all about the ___.
d|The ★ finally made it to the beach and waded into the ocean ___.
# The ★ Joins a Gym
a|After the holidays, the ★ looked in the mirror and decided it was a little too ___.
n|The trainer handed the ★ a towel, a water bottle, and the ___.
v|For its first workout, the ★ had to ___ for ten minutes straight.
d|The ★ lifted weights ___ until the trainer begged it to stop.
n|Six months later, the ★ is the gym’s most famous member, and there’s a statue of it lifting the ___.
# The ★’s Job Interview
d|The ★ showed up to its job interview ___ and five minutes late.
n|When the boss asked what it could bring to the team, the ★ said, “The ___.”
a|Asked about its greatest weakness, the ★ admitted it can be a little too ___.
v|To prove itself, the ★ offered to ___ right there in the office.
n|The ★ got the job, and now it’s in charge of the ___.
# The ★ Throws a Birthday Party
n|For its birthday, the ★ wanted a cake shaped exactly like the ___.
a|It asked all its guests to dress up as something ___.
v|When the candles were lit, the ★ took a deep breath and began to ___.
n|The best present of all was the ___, wrapped in shiny paper.
d|The party went until midnight, and the ★ fell asleep ___ on a pile of wrapping paper.
# The ★ Goes to the Doctor
a|The ★ hadn’t felt like itself all week. It was tired, cranky, and strangely ___.
n|The doctor looked in its ears and found the ___ inside.
v|When the doctor tapped its knee, the ★ started to ___.
a|The diagnosis was serious: the ★ was “just way too ___.”
n|The doctor’s orders? Two weeks of rest and plenty of the ___.
# The ★ Gets a Pet
v|The ★ had always wanted a pet, someone to ___ with.
n|At the shelter, it fell in love with a puppy that looked just like the ___.
d|The ★ carried the puppy home ___.
v|The very first night, the ★ taught the puppy how to ___.
n|Now the puppy follows the ★ everywhere and sleeps every night curled up on the ___.
# The ★ Goes Camping
n|The ★ pitched its tent deep in the woods, right next to the ___.
d|It tried to start a fire by rubbing two sticks together ___.
a|Around midnight, the ★ heard a noise outside and suddenly felt very ___.
v|Terrified, the ★ grabbed a flashlight and began to ___.
n|It was just a raccoon, who stole the ★’s ___ and ran off into the night.
# The ★ Goes to Prom
a|The ★ rented a tuxedo for prom and looked absolutely ___.
n|Its date pinned a corsage made of the ___ to its chest.
v|When the DJ played its favorite song, the ★ rushed to the dance floor to ___.
d|The ★ danced ___ until the lights came on.
n|At the end of the night, the ★ was crowned prom king and handed the ___.
# The ★ Starts a Band
n|The ★ started a band in its garage, and its first song was called “Ode to the ___.”
v|Every night they practiced until the ★ could ___ in perfect rhythm.
a|At its first concert, the ★ was so ___ that the windows rattled.
n|A record label offered them a contract and a lifetime supply of the ___.
d|Today the ★ plays sold-out stadiums, and it still sings every song ___.
# The ★ Goes to the Beach
d|The ★ ran across the hot sand ___ and dove into the waves.
a|The lifeguard blew the whistle because the ★ looked suspiciously ___.
n|Then the ★ built a giant sandcastle in the shape of the ___.
v|A seagull stole its sandwich, so the ★ chased it down the beach and tried to ___.
a|By sunset, the ★ was sunburned and extremely ___.
# The ★ Bakes a Cake
n|The ★ wanted to win the county fair, so it baked a cake stuffed with the ___.
d|It stirred the batter ___ for three hours.
v|When the cake came out of the oven, the ★ was so proud that it started to ___.
a|The judges took one bite and called the ★ “shockingly ___.”
n|The ★ took home first prize: a blue ribbon and the ___.
# The ★ Moves to the City
a|Life on the farm was too quiet, so the ★ moved to the big city to be more ___.
n|Its tiny apartment had no closet, just the ___.
v|On the subway, the ★ tried to ___ and got a lot of strange looks.
d|The ★ waved ___ at all of its new neighbors.
n|Now the ★ is famous downtown, and the deli even named a sandwich after it, served with the ___.
# The ★ Goes to Court
v|The ★ got a ticket for trying to ___ in the public library.
n|Its lawyer said the whole thing was the fault of the ___.
a|When the ★ took the stand, it swore it was completely ___.
d|The ★ pleaded its case to the jury ___.
n|The judge let the ★ off with a warning and a lifetime ban from the ___.
# The ★ Visits Grandma
d|Every Sunday, the ★ drives over to Grandma’s house ___.
n|Grandma always serves a casserole made of the ___.
a|This week, Grandma pinched the ★’s cheek and said it looked awfully ___.
v|After dinner, Grandma sat on the porch and watched the ★ ___.
n|Before it left, Grandma slipped the ★ ten dollars and the ___.
# The ★ Goes to Space
n|The ★ was chosen for a mission to Mars, and it packed nothing but the ___.
v|During liftoff, the ★ couldn’t stop trying to ___.
d|In zero gravity, the ★ floated around the spaceship ___.
a|The aliens it met thought the ★ was incredibly ___.
n|When the ★ landed back on Earth, it was greeted with a parade and the ___.
# The ★’s Wedding
a|The ★ was getting married, and it had never felt more ___.
n|The wedding cake was topped with a tiny version of the ___.
v|In its vows, the ★ promised to always ___.
d|At the reception, the ★ danced ___ with its new in-laws.
n|For the honeymoon, the happy couple flew off to see the ___.
# The ★ Goes Shopping
n|The ★ went to the mall to buy a new outfit and a gift for the ___.
a|In the changing room, it tried on a jacket that made it look ___.
v|At the register, the ★ tried to pay by offering to ___.
n|Security walked it out of the store, along with the ___.
d|The ★ drove home ___ with fourteen shopping bags.
# The ★ Learns to Drive
a|On the day of its driving test, the ★ was nervous and a little ___.
n|Before starting the car, it adjusted the mirrors and the ___.
d|The ★ pulled out of the parking lot ___.
v|At the stop sign, it forgot to brake and decided to ___ instead.
n|The instructor passed it anyway, and the ★ celebrated by driving straight to the ___.
# The ★ Goes to a Haunted House
v|On Halloween, the ★ dared its friends to ___ inside the haunted house.
n|The front door creaked open, and there stood the ___.
a|With every room it explored, the ★ got more and more ___.
d|The ★ tiptoed up the stairs to the attic ___.
n|The ★ ran outside screaming and didn’t stop until it reached the ___.
# The ★ Opens a Restaurant
n|The ★ opened a fancy restaurant downtown, and its specialty was the ___.
a|The food critic called the ★ “bold, daring, and ___.”
v|Every night, the ★ came out of the kitchen to ___ for the guests.
n|The most popular dish came with a side of the ___.
d|The restaurant got five stars, and the ★ now cooks ___ on TV.
# The ★ Goes Viral
v|One morning, the ★ posted a video of itself trying to ___.
a|The comments called the ★ “weird, but honestly ___.”
n|By lunch, the video had a million views and a remix starring the ___.
d|The ★ answered every reporter’s questions ___.
a|The ★ is now the most ___ celebrity on the internet.
# The ★ at the Olympics
d|The ★ trained ___ for four years to make the Olympic team.
n|Its coach made it practice every morning with the ___.
v|In the final event, the ★ had to ___ faster than anyone in history.
a|The crowd went wild, chanting that the ★ was “so ___.”
n|The ★ won the gold medal and celebrated by eating the ___.
# The ★ Goes to School
a|On the first day of school, the teacher told the class the ★ was “unusually ___.”
n|For show-and-tell, the ★ brought in the ___.
v|In the middle of math class, the ★ raised its hand and began to ___.
d|The ★ got sent to the principal’s office and went ___.
n|At graduation, the ★ gave a long speech about the ___.
# The ★ Goes on a Cruise
n|The ★ won a free cruise and packed its suitcase full of the ___.
v|On the first night, it entered the ship’s talent show to ___.
a|Halfway across the ocean, the sea got rough and the ★ felt very ___.
n|The captain had to rescue the ★ from the ___.
d|When the ship docked, the ★ waved goodbye ___ and swore it would never sail again.
# The ★’s Family Reunion
a|Every summer, the ★ goes to its family reunion, where it’s always the most ___ one there.
n|Uncle Rick always brings his famous dip made from the ___.
v|This year, in the middle of the three-legged race, the ★ decided to ___.
d|The ★ hugged Aunt Linda ___.
n|The family photo now hangs over the fireplace, right next to the ___.
# The ★ Goes to the Movies
n|The ★ bought a ticket to a movie about the ___.
a|Halfway through the popcorn, the ★ started feeling strangely ___.
v|During the scariest part of the movie, the ★ stood up and began to ___.
d|When everyone shushed it, the ★ sat back down ___.
a|The ★ left the movie a review: “It reminded me of myself. Very ___.”
# The ★ Plants a Garden
d|In the spring, the ★ dug up the whole backyard ___.
n|It planted tomatoes, carrots, and the ___.
a|By summer, the ★ was spending all day in the garden and looking incredibly ___.
v|Every morning, the ★ went outside to ___ with its plants.
n|At the county fair, the ★ won first prize for growing the world’s biggest ___.
# The ★ Becomes a Superhero
v|After a strange lab accident, the ★ suddenly had the power to ___.
n|It made a costume out of an old curtain and the ___.
a|It called itself Captain ___.
d|Every night, it patrolled the city ___.
n|The ★ saved the day by defeating its evil nemesis, the ___.
# The ★ Goes Skydiving
a|The ★ always wanted to try skydiving, but now that it was on the plane, it felt ___.
n|The instructor strapped a parachute and the ___ to its back.
d|The ★ jumped out of the plane ___.
v|On the way down, it tried to ___.
n|The ★ landed safely, right in the middle of the ___.
# The ★ Has a Sleepover
n|The ★ invited its friends for a sleepover and stocked up on popcorn and the ___.
v|The ★ kept everyone up until three in the morning trying to ___.
a|When the lights went out, the ★ suddenly got very ___.
d|Then the ★ snored ___ all night long.
n|In the morning, the ★ made everyone pancakes shaped like the ___.
# The ★ Writes a Book
n|The ★ decided to write a book about its life, starting with the day it met the ___.
n|The first chapter was all about its childhood with the ___.
v|In the most dramatic chapter, the ★ finally learns to ___.
a|One critic called the ★ “long-winded, confusing, and ___.”
d|The book became a bestseller, and the ★ now signs copies ___.
`.trim().split('\n')) {
    if (l.startsWith('# ')) STORIES.push({ id: STORIES.length, title: l.slice(2), lines: [] });
    else { const [p, text] = l.split('|'); STORIES[STORIES.length - 1].lines.push({ pos: POS_OF[p], text }); }
  }

  /* The 50 secret word cards. Each lists four words in the same four categories, in the same order, so the
     guesser chooses a category when they choose a number: 1 a person, 2 a place, 3 a thing, 4 a wild card
     (an animal, a food, a ride, the weather, an event…). */
  const CATEGORIES = ['Person', 'Place', 'Thing', 'Wild card'];
  const WORD_CARDS = [
    "goalie|mountain|stapler|cactus",
    "lifeguard|volcano|piano|Ferris wheel",
    "dentist|waterfall|bicycle|fireworks",
    "pirate|library|skateboard|unicorn",
    "astronaut|hospital|balloon|burrito",
    "mime|airport|kite|snowman",
    "magician|zoo|telescope|ice cream truck",
    "firefighter|beach|typewriter|parade",
    "plumber|farm|guitar|dragon",
    "librarian|jungle|drum|marshmallow",
    "cowboy|desert|crown|iceberg",
    "ninja|museum|wig|garbage truck",
    "babysitter|school|sunglasses|time machine",
    "mail carrier|gym|high heel|penguin",
    "referee|bakery|bowling ball|pizza",
    "chef|laundromat|garden hose|tornado",
    "lumberjack|supermarket|snow globe|rocket",
    "ballerina|movie theater|pillow|birthday party",
    "vampire|playground|toilet|giraffe",
    "zombie|circus|shopping cart|taco",
    "wizard|casino|wheelbarrow|rainbow",
    "clown|ski resort|hot tub|submarine",
    "surgeon|water park|treadmill|wedding",
    "substitute teacher|aquarium|lava lamp|octopus",
    "DJ|barbershop|fire extinguisher|spaghetti",
    "bodybuilder|fire station|smoke detector|moon",
    "detective|post office|remote control|school bus",
    "mermaid|graveyard|piñata|sneeze",
    "knight|theme park|toaster|shark",
    "scuba diver|spa|vacuum|pickle",
    "auctioneer|diner|umbrella|cloud",
    "toddler|train station|toothbrush|roller coaster",
    "grandpa|gas station|trampoline|hiccup",
    "bride|parking lot|refrigerator|sloth",
    "cheerleader|mall|alarm clock|donut",
    "janitor|arcade|rubber duck|thunderstorm",
    "weather reporter|stadium|lawn mower|helicopter",
    "butler|ice rink|ceiling fan|nightmare",
    "pilot|space station|bathtub|gorilla",
    "ghost|lighthouse|couch|wedding cake",
    "robot|castle|microwave|earthquake",
    "alien|igloo|blender|monster truck",
    "tooth fairy|haunted house|flashlight|tattoo",
    "sumo wrestler|tree house|backpack|skunk",
    "yoga instructor|swimming pool|sock|popcorn",
    "barista|bowling alley|mirror|comet",
    "beekeeper|car wash|candle|hot air balloon",
    "umpire|desert island|hammer|mustache",
    "caveman|cave|ladder|dinosaur",
    "opera singer|swamp|scissors|watermelon",
  ].map((c) => c.split('|'));


  /* What the bots know: for every secret word, three nouns, adjectives, verbs and adverbs that point at it.
     Bot writers pick the one of these that points at the fewest secret words, and the bot guesser scores
     every secret word by how many of the story's words it knows for it, counting a word that fits many
     secret words for less. A few words here are refused for their own secret word (rain for rainbow) and
     bots skip those. */
  const CLUES = {};
  for (const l of `
penguin|ice,tuxedo,fish|cold,waddly,formal|waddle,slide,swim|clumsily,coldly,proudly
giraffe|neck,savanna,leaves|tall,spotted,lanky|stretch,munch,tower|gracefully,awkwardly,loftily
octopus|ink,tentacle,ocean|slimy,squishy,clever|squirt,grab,hide|sneakily,slimily,cleverly
raccoon|trash,mask,garbage|sneaky,furry,nocturnal|scavenge,steal,rummage|sneakily,greedily,nightly
flamingo|lawn,lagoon,shrimp|pink,leggy,elegant|balance,wade,flock|gracefully,elegantly,flamboyantly
kangaroo|pouch,joey,outback|bouncy,springy,leggy|hop,box,bounce|bouncily,boldly,springily
hamster|wheel,cage,seed|tiny,fluffy,cute|run,nibble,stuff|frantically,tirelessly,cutely
shark|fin,teeth,ocean|toothy,hungry,scary|bite,chomp,circle|hungrily,menacingly,silently
pigeon|statue,breadcrumb,sidewalk|gray,pushy,dirty|coo,peck,poop|greedily,boldly,annoyingly
sloth|tree,branch,nap|slow,sleepy,lazy|hang,snooze,dangle|slowly,lazily,sleepily
llama|wool,mountain,poncho|fluffy,woolly,grumpy|spit,graze,trek|rudely,calmly,smugly
porcupine|quill,needle,forest|prickly,spiky,pointy|poke,stab,curl|sharply,defensively,cautiously
peacock|feather,tail,zoo|colorful,fancy,vain|strut,preen,display|proudly,vainly,showily
goldfish|bowl,aquarium,carnival|orange,tiny,forgetful|swim,blub,float|aimlessly,silently,forgetfully
gorilla|jungle,banana,silverback|hairy,strong,mighty|pound,roar,climb|mightily,loudly,fiercely
skunk|stink,stripe,odor|smelly,stinky,striped|spray,stink,reek|foully,pungently,defensively
camel|hump,desert,sand|thirsty,lumpy,dusty|trek,spit,carry|thirstily,patiently,slowly
owl|tree,moon,night|wise,nocturnal,feathered|hoot,swoop,blink|wisely,silently,nightly
lobster|claw,butter,trap|red,pinchy,boiled|pinch,snap,crawl|painfully,sharply,clumsily
squirrel|acorn,nut,tree|bushy,twitchy,nutty|scurry,hoard,climb|nervously,frantically,quickly
hippo|river,mud,yawn|huge,hungry,chubby|wallow,yawn,chomp|hungrily,heavily,lazily
chameleon|camouflage,tongue,branch|sneaky,colorful,scaly|blend,hide,change|invisibly,sneakily,slowly
rooster|farm,sunrise,barn|loud,cocky,feathered|crow,strut,wake|loudly,early,proudly
jellyfish|sting,ocean,tentacle|transparent,wobbly,glowing|sting,drift,float|aimlessly,painfully,gently
beaver|dam,log,river|busy,toothy,furry|chew,gnaw,build|busily,diligently,tirelessly
koala|eucalyptus,tree,branch|sleepy,cuddly,fuzzy|cling,snooze,hug|sleepily,lazily,tightly
mosquito|bite,itch,swamp|itchy,annoying,tiny|buzz,suck,bite|annoyingly,itchily,persistently
panda|bamboo,zoo,forest|cuddly,chubby,lazy|munch,roll,snooze|lazily,happily,clumsily
walrus|tusk,ice,mustache|blubbery,whiskered,enormous|bellow,lounge,flop|heavily,lazily,loudly
bulldog|leash,bone,collar|wrinkly,stubby,stubborn|drool,snore,growl|stubbornly,loudly,lazily
snail|shell,slime,garden|slimy,slow,spiral|crawl,ooze,creep|slowly,sluggishly,patiently
eagle|nest,cliff,feather|majestic,fierce,soaring|soar,swoop,screech|majestically,proudly,fiercely
zebra|stripe,savanna,herd|striped,stripy,wild|gallop,graze,bray|wildly,quickly,nervously
turtle|shell,pond,beach|slow,shelled,ancient|crawl,hide,snap|slowly,steadily,patiently
bat|cave,night,wing|nocturnal,spooky,leathery|fly,hang,screech|blindly,spookily,nightly
moose|antler,forest,swamp|huge,shaggy,clumsy|bellow,stomp,graze|clumsily,heavily,proudly
parrot|cracker,pirate,cage|colorful,chatty,loud|squawk,repeat,mimic|loudly,repeatedly,chattily
crab|claw,beach,shell|crabby,pinchy,grumpy|pinch,scuttle,snap|crabbily,grumpily,sharply
ostrich|egg,sand,feather|leggy,flightless,goofy|run,hide,kick|awkwardly,quickly,goofily
poodle|groomer,leash,bow|fluffy,fancy,curly|prance,yap,fetch|fancily,daintily,proudly
rattlesnake|desert,fang,venom|venomous,scaly,deadly|rattle,hiss,strike|menacingly,quietly,silently
dolphin|ocean,wave,fin|smart,playful,friendly|jump,splash,click|playfully,gracefully,happily
ladybug|leaf,garden,spot|spotted,red,tiny|crawl,fly,land|daintily,luckily,gently
bear|honey,cave,forest|furry,grizzly,hungry|hibernate,growl,maul|hungrily,fiercely,sleepily
toad|pond,lilypad,wart|warty,slimy,bumpy|croak,hop,leap|lazily,slimily,loudly
pelican|beak,pouch,pier|fishy,gawky,hungry|scoop,dive,gulp|greedily,awkwardly,hungrily
mule|farm,cart,saddle|stubborn,sturdy,cranky|kick,haul,bray|stubbornly,grumpily,slowly
unicorn|horn,rainbow,glitter|magical,sparkly,mythical|gallop,prance,sparkle|magically,gracefully,majestically
dragon|fire,castle,treasure|fiery,scaly,winged|breathe,roar,soar|fiercely,furiously,menacingly
dinosaur|fossil,museum,meteor|extinct,prehistoric,huge|stomp,roar,chomp|loudly,heavily,ferociously
goalie|net,glove,penalty|defensive,quick,padded|block,save,dive|bravely,quickly,acrobatically
lifeguard|pool,whistle,beach|tanned,alert,heroic|rescue,swim,watch|heroically,alertly,bravely
dentist|tooth,drill,floss|painful,clean,minty|drill,pull,floss|painfully,gently,carefully
pirate|ship,treasure,parrot|salty,greedy,swashbuckling|plunder,sail,pillage|greedily,boldly,loudly
astronaut|rocket,space,moon|weightless,brave,floating|launch,float,orbit|weightlessly,bravely,carefully
mime|wall,makeup,box|silent,invisible,quiet|pretend,gesture,act|silently,dramatically,quietly
magician|wand,rabbit,hat|mysterious,magical,tricky|vanish,levitate,shuffle|mysteriously,magically,suddenly
firefighter|hose,flame,ladder|brave,heroic,sooty|rescue,spray,extinguish|bravely,heroically,quickly
plumber|pipe,wrench,toilet|leaky,handy,greasy|unclog,fix,plunge|handily,messily,quickly
librarian|book,library,bookmark|quiet,strict,bookish|shush,read,stamp|quietly,strictly,sternly
cowboy|horse,lasso,ranch|rugged,dusty,wild|ride,rope,herd|boldly,wildly,slowly
ninja|sword,shadow,mask|stealthy,sneaky,silent|sneak,vanish,kick|stealthily,silently,swiftly
babysitter|baby,diaper,stroller|responsible,patient,tired|watch,feed,rock|patiently,gently,tiredly
mail carrier|letter,package,mailbox|punctual,busy,reliable|deliver,sort,drop|promptly,reliably,quickly
referee|whistle,penalty,foul|strict,fair,striped|whistle,blow,penalize|fairly,strictly,loudly
chef|kitchen,knife,recipe|delicious,tasty,spicy|cook,chop,simmer|deliciously,expertly,quickly
lumberjack|axe,flannel,log|burly,bearded,rugged|chop,saw,fell|mightily,loudly,roughly
ballerina|tutu,stage,slipper|graceful,elegant,dainty|twirl,pirouette,leap|gracefully,elegantly,daintily
vampire|fang,coffin,blood|pale,spooky,bloodthirsty|bite,suck,lurk|spookily,thirstily,nightly
zombie|brain,grave,apocalypse|undead,rotten,slow|shamble,groan,moan|slowly,hungrily,mindlessly
wizard|wand,spell,robe|magical,wise,bearded|cast,enchant,conjure|magically,wisely,mysteriously
clown|nose,circus,balloon|funny,silly,creepy|juggle,honk,joke|hilariously,goofily,creepily
surgeon|scalpel,hospital,stitch|precise,skilled,sterile|operate,cut,stitch|carefully,precisely,skillfully
substitute teacher|classroom,chalkboard,attendance|nervous,confused,temporary|teach,grade,yell|nervously,temporarily,sternly
DJ|turntable,record,party|loud,groovy,funky|spin,scratch,mix|loudly,rhythmically,funkily
bodybuilder|muscle,dumbbell,gym|buff,muscular,strong|flex,lift,pump|mightily,strongly,proudly
detective|clue,magnifier,case|suspicious,clever,observant|investigate,snoop,solve|suspiciously,cleverly,carefully
mermaid|ocean,tail,shell|scaly,magical,beautiful|swim,sing,splash|gracefully,beautifully,magically
knight|armor,sword,horse|brave,noble,shiny|joust,charge,slay|bravely,nobly,valiantly
scuba diver|tank,flipper,reef|underwater,wet,adventurous|dive,snorkel,swim|deeply,calmly,bravely
auctioneer|gavel,bid,auction|fast,loud,talkative|sell,bid,ramble|quickly,rapidly,loudly
toddler|diaper,tantrum,crayon|tiny,cranky,wobbly|toddle,whine,drool|clumsily,loudly,messily
grandpa|recliner,cane,pipe|old,wrinkly,wise|snore,nap,grumble|slowly,wisely,grumpily
bride|veil,dress,bouquet|beautiful,nervous,married|marry,walk,cry|nervously,happily,beautifully
cheerleader|pompom,megaphone,team|peppy,bubbly,spirited|cheer,chant,flip|enthusiastically,loudly,cheerfully
janitor|mop,broom,bucket|tidy,clean,tired|mop,sweep,scrub|thoroughly,quietly,tirelessly
weather reporter|forecast,rain,map|sunny,stormy,cheerful|forecast,predict,report|dramatically,cheerfully,wrongly
butler|tray,mansion,tuxedo|formal,polite,proper|serve,bow,announce|politely,formally,properly
pilot|airplane,cockpit,runway|airborne,steady,uniformed|fly,land,soar|smoothly,steadily,calmly
ghost|sheet,attic,graveyard|spooky,transparent,haunted|haunt,boo,float|spookily,eerily,invisibly
robot|metal,battery,circuit|metallic,mechanical,clunky|compute,beep,malfunction|mechanically,precisely,awkwardly
alien|spaceship,ufo,planet|green,slimy,strange|abduct,probe,invade|strangely,mysteriously,weirdly
tooth fairy|pillow,coin,wing|magical,sparkly,generous|fly,sneak,collect|secretly,magically,quietly
sumo wrestler|ring,belly,match|heavy,huge,mighty|push,shove,stomp|heavily,powerfully,mightily
yoga instructor|mat,pose,studio|flexible,calm,bendy|stretch,breathe,bend|calmly,peacefully,flexibly
barista|coffee,espresso,latte|caffeinated,hipster,frothy|brew,froth,pour|perkily,quickly,carefully
beekeeper|hive,honey,bee|buzzing,sticky,veiled|harvest,smoke,tend|carefully,calmly,gently
umpire|plate,strike,baseball|strict,blind,masked|call,yell,signal|loudly,firmly,unfairly
caveman|club,cave,fire|primitive,hairy,prehistoric|grunt,hunt,club|loudly,primitively,clumsily
opera singer|aria,stage,note|dramatic,loud,shrill|sing,belt,trill|dramatically,loudly,beautifully
wedding cake|frosting,tier,bride|tiered,white,sweet|slice,frost,stack|sweetly,elegantly,beautifully
pizza|cheese,pepperoni,slice|cheesy,greasy,hot|deliver,slice,bake|cheesily,greedily,hotly
taco|shell,salsa,tortilla|crunchy,spicy,messy|crunch,stuff,munch|crunchily,messily,spicily
pancake|syrup,griddle,butter|fluffy,flat,golden|flip,stack,drizzle|happily,flatly,sweetly
popcorn|butter,movie,kernel|buttery,salty,crunchy|pop,munch,crunch|loudly,crunchily,greedily
watermelon|seed,rind,picnic|juicy,green,huge|slice,spit,smash|juicily,messily,happily
burrito|tortilla,beans,salsa|wrapped,stuffed,spicy|wrap,stuff,roll|messily,spicily,greedily
spaghetti|meatball,sauce,noodle|saucy,long,slurpy|slurp,twirl,boil|messily,noisily,loudly
pickle|jar,brine,cucumber|sour,salty,crunchy|crunch,brine,soak|sourly,crunchily,saltily
donut|sprinkle,hole,glaze|sweet,glazed,round|dunk,glaze,frost|sweetly,greedily,happily
hot dog|bun,mustard,ballpark|meaty,salty,grilled|grill,squirt,eat|messily,quickly,greedily
marshmallow|campfire,stick,cocoa|squishy,fluffy,gooey|roast,toast,melt|softly,gently,sweetly
banana|peel,monkey,bunch|yellow,ripe,mushy|peel,slip,mash|clumsily,happily,smoothly
lasagna|cheese,layer,oven|cheesy,layered,saucy|bake,layer,stack|cheesily,heavily,deliciously
pretzel|salt,knot,mall|salty,twisted,doughy|twist,knot,dip|crookedly,tightly,deliciously
cupcake|frosting,sprinkle,wrapper|sweet,frosted,tiny|frost,bake,decorate|sweetly,cutely,deliciously
sushi|rice,seaweed,chopstick|raw,fishy,fancy|roll,dip,slice|carefully,neatly,delicately
waffle|syrup,iron,butter|crispy,golden,square|toast,drizzle,stack|crisply,happily,warmly
meatball|spaghetti,sauce,fork|meaty,round,saucy|roll,simmer,bounce|heavily,saucily,deliciously
burger|bun,patty,ketchup|juicy,meaty,greasy|grill,flip,chomp|juicily,greasily,hungrily
corn dog|stick,fair,mustard|crispy,fried,golden|dip,fry,dunk|crispily,greasily,happily
ice cream cone|scoop,sprinkle,summer|cold,sweet,drippy|lick,drip,melt|sweetly,coldly,messily
onion|tear,layer,ring|smelly,stinky,layered|chop,peel,sizzle|tearfully,pungently,sadly
coconut|palm,island,shell|hairy,hard,tropical|crack,drink,split|tropically,heavily,loudly
lemon|juice,peel,tree|sour,yellow,zesty|squeeze,pucker,zest|sourly,tartly,zestily
cheese|mouse,cracker,pizza|smelly,gooey,yellow|melt,grate,slice|smoothly,richly,stinkily
broccoli|tree,veggie,floret|green,healthy,leafy|steam,chop,refuse|healthily,reluctantly,grudgingly
bagel|cream,toaster,deli|chewy,round,toasted|toast,schmear,spread|chewily,warmly,happily
garlic|vampire,clove,breath|smelly,stinky,pungent|mince,crush,roast|pungently,stinkily,strongly
chili pepper|salsa,heat,taco|spicy,hot,fiery|burn,sizzle,sting|spicily,painfully,hotly
popsicle|stick,summer,freezer|cold,icy,drippy|lick,melt,drip|coldly,quickly,messily
fortune cookie|paper,restaurant,message|crispy,lucky,mysterious|crack,predict,crunch|mysteriously,luckily,crisply
cotton candy|carnival,fair,stick|fluffy,pink,sugary|spin,melt,swirl|sweetly,fluffily,softly
jelly bean|jar,flavor,candy|chewy,colorful,sugary|chew,sort,toss|sweetly,colorfully,happily
egg|chicken,yolk,nest|cracked,fragile,scrambled|crack,hatch,scramble|carefully,gently,delicately
avocado|toast,guacamole,pit|green,creamy,ripe|mash,slice,spread|smoothly,richly,gently
potato|fries,peel,farm|starchy,lumpy,mashed|mash,bake,fry|lazily,heavily,warmly
gingerbread house|candy,frosting,holiday|sweet,festive,crumbly|decorate,build,crumble|sweetly,festively,carefully
turkey|feast,stuffing,gravy|stuffed,roasted,juicy|gobble,roast,carve|hungrily,festively,greedily
soup|bowl,spoon,broth|hot,brothy,warm|slurp,stir,simmer|warmly,hotly,loudly
sandwich|bread,lunch,deli|stacked,toasted,tasty|stack,bite,pack|neatly,hungrily,quickly
cereal|milk,bowl,spoon|crunchy,sugary,soggy|pour,crunch,slurp|crunchily,sleepily,noisily
bacon|strip,breakfast,grease|crispy,greasy,salty|sizzle,fry,crisp|crisply,greasily,loudly
peanut butter|jelly,jar,sandwich|sticky,creamy,nutty|spread,stick,smear|stickily,smoothly,thickly
smoothie|blender,straw,fruit|fruity,frothy,cold|blend,sip,slurp|healthily,quickly,coldly
bubble gum|wrapper,sidewalk,shoe|chewy,sticky,pink|chew,blow,pop|stickily,loudly,noisily
nachos|cheese,chip,salsa|cheesy,crunchy,loaded|dip,crunch,pile|cheesily,crunchily,messily
pie|crust,oven,slice|flaky,warm,sweet|bake,slice,cool|warmly,sweetly,deliciously
mushroom|forest,fungus,pizza|spongy,earthy,slimy|sprout,grow,sizzle|quietly,slowly,mysteriously
carrot|rabbit,garden,snowman|orange,crunchy,healthy|crunch,peel,grow|crunchily,healthily,loudly
toaster|bread,toast,kitchen|hot,crispy,electric|toast,pop,burn|crisply,suddenly,warmly
vacuum|carpet,dust,dirt|loud,noisy,powerful|suck,clean,roar|loudly,noisily,powerfully
umbrella|rain,storm,handle|wet,folding,dripping|open,shield,flip|dryly,protectively,suddenly
toothbrush|toothpaste,bathroom,bristle|minty,bristly,clean|brush,scrub,floss|thoroughly,gently,briskly
trampoline|backyard,spring,bounce|bouncy,springy,fun|bounce,flip,jump|wildly,happily,recklessly
refrigerator|fridge,milk,magnet|cold,frosty,chilly|chill,hum,freeze|coldly,quietly,constantly
alarm clock|morning,snooze,nightstand|loud,annoying,early|ring,buzz,wake|loudly,annoyingly,early
rubber duck|bathtub,bath,squeak|yellow,squeaky,floaty|squeak,float,bob|happily,squeakily,cheerfully
lawn mower|grass,yard,gasoline|loud,noisy,grassy|mow,cut,roar|loudly,noisily,neatly
ceiling fan|breeze,blade,bedroom|breezy,dizzy,wobbly|spin,whir,wobble|dizzily,breezily,constantly
bathtub|bubble,soap,water|wet,bubbly,warm|soak,splash,scrub|lazily,warmly,happily
couch|cushion,remote,pillow|comfy,lumpy,soft|lounge,sink,nap|lazily,comfortably,softly
microwave|popcorn,leftovers,kitchen|hot,humming,electric|heat,beep,zap|quickly,hotly,impatiently
blender|smoothie,fruit,ice|loud,whirring,sharp|blend,whir,puree|loudly,smoothly,violently
flashlight|battery,darkness,beam|bright,handheld,dim|shine,flicker,beam|brightly,dimly,shakily
backpack|school,zipper,strap|heavy,stuffed,bulky|carry,zip,pack|heavily,neatly,tightly
sock|foot,drawer,laundry|smelly,mismatched,fuzzy|lose,stretch,stink|warmly,cozily,softly
mirror|reflection,bathroom,wall|shiny,reflective,cracked|reflect,shatter,stare|vainly,clearly,brightly
candle|wax,wick,flame|glowing,waxy,scented|burn,flicker,glow|dimly,softly,warmly
hammer|nail,toolbox,carpenter|heavy,metal,loud|pound,smash,bang|loudly,forcefully,heavily
ladder|rung,roof,step|tall,wobbly,steep|climb,lean,wobble|carefully,shakily,nervously
scissors|paper,blade,craft|sharp,pointy,snippy|cut,snip,trim|sharply,neatly,carefully
stapler|paper,office,desk|red,clunky,sharp|attach,clamp,punch|loudly,firmly,neatly
piano|key,music,concert|musical,grand,classical|play,tinkle,practice|beautifully,musically,loudly
bicycle|wheel,pedal,helmet|speedy,rusty,squeaky|ride,pedal,wobble|quickly,shakily,swiftly
skateboard|ramp,wheel,park|gnarly,rad,wobbly|grind,roll,slide|smoothly,recklessly,coolly
balloon|helium,party,string|floaty,round,colorful|pop,float,inflate|loudly,suddenly,gently
kite|wind,string,park|windy,soaring,colorful|fly,soar,flutter|breezily,gracefully,wildly
telescope|star,moon,observatory|astronomical,distant,powerful|observe,zoom,gaze|closely,curiously,clearly
typewriter|letter,ribbon,writer|clacky,old,noisy|type,clack,ding|loudly,clumsily,noisily
guitar|string,pick,amp|acoustic,electric,loud|strum,shred,tune|loudly,rhythmically,softly
drum|stick,beat,band|loud,booming,rhythmic|bang,pound,beat|loudly,rhythmically,steadily
crown|king,queen,jewel|royal,golden,shiny|rule,reign,sparkle|royally,regally,proudly
wig|hair,head,disguise|fake,curly,itchy|disguise,flop,slip|crookedly,secretly,falsely
sunglasses|beach,shade,summer|cool,shady,dark|shade,squint,glare|coolly,darkly,mysteriously
high heel|shoe,closet,toe|tall,pointy,painful|wobble,click,strut|painfully,fashionably,loudly
bowling ball|pin,alley,strike|heavy,round,shiny|roll,strike,knock|heavily,loudly,smoothly
garden hose|water,lawn,sprinkler|wet,green,leaky|spray,water,squirt|wildly,gently,sloppily
snow globe|glass,glitter,shelf|snowy,tiny,magical|shake,swirl,sparkle|magically,gently,softly
pillow|bed,feather,nap|soft,fluffy,cozy|fluff,sleep,smother|softly,sleepily,cozily
toilet|bathroom,plunger,flush|stinky,porcelain,clogged|flush,clog,splash|loudly,quickly,noisily
shopping cart|grocery,store,aisle|wobbly,squeaky,overloaded|push,roll,rattle|noisily,clumsily,crookedly
wheelbarrow|dirt,garden,shovel|muddy,rusty,heavy|haul,dump,push|heavily,messily,slowly
hot tub|bubble,jet,steam|bubbly,steamy,warm|soak,relax,bubble|lazily,warmly,happily
treadmill|gym,exercise,sweat|sweaty,tiring,boring|run,jog,sweat|tiredly,endlessly,quickly
lava lamp|goo,blob,dorm|groovy,glowing,retro|glow,ooze,bubble|slowly,groovily,dreamily
fire extinguisher|foam,emergency,flame|red,heavy,foamy|spray,extinguish,douse|quickly,urgently,heroically
smoke detector|battery,ceiling,alarm|loud,annoying,shrill|beep,chirp,shriek|loudly,annoyingly,constantly
remote control|button,television,couch|lost,clicky,wireless|click,switch,flip|lazily,constantly,quickly
piñata|candy,party,stick|colorful,hollow,festive|smash,swing,burst|wildly,blindly,happily
volcano|lava,crater,magma|hot,fiery,explosive|erupt,explode,smoke|explosively,violently,suddenly
tornado|wind,storm,funnel|windy,twisty,destructive|spin,whirl,destroy|violently,wildly,dizzily
iceberg|ocean,ship,glacier|icy,frozen,cold|float,sink,melt|coldly,silently,slowly
rainbow|rain,color,sky|colorful,bright,magical|shine,arc,glow|brightly,colorfully,magically
cactus|desert,needle,spine|prickly,spiky,thorny|poke,prick,grow|sharply,pointedly,slowly
snowman|carrot,scarf,winter|frosty,cold,round|melt,freeze,stand|coldly,happily,slowly
waterfall|cliff,river,mist|wet,misty,roaring|cascade,crash,splash|loudly,constantly,powerfully
moon|night,crater,astronaut|lunar,round,glowing|glow,orbit,shine|brightly,softly,dimly
sun|sky,summer,light|bright,hot,golden|shine,burn,rise|brightly,warmly,hotly
cloud|sky,rain,storm|fluffy,white,puffy|float,drift,rain|slowly,softly,gently
lighthouse|beacon,coast,ship|bright,tall,coastal|shine,beam,guide|brightly,steadily,faithfully
castle|king,moat,tower|royal,stone,medieval|defend,rule,guard|royally,grandly,proudly
igloo|ice,snow,blizzard|icy,cold,round|freeze,build,shiver|coldly,cozily,snugly
haunted house|ghost,attic,cobweb|spooky,creepy,dark|creak,scare,moan|spookily,eerily,creepily
roller coaster|loop,track,ticket|fast,scary,thrilling|loop,scream,plunge|wildly,quickly,loudly
submarine|ocean,periscope,torpedo|underwater,deep,yellow|dive,sink,submerge|deeply,silently,stealthily
hot air balloon|basket,sky,flame|floating,colorful,high|float,drift,rise|slowly,gently,peacefully
rocket|space,launch,fuel|fast,fiery,explosive|launch,blast,zoom|quickly,loudly,powerfully
school bus|student,driver,stop|yellow,crowded,noisy|drive,honk,stop|slowly,loudly,noisily
ice cream truck|jingle,popsicle,summer|musical,sweet,cold|jingle,drive,sell|musically,sweetly,slowly
helicopter|propeller,pilot,blade|loud,whirring,flying|hover,whir,fly|loudly,noisily,steadily
tractor|farm,field,farmer|green,muddy,slow|plow,haul,rumble|slowly,steadily,loudly
sailboat|sail,wind,lake|breezy,windy,nautical|drift,tack,glide|smoothly,gently,breezily
monster truck|wheel,arena,crush|huge,loud,massive|crush,jump,smash|loudly,wildly,powerfully
garbage truck|trash,dumpster,alley|smelly,stinky,loud|haul,dump,crush|loudly,noisily,early
tree house|ladder,branch,backyard|wooden,high,secret|climb,hide,build|secretly,happily,proudly
swimming pool|water,chlorine,lifeguard|wet,cold,deep|splash,dive,float|happily,coldly,loudly
bowling alley|pin,lane,strike|noisy,smelly,loud|bowl,roll,strike|loudly,noisily,smoothly
car wash|soap,suds,brush|soapy,wet,sudsy|scrub,rinse,spray|thoroughly,noisily,quickly
elevator|button,floor,shaft|tiny,crowded,awkward|rise,ascend,ding|awkwardly,slowly,silently
escalator|step,mall,handrail|moving,steep,metal|ride,climb,ascend|slowly,steadily,lazily
Ferris wheel|carnival,seat,fair|tall,circular,dizzy|spin,rotate,turn|slowly,dizzily,gently
carousel|horse,carnival,music|spinning,colorful,musical|spin,rotate,ride|dizzily,happily,slowly
sandcastle|beach,bucket,shovel|sandy,crumbly,tiny|build,crumble,collapse|carefully,proudly,messily
scarecrow|crow,field,farm|creepy,floppy,raggedy|stand,frighten,flop|creepily,silently,stiffly
pumpkin|patch,pie,vine|orange,round,spooky|carve,grow,glow|spookily,proudly,heavily
sunflower|seed,field,petal|yellow,tall,sunny|grow,bloom,droop|brightly,cheerfully,happily
tumbleweed|desert,wind,cowboy|dry,dusty,lonely|roll,blow,drift|aimlessly,slowly,quietly
glacier|ice,mountain,arctic|icy,frozen,massive|melt,creep,crack|slowly,coldly,steadily
geyser|steam,park,spout|steamy,hot,bubbly|erupt,spout,spray|suddenly,violently,regularly
quicksand|swamp,jungle,mud|muddy,deadly,thick|sink,swallow,trap|slowly,deeply,helplessly
thunderstorm|rain,lightning,cloud|stormy,loud,wet|rumble,pour,flash|loudly,violently,suddenly
earthquake|fault,crack,tremor|shaky,rumbling,destructive|shake,rumble,crumble|violently,suddenly,shakily
comet|tail,space,meteor|fiery,icy,blazing|streak,zoom,orbit|swiftly,brightly,rarely
desert island|palm,coconut,shipwreck|tropical,sandy,lonely|strand,survive,swim|helplessly,peacefully,tropically
cave|bat,stalactite,darkness|dark,damp,echoey|echo,explore,drip|darkly,quietly,deeply
swamp|alligator,mud,frog|muddy,murky,smelly|squish,sink,bubble|murkily,slowly,mysteriously
mountain|peak,summit,climber|tall,rocky,snowy|climb,hike,tower|majestically,steeply,proudly
campfire|marshmallow,log,smoke|smoky,warm,toasty|crackle,burn,roast|warmly,brightly,cozily
lightning bolt|thunder,storm,flash|electric,bright,zappy|strike,zap,flash|suddenly,brightly,electrically
trophy|shelf,champion,award|shiny,golden,proud|win,shine,celebrate|proudly,victoriously,brightly
treasure chest|gold,pirate,map|golden,hidden,locked|bury,open,unlock|secretly,greedily,richly
time machine|future,past,dinosaur|futuristic,ancient,confusing|travel,warp,zap|suddenly,mysteriously,confusingly
birthday party|cake,balloon,present|festive,fun,loud|celebrate,sing,blow|happily,loudly,festively
wedding|bride,ring,cake|romantic,fancy,emotional|marry,dance,toast|romantically,happily,tearfully
sneeze|tissue,allergy,nose|ticklish,wet,loud|blow,spray,tickle|loudly,suddenly,wetly
hiccup|breath,water,surprise|annoying,jumpy,sudden|jolt,squeak,gulp|suddenly,repeatedly,annoyingly
tattoo|ink,needle,arm|permanent,inky,colorful|ink,draw,etch|permanently,painfully,boldly
mustache|lip,comb,barber|hairy,curly,bushy|twirl,curl,groom|proudly,fancily,dashingly
belly button|lint,stomach,navel|round,ticklish,fuzzy|poke,tickle,itch|curiously,gently,ticklishly
eyebrow|forehead,face,tweezers|bushy,arched,raised|raise,wiggle,furrow|skeptically,suspiciously,sternly
toenail|foot,clipper,sock|long,yellow,sharp|clip,grow,scratch|painfully,slowly,grossly
nightmare|bed,monster,dream|scary,dark,terrifying|scream,toss,haunt|terribly,fearfully,restlessly
magic carpet|genie,lamp,rug|flying,woven,soaring|fly,soar,zoom|swiftly,smoothly,mysteriously
crystal ball|fortune,future,psychic|mystical,glowing,cloudy|predict,glow,foresee|mysteriously,mystically,vaguely
disco ball|dance,mirror,party|sparkly,shiny,groovy|sparkle,spin,shimmer|groovily,brightly,dazzlingly
parade|float,band,confetti|festive,loud,colorful|march,wave,celebrate|loudly,proudly,festively
fireworks|sky,rocket,spark|loud,colorful,explosive|explode,boom,sparkle|loudly,brightly,explosively
piggy bank|coin,money,savings|ceramic,full,pink|save,shake,smash|thriftily,carefully,greedily
report card|grade,school,teacher|failing,excellent,honest|grade,fail,hide|nervously,proudly,anxiously
parking ticket|meter,windshield,fine|annoying,expensive,yellow|fine,tow,issue|unfairly,annoyingly,expensively
traffic cone|road,construction,street|orange,pointy,striped|block,warn,direct|brightly,cautiously,carefully
stop sign|intersection,corner,car|red,octagonal,bossy|halt,brake,obey|abruptly,firmly,suddenly
mailbox|letter,stamp,envelope|full,metal,rusty|deliver,send,open|eagerly,promptly,daily
vending machine|snack,soda,coin|stuck,hungry,electric|dispense,swallow,jam|annoyingly,slowly,hungrily
karaoke machine|microphone,song,party|loud,tuneless,cheesy|sing,belt,croon|badly,loudly,proudly
metal detector|beach,sand,treasure|buried,electronic,lucky|beep,scan,search|carefully,slowly,patiently
jigsaw puzzle|piece,table,picture|tricky,frustrating,complicated|solve,assemble,fit|patiently,slowly,frustratingly
rubber band|ponytail,wrist,slingshot|stretchy,elastic,snappy|stretch,snap,flick|tightly,painfully,suddenly
paper airplane|classroom,teacher,wing|folded,flying,pointy|fold,fly,glide|gracefully,sneakily,smoothly
sock puppet|button,hand,show|silly,floppy,talkative|talk,wiggle,perform|goofily,dramatically,sillily
teddy bear|hug,bed,stuffing|cuddly,fluffy,soft|cuddle,hug,snuggle|softly,lovingly,tightly
yo-yo|string,trick,toy|bouncy,round,retro|spin,dangle,bounce|repeatedly,smoothly,endlessly
whoopee cushion|prank,chair,joke|rude,noisy,funny|squeak,deflate,prank|loudly,rudely,hilariously
boomerang|stick,outback,throw|curved,wooden,returning|return,spin,throw|repeatedly,swiftly,eventually
pogo stick|spring,bounce,sidewalk|bouncy,springy,wobbly|bounce,hop,boing|bouncily,wildly,repeatedly
water balloon|summer,splash,backyard|wet,squishy,soggy|splash,throw,burst|sneakily,wildly,suddenly
snowball|winter,mitten,fight|cold,icy,round|throw,pack,roll|coldly,sneakily,quickly
sandbox|shovel,bucket,playground|sandy,gritty,messy|dig,build,bury|messily,happily,busily
swing set|playground,chain,backyard|squeaky,rusty,high|soar,sway,glide|happily,gently,wildly
hula hoop|hip,circle,beach|round,dizzy,plastic|spin,twirl,wiggle|dizzily,rhythmically,wildly
jack-in-the-box|crank,clown,surprise|creepy,startling,springy|pop,spring,startle|suddenly,creepily,surprisingly
pinball machine|flipper,arcade,score|flashy,noisy,bright|flip,tilt,ding|loudly,frantically,quickly
gumball machine|quarter,candy,coin|colorful,round,sweet|dispense,crank,roll|sweetly,slowly,randomly
bubble bath|soap,tub,foam|bubbly,relaxing,warm|soak,relax,splash|lazily,warmly,happily
wrecking ball|demolition,crane,building|heavy,destructive,swinging|smash,swing,crash|violently,heavily,destructively
birdhouse|tree,nest,feeder|wooden,tiny,cozy|nest,hang,chirp|cozily,quietly,happily
slot machine|casino,jackpot,coin|lucky,flashy,addictive|spin,win,gamble|luckily,loudly,greedily
crossword puzzle|newspaper,pencil,clue|tricky,wordy,difficult|solve,fill,erase|cleverly,patiently,slowly
baby tooth|pillow,gap,coin|wiggly,loose,tiny|wiggle,fall,pull|gently,painfully,loosely
library|book,librarian,shelf|quiet,dusty,silent|read,borrow,shush|quietly,silently,studiously
hospital|doctor,nurse,ambulance|sterile,busy,clean|heal,operate,recover|carefully,urgently,quickly
airport|plane,suitcase,runway|crowded,busy,delayed|fly,board,land|hurriedly,anxiously,quickly
zoo|lion,cage,zookeeper|wild,noisy,smelly|roar,feed,visit|wildly,loudly,happily
beach|sand,wave,towel|sandy,sunny,salty|swim,tan,surf|lazily,happily,warmly
farm|cow,barn,tractor|muddy,rural,smelly|plow,milk,harvest|early,busily,slowly
jungle|vine,monkey,parrot|humid,wild,leafy|swing,explore,climb|wildly,bravely,carefully
desert|sand,cactus,camel|dry,hot,dusty|wander,sweat,bake|thirstily,slowly,hotly
museum|painting,fossil,statue|ancient,quiet,fancy|display,exhibit,stare|quietly,curiously,slowly
school|teacher,homework,desk|educational,boring,crowded|learn,study,teach|studiously,quietly,nervously
gym|weight,treadmill,locker|sweaty,muscular,smelly|lift,sweat,stretch|strongly,tiredly,heavily
bakery|bread,croissant,oven|warm,doughy,sweet|bake,knead,frost|warmly,sweetly,early
laundromat|washer,dryer,sock|soapy,clean,warm|wash,fold,spin|endlessly,dizzily,slowly
supermarket|cart,aisle,grocery|crowded,fluorescent,busy|shop,buy,stock|hungrily,quickly,impatiently
movie theater|popcorn,screen,ticket|dark,loud,sticky|watch,snack,shush|quietly,loudly,silently
playground|slide,swing,sandbox|noisy,fun,muddy|play,climb,swing|happily,wildly,loudly
circus|clown,tent,acrobat|colorful,loud,wild|juggle,perform,tumble|wildly,acrobatically,hilariously
casino|chip,dice,jackpot|flashy,lucky,noisy|gamble,bet,win|luckily,greedily,loudly
ski resort|snow,slope,lodge|snowy,icy,cold|ski,slide,freeze|coldly,swiftly,quickly
water park|slide,splash,pool|wet,slippery,crowded|splash,slide,swim|happily,wildly,loudly
aquarium|fish,tank,shark|wet,blue,fishy|swim,float,gaze|silently,calmly,curiously
barbershop|razor,haircut,chair|buzzed,tidy,fresh|shave,trim,cut|neatly,carefully,smoothly
fire station|firetruck,pole,hose|red,heroic,brave|rescue,slide,spray|bravely,quickly,heroically
post office|stamp,letter,package|slow,crowded,papery|mail,send,stamp|slowly,promptly,patiently
graveyard|tombstone,ghost,zombie|spooky,creepy,dark|haunt,moan,bury|eerily,spookily,quietly
theme park|ride,coaster,mascot|thrilling,crowded,fun|ride,scream,spin|wildly,happily,loudly
spa|massage,robe,cucumber|relaxing,calm,steamy|relax,soak,pamper|calmly,peacefully,lazily
diner|pancake,milkshake,booth|greasy,cozy,retro|eat,serve,flip|hungrily,greasily,cheerfully
train station|train,ticket,platform|busy,noisy,crowded|wait,depart,arrive|impatiently,hurriedly,loudly
gas station|pump,fuel,snack|greasy,smelly,roadside|fill,pump,refuel|quickly,greasily,hurriedly
parking lot|car,space,meter|crowded,paved,empty|park,reverse,circle|endlessly,slowly,carefully
mall|store,escalator,shopper|crowded,busy,fancy|shop,browse,spend|happily,endlessly,greedily
arcade|token,joystick,prize|noisy,flashy,retro|play,score,win|loudly,frantically,happily
stadium|crowd,team,scoreboard|loud,huge,packed|cheer,chant,score|loudly,proudly,wildly
ice rink|skate,ice,zamboni|icy,slippery,cold|skate,slide,twirl|gracefully,clumsily,coldly
space station|astronaut,orbit,rocket|weightless,floating,futuristic|float,orbit,dock|weightlessly,slowly,silently
`.trim().split('\n')) {
    const [secret, n, a, v, d] = l.split('|');
    CLUES[secret] = { noun: n.split(','), adjective: a.split(','), verb: v.split(','), adverb: d.split(',') };
  }
  const VAGUE = {
    noun: ['thing', 'stuff', 'friend', 'box', 'party', 'weekend'],
    adjective: ['weird', 'big', 'strange', 'funny', 'small', 'old', 'nice'],
    verb: ['move', 'sit', 'wait', 'dance', 'wiggle', 'sleep'],
    adverb: ['quickly', 'slowly', 'weirdly', 'happily', 'loudly', 'suddenly'],
  };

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
  // the bots' sense of two words being related: the same word, the same root (hotly ~ hot), or the same first five letters (sparkle ~ sparkly)
  function wordRoot(w) { let x = norm(w); if (x.length > 5 && x.endsWith('ily')) x = x.slice(0, -3) + 'y'; else if (x.length > 4 && x.endsWith('ly')) x = x.slice(0, -2); return x; }
  function related(a, b) { const x = wordRoot(a), y = wordRoot(b); return x === y || (x.length >= 5 && y.length >= 5 && x.slice(0, 5) === y.slice(0, 5)) || sameWord(x, y); }
  // every secret word, scored against the words of the story so far; a word that fits k secret words gives each 1/k
  let INDEX = null;   // root of every word the bots know → the secret words it points at
  function index() {
    if (INDEX) return INDEX;
    INDEX = new Map();
    const add = (word, secret) => { const r = wordRoot(word); if (!INDEX.has(r)) INDEX.set(r, new Set()); INDEX.get(r).add(secret); };
    for (const w of Object.keys(CLUES)) {
      if (!WORD_CARDS.some((c) => c.includes(w))) continue;   // the bots know words no card uses any more; skip them
      for (const list of Object.values(CLUES[w])) for (const b of list) add(b, w);
      for (const p of w.split(/[\s-]+/)) if (p.length >= 3) add(p, w);
    }
    return INDEX;
  }
  const POINTS = new Map();
  function pointsAt(word) {
    const x = wordRoot(word);
    if (POINTS.has(x)) return POINTS.get(x);
    const hits = new Set();
    for (const [r, secrets] of index()) if (r === x || (x.length >= 5 && r.length >= 5 && r.slice(0, 5) === x.slice(0, 5)) || (Math.abs(r.length - x.length) <= 2 && sameWord(r, x))) for (const w of secrets) hits.add(w);
    if (POINTS.size > 5000) POINTS.clear();
    POINTS.set(x, hits);
    return hits;
  }
  function scoreSecrets(words) {
    const all = WORD_CARDS.flat(), score = new Map(all.map((w) => [w, 0]));
    for (const c of words) { const hits = pointsAt(c); for (const w of hits) score.set(w, score.get(w) + 1 / hits.size); }
    return all.map((w) => ({ w, s: score.get(w) })).sort((a, b) => b.s - a.s);
  }
  // whether a story's words give the secret word away: the whole word or phrase, or the first word of a phrase
  // when that word says a lot on its own (“movie” for movie theater, but not “water” for water park)
  const PLAIN = new Set(['water', 'fire', 'post', 'theme', 'swimming', 'bowling', 'shopping', 'garden', 'remote', 'smoke', 'alarm', 'ceiling', 'rubber', 'paper', 'report', 'tooth', 'haunted', 'desert', 'train', 'parking', 'monster', 'garbage', 'school', 'hot', 'ice', 'car', 'time', 'stop', 'high', 'lava', 'snow', 'tree', 'pinball', 'gumball', 'bubble']);
  function namesSecret(story, secret) {
    const text = (story.title + ' ' + story.lines.map((l) => l.text).join(' ')).toLowerCase();
    const has = (w) => new RegExp('\\b' + w.replace(/[^a-z ]/g, '') + '(s|es)?\\b').test(text);
    const parts = secret.toLowerCase().split(/[\s-]+/);
    return has(parts.join(' ')) || (parts.length > 1 && parts[0].length >= 3 && !PLAIN.has(parts[0]) && has(parts[0]));
  }
  const fillIn = (text, word, secretShown) => text.replace('★', secretShown || 'BLANK').replace('___', word);

  function rngOf(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------------------------------------------------------------- the game */
  class Game {
    // players: [{name}]; opts: {}; env: {seed} for tests
    constructor(players, opts, env) {
      env = env || {};
      this.players = players.map((p) => ({ name: p.name }));
      this.bots = players.map((p) => !!p.bot);
      this.N = this.players.length;
      this.rng = rngOf(env.seed || (Math.random() * 4294967296) >>> 0);
      this.gameNo = 0;
      this.newGame(env.guesser != null ? env.guesser : Math.floor(this.rng() * this.N));
    }
    newGame(first) {
      this.gameNo++;
      this.first = first;
      this.round = 0; this.stars = 0; this.history = [];
      if (!this.storyDeck) this.storyDeck = [];   // carries over between games, so five games in a row see every story once
      this.wordDeck = shuffle(WORD_CARDS.map((c, i) => i), this.rng);
      this.nextRound();
    }
    nextRound() {
      this.round++;
      this.guesser = (this.first + this.round - 1) % this.N;
      this.card = this.wordDeck.pop();
      if (this.card == null) { this.wordDeck = shuffle(WORD_CARDS.map((c, i) => i), this.rng); this.card = this.wordDeck.pop(); }
      this.pick = null; this.secret = null;
      this.slots = []; this.story = null; this.flipped = 0; this.guess = null; this.result = null;
      this.phase = 'pick';
    }
    writers() { const w = []; for (let k = 1; k < this.N; k++) w.push((this.guesser + k) % this.N); return w; }
    // the next story that doesn't name the secret word (no “The BLANK Goes to the Beach” when it's the beach)
    drawStory() {
      if (!this.storyDeck.length) this.storyDeck = shuffle(STORIES.map((s) => s.id), this.rng);
      for (let k = this.storyDeck.length - 1; k >= 0; k--) if (!namesSecret(STORIES[this.storyDeck[k]], this.secret)) return this.storyDeck.splice(k, 1)[0];
      const ok = STORIES.filter((st) => !namesSecret(st, this.secret));   // every story left names it: borrow one from the rest
      return ok[Math.floor(this.rng() * ok.length)].id;
    }
    // which lines of a story a round uses, for this many clues
    linesFor(K) { const drop = RULES.skippable.slice(0, Math.max(0, 5 - K)); return [0, 1, 2, 3, 4].filter((i) => !drop.includes(i)); }
    deal() {
      // one line per clue, dealt clockwise from the guesser: with three players the writers go round twice
      const w = this.writers(), K = w.length * RULES.cluesPerWriter(this.N);
      this.story = this.drawStory();
      this.linesFor(K).forEach((line, k) => this.slots.push({ line, writer: w[k % w.length], word: null }));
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
        if (t !== 'pick') return no(isG ? 'Pick a number from 1 to ' + CATEGORIES.length + '.' : 'The guesser is picking a number.');
        if (!isG) return no('Only the guesser picks the number.');
        const i = a.i | 0; if (i < 0 || i >= CATEGORIES.length) return no('Pick a number from 1 to ' + CATEGORIES.length + '.');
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
          if (this.flipped >= this.slots.length) return no('That’s the whole story. Make your guess.');
          this.flipped++; return { ok: true };
        }
        if (t === 'guess') {
          if (this.flipped < this.slots.length) return no('Read the whole story before you guess.');
          const g = clean(a.word, RULES.maxGuess);
          if (!g) return no('Type your guess.');
          this.guess = { word: g };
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
      const got = win ? RULES.star : 0;
      this.stars += got;
      this.flipped = this.slots.length;               // the rest of the story is read out either way
      this.result = { win, how, stars: got };
      this.history.push({ round: this.round, guesser: this.guesser, secret: this.secret, category: CATEGORIES[this.pick], guess: this.guess.word, stars: got });
      this.phase = 'result';
    }
    maxStars() { return RULES.rounds * RULES.star; }
    rank() { return RANKS.find(([min]) => this.stars >= min)[1]; }

    /* ---------------------------------------------------------------- bots
       One move per step so people can follow: a bot guesser picks a number and reads one card at a time; bot
       writers write one word each. Bots judge a guess, and move on after a round, only when no person can. */
    humans() { return this.bots.some((b) => !b); }
    botStep() {
      const g = this.guesser, bot = (s) => this.bots[s];
      if (this.phase === 'pick') return bot(g) && this.act(g, { t: 'pick', i: Math.floor(this.rng() * CATEGORIES.length) }).ok;
      if (this.phase === 'write') {
        const k = this.slots.findIndex((s) => !s.word && bot(s.writer));
        return k >= 0 && this.act(this.slots[k].writer, { t: 'write', slot: k, word: this.botWord(k) }).ok;
      }
      if (this.phase === 'story') {
        if (!bot(g)) return false;
        if (this.flipped < this.slots.length) return this.act(g, { t: 'flip' }).ok;
        // like a person, the bot doesn't make every link: it misses some of the story's words, and it guesses
        // only within the category its number gave it
        const heard = this.slots.map((s) => s.word).filter(() => this.rng() < RULES.recall);
        const ranked = scoreSecrets(heard).filter((r) => WORD_CARDS.some((c) => c[this.pick] === r.w));
        const best = ranked.filter((r) => r.s === ranked[0].s && r.s > 0);
        const pool = best.length ? best : ranked;
        return this.act(g, { t: 'guess', word: pool[Math.floor(this.rng() * pool.length)].w }).ok;
      }
      if (this.phase === 'judge') {
        const judges = this.writers();
        if (judges.some((s) => !bot(s))) return false;
        const ok = related(this.guess.word, this.secret) || this.secret.split(/[\s-]+/).some((p) => p.length >= 4 && related(this.guess.word, p));
        return this.act(judges[0], { t: 'judge', ok }).ok;
      }
      if (this.humans()) return false;
      if (this.phase === 'result') return this.act(g, { t: 'next' }).ok;
      return false;
    }
    // a bot writer's word for card k: of its clue words for the secret word, the one that points at the fewest secret words
    botWord(k) {
      const pos = STORIES[this.story].lines[this.slots[k].line].pos, used = this.slots.map((s) => s.word).filter(Boolean);
      const fine = (w) => !wordWhy(w, this.secret) && !used.some((u) => related(u, w));
      const mine = ((CLUES[this.secret] || {})[pos] || []).filter(fine).map((w) => ({ w, n: pointsAt(w).size + this.rng() * 0.5 }));
      if (mine.length) return mine.sort((a, b) => a.n - b.n)[0].w;
      const other = Object.values(CLUES[this.secret] || {}).flat().filter(fine);    // nothing left in its part of speech
      const pool = VAGUE[pos].filter(fine);
      return pool.length ? pool[Math.floor(this.rng() * pool.length)] : other[0] || 'thing';
    }
    botDelay() {
      const p = this.phase;
      if (p === 'story') return 2600;      // time to read the line that was just turned over
      if (p === 'write') return 700;
      if (p === 'result') return 3000;
      return 1300;
    }
    over() { return false; }

    view(seat) {
      const isG = seat === this.guesser, open = this.phase === 'result' || this.phase === 'over' || this.phase === 'judge';
      const v = {
        seat, phase: this.phase, players: this.players, guesser: this.guesser, isGuesser: isG, writers: this.writers(),
        round: this.round, rounds: RULES.rounds, stars: this.stars, maxStars: this.maxStars(), gameNo: this.gameNo,
        flipped: this.flipped, guess: this.guess, result: this.result, history: this.history.slice(),
        rank: this.phase === 'over' ? this.rank() : null, ranks: RANKS, categories: CATEGORIES, category: this.pick == null ? null : CATEGORIES[this.pick],
        maxWord: RULES.maxWord, maxGuess: RULES.maxGuess, cardNo: this.card + 1, pick: this.pick,
      };
      if (!isG || open) { v.secret = this.secret; v.card = WORD_CARDS[this.card].slice(); }
      // writers see the title while they write; the guesser sees it once the story is read out
      if (this.story != null && (this.phase !== 'write' || !isG)) v.title = STORIES[this.story].title;
      v.slots = this.slots.map((s, k) => {
        const c = STORIES[this.story].lines[s.line], up = k < this.flipped || this.phase === 'over' || this.phase === 'result';
        const o = { line: s.line + 1, pos: c.pos, writer: s.writer, done: !!s.word, up };
        if (up) { o.text = c.text; o.word = s.word; }
        else if (s.writer === seat) { o.word = s.word; o.text = c.text; }    // your own line: you see it and your word, never anyone else's
        return o;
      });
      return v;
    }
  }

  const api = { Game, RULES, RANKS, POS, STORIES, WORD_CARDS, CATEGORIES, namesSecret, CLUES, VAGUE, sameWord, norm, wordWhy, fillIn, related, scoreSecrets };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RadLibs = api;
})(typeof window !== 'undefined' ? window : globalThis);
