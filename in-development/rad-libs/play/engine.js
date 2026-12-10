/* Rad Libs — rules engine and bots.
   A cooperative fill-in-the-blank party game. One player is the guesser; everyone else secretly writes one
   word onto a sentence card without seeing the sentence, and the guesser reads the finished story aloud,
   saying "BLANK" wherever the secret word goes. Runs in the host's browser through the shared table
   (assets/js/dev-table.js) and in node for sim.js.

   Each round:
     1. The guesser picks a number from 1 to 6 on a word card they can't see. Everyone else sees the word.
     2. Sentence cards are dealt face down to the writers in story order, clockwise from the guesser:
        one Opening, Middles, one Ending. A writer sees only the card's back (Opening/Middle/Ending and the
        part of speech) and writes one word about the secret word. With 3 players each writer takes two.
     3. The guesser flips the cards one at a time and reads the story. After any card they may guess:
        right with a card still face down is 2 stars, right after the last card is 1, wrong is 0.
   Seven rounds; the table compares its stars with the scale in RANKS. A guess that isn't spelled like the
   secret word goes to the writers, who say whether it's the same thing. Every tunable number is in RULES.
   Bots write from CLUES (a short word list for every secret word) and guess by scoring every secret word
   against the story's words; see botStep. */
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
    // bots
    vague: 0.25,           // chance a bot writer writes a vaguer word (from VAGUE) instead of one from its clue list
    boldMin: 0.5, boldMax: 1.3,   // a bot guesser guesses early once its best word scores at least this (drawn each round)
    lead: 0.3,             // …and leads the next-best word by this much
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
     (read as BLANK), ___ is the writer's blank. Kept in step with Darren's Rad Libs sentence card sheet.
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


  /* What the bots know: for every secret word, three nouns, adjectives, verbs and adverbs that point at it.
     Bot writers pick from these (now and then a vaguer word from VAGUE instead), and the bot guesser scores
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
    const all = Object.keys(CLUES), score = new Map(all.map((w) => [w, 0]));
    for (const c of words) { const hits = pointsAt(c); for (const w of hits) score.set(w, score.get(w) + 1 / hits.size); }
    return all.map((w) => ({ w, s: score.get(w) })).sort((a, b) => b.s - a.s);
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

    /* ---------------------------------------------------------------- bots
       One move per step so people can follow: a bot guesser picks a number and reads one card at a time; bot
       writers write one word each. Bots judge a guess, and move on after a round, only when no person can. */
    humans() { return this.bots.some((b) => !b); }
    botStep() {
      const g = this.guesser, bot = (s) => this.bots[s];
      if (this.phase === 'pick') return bot(g) && this.act(g, { t: 'pick', i: Math.floor(this.rng() * 6) }).ok;
      if (this.phase === 'write') {
        const k = this.slots.findIndex((s) => !s.word && bot(s.writer));
        return k >= 0 && this.act(this.slots[k].writer, { t: 'write', slot: k, word: this.botWord(k) }).ok;
      }
      if (this.phase === 'story') {
        if (!bot(g)) return false;
        if (!this.flipped) { this.bold = RULES.boldMin + this.rng() * (RULES.boldMax - RULES.boldMin); return this.act(g, { t: 'flip' }).ok; }
        const left = this.slots.length - this.flipped, ranked = scoreSecrets(this.slots.slice(0, this.flipped).map((s) => s.word));
        const top = ranked[0], next = ranked[1];
        if (left && !(top.s >= this.bold && top.s - next.s >= RULES.lead)) return this.act(g, { t: 'flip' }).ok;
        const best = ranked.filter((r) => r.s === top.s && top.s > 0);
        const word = best.length ? best[Math.floor(this.rng() * best.length)].w : ranked[Math.floor(this.rng() * ranked.length)].w;
        return this.act(g, { t: 'guess', word }).ok;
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
    // a bot writer's word for card k: one from its clue list for the secret word, or now and then a vaguer one
    botWord(k) {
      const pos = SENTENCES[this.slots[k].card].pos, used = this.slots.map((s) => s.word).filter(Boolean);
      const fine = (w) => !wordWhy(w, this.secret) && !used.some((u) => related(u, w));
      const pick = (list) => { const ok = list.filter(fine); return ok.length ? ok[Math.floor(this.rng() * ok.length)] : null; };
      const mine = (CLUES[this.secret] || {})[pos] || [];
      return (this.rng() < RULES.vague ? pick(VAGUE[pos]) : null) || pick(mine) || pick(VAGUE[pos]) || pick(Object.values(VAGUE).flat()) || 'thing';
    }
    botDelay() {
      const p = this.phase;
      if (p === 'story') return 2600;      // time to read the card that was just flipped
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

  const api = { Game, RULES, RANKS, POS, SENTENCES, WORD_CARDS, CLUES, VAGUE, sameWord, norm, wordWhy, fillIn, related, scoreSecrets };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RadLibs = api;
})(typeof window !== 'undefined' ? window : globalThis);
