/* Copycat — rules engine and bots.
   A category is drawn and everyone has 20 seconds to write as many answers as they dare. Then the lists are read
   out: if any one of your answers matches any answer on someone else's list, you're a copycat, and both of you
   score nothing for the round. Otherwise every answer is a point. First to the target score wins.

   Runs in the host's browser through the shared table (assets/js/dev-table.js) and in node for sim.js.
   Every tunable number is in RULES.

   Categories: [name, group, ruling, answers]. Only the name is shown in play; the group and the ruling are for
   the category list and for settling arguments at a real table. Answers are the bots' word bank, in four tiers separated by "|":
   the answers nearly everyone thinks of first, then common ones, then good pulls, then deep cuts. Alternate
   spellings and names for the same answer are joined with "=" (the first is the one shown). Players can write
   anything that fits the category, not only what's here: an answer that isn't in the bank still matches by
   spelling (ignoring case, punctuation, a/an/the, plurals and a slip of the keyboard). */
(function (root) {
  'use strict';
  const RULES = {
    minPlayers: 3, maxPlayers: 8,
    readMs: 4000,          // the card is up this long before the timer starts
    writeMs: 20000,        // time to write (table option: 15, 20 or 30 s)
    graceMs: 900,          // answers still accepted after time runs out (network lag)
    revealMinMs: 2500,     // the reveal stays up at least this long before Next round works
    targets: { 3: 15, 4: 14, 5: 13, 6: 12, 7: 11, 8: 10 },   // first to this many points wins, by table size: about 7–10 rounds at any size
    lengthStep: 5,         // table option: a quick game is 5 points lower, a long one 5 higher
    maxAnswers: 12, maxLen: 32,
    tierKnow: [0.97, 0.72, 0.34, 0.12],   // chance a bot knows an answer in each tier (before its own knowledge factor)
    tierPull: [10, 4, 1.6, 0.8],          // how strongly each tier comes to mind first
    crowdShrink: 0.5,                     // bots write this many fewer answers per player past 3
    crowdDodge: [0.1, 0.1],               // and dodge the first two tiers this much harder per player past 3
  };

  const CATS = [
    ['Countries in Europe', 'Geography', 'UN members. Russia and Turkey count; England, Scotland and Wales count as the UK.',
      'France,Germany,Italy,Spain,United Kingdom=UK=England=Britain=Great Britain=Scotland=Wales|Greece,Portugal,Ireland,Sweden,Norway,Poland,Switzerland,Netherlands=Holland,Russia,Belgium,Austria|Croatia,Iceland,Denmark,Finland,Ukraine,Hungary,Czechia=Czech Republic,Romania,Turkey|Albania,Slovenia,Estonia,Latvia,Lithuania,Malta,Luxembourg,Monaco,Moldova,Montenegro,Serbia,Bulgaria,Slovakia,Belarus,Andorra,Liechtenstein,San Marino,Bosnia and Herzegovina=Bosnia,North Macedonia=Macedonia,Cyprus,Vatican City=Vatican'],
    ['Countries in Asia', 'Geography', 'UN members. Russia and Turkey count.',
      'China,Japan,India,South Korea=Korea|Vietnam,Thailand,Russia,Pakistan,Philippines,Indonesia,North Korea,Iran,Iraq,Israel,Saudi Arabia|Nepal,Mongolia,Laos,Cambodia,Singapore,Malaysia,Afghanistan,Bangladesh,Sri Lanka,Turkey|Bhutan,Myanmar=Burma,Kazakhstan,Uzbekistan,Jordan,Syria,Lebanon,Qatar,Kuwait,Oman,Yemen,United Arab Emirates=UAE,Maldives,Brunei,East Timor=Timor-Leste,Bahrain,Kyrgyzstan,Tajikistan,Turkmenistan,Georgia,Armenia,Azerbaijan,Cyprus'],
    ['Countries in Africa', 'Geography', 'UN member states.',
      'Egypt,Kenya,South Africa,Nigeria|Morocco,Ethiopia,Ghana,Madagascar,Libya,Somalia,Sudan,Algeria|Tanzania,Uganda,Rwanda,Zimbabwe,Democratic Republic of the Congo=DRC=DR Congo,Republic of the Congo=Congo,Senegal,Cameroon,Tunisia,Angola,Mali,Namibia,Botswana,Zambia|Chad,Niger,Liberia,Sierra Leone,Ivory Coast=Cote d\'Ivoire,Mozambique,Malawi,Eritrea,Gambia,Gabon,Togo,Benin,Burkina Faso,Mauritania,Lesotho,Eswatini=Swaziland,Djibouti,Burundi,South Sudan,Guinea,Cape Verde,Seychelles,Mauritius,Comoros'],
    ['Countries in the Americas', 'Geography', 'North, Central and South America plus the Caribbean.',
      'United States=USA=US=America,Canada,Mexico,Brazil|Argentina,Peru,Chile,Colombia,Cuba,Jamaica,Venezuela|Ecuador,Bolivia,Uruguay,Paraguay,Costa Rica,Panama,Haiti,Dominican Republic,Guatemala,Honduras,El Salvador,Nicaragua,Belize,Bahamas|Guyana,Suriname,Barbados,Trinidad and Tobago=Trinidad,Grenada,Dominica,Saint Lucia=St. Lucia,Antigua and Barbuda=Antigua,Saint Kitts and Nevis=St. Kitts,Saint Vincent and the Grenadines=St. Vincent'],
    ['US states', 'Geography', 'The 50 states; DC doesn\'t count.',
      'California,Texas,Florida,New York|Ohio,Alaska,Hawaii,Washington,Georgia,Arizona,Colorado,Illinois,Michigan,Nevada|Delaware,Vermont,Idaho,Montana,Oregon,Utah,Maine,Kansas,Kentucky,Tennessee,Virginia,Louisiana,Massachusetts,Pennsylvania,New Jersey,Wyoming|North Dakota,South Dakota,Nebraska,Iowa,Indiana,Wisconsin,Minnesota,Missouri,Arkansas,Oklahoma,New Mexico,Alabama,Mississippi,North Carolina,South Carolina,West Virginia,Maryland,Connecticut,Rhode Island,New Hampshire'],
    ['US states on the coast', 'Geography', 'Atlantic, Pacific or Gulf. Great Lakes don\'t count.',
      'California,Florida,Hawaii,Washington|Oregon,Texas,Alaska,Maine,New York,New Jersey,Massachusetts,North Carolina,South Carolina|Georgia,Virginia,Louisiana,Maryland,Connecticut,Rhode Island,Delaware|New Hampshire,Mississippi,Alabama'],
    ['European capital cities', 'Geography', 'Capitals of UN member states in Europe.',
      'Paris,London,Rome,Berlin,Madrid|Athens,Dublin,Amsterdam,Moscow,Vienna,Lisbon,Brussels|Prague,Stockholm,Oslo,Copenhagen,Budapest,Warsaw,Helsinki,Reykjavik,Kyiv=Kiev,Bern|Bucharest,Sofia,Belgrade,Zagreb,Tallinn,Riga,Vilnius,Bratislava,Ljubljana,Valletta,Luxembourg,Monaco,Minsk,Tirana,Sarajevo,Skopje,Podgorica,Chisinau,Andorra la Vella,Vaduz,San Marino,Vatican City,Nicosia,Ankara'],
    ['US national parks', 'Geography', 'Official national parks only; monuments don\'t count.',
      'Yellowstone,Yosemite,Grand Canyon|Zion,Glacier,Everglades,Grand Teton,Great Smoky Mountains=Smoky Mountains=Smokies,Rocky Mountain,Acadia,Arches,Joshua Tree|Death Valley,Sequoia,Bryce Canyon,Olympic,Denali,Badlands,Shenandoah,Mammoth Cave,Mount Rainier,Redwood,Crater Lake,Big Bend,Hot Springs|Canyonlands,Capitol Reef,Carlsbad Caverns,Haleakala,Hawaii Volcanoes,Kings Canyon,Mesa Verde,Petrified Forest,Saguaro,Wind Cave,White Sands,Voyageurs,Isle Royale,Biscayne,Dry Tortugas,Gateway Arch,Indiana Dunes,New River Gorge,Great Sand Dunes,Theodore Roosevelt,Lassen Volcanic,North Cascades,Channel Islands,Pinnacles,Cuyahoga Valley'],

    ['Animals with A as the 2nd letter', 'Words & letters', 'Any animal, including birds, fish and insects.',
      'Cat,Bat,Rat,Camel|Panda,Rabbit,Parrot,Hamster,Raccoon,Jaguar,Wasp,Hawk,Lamb|Walrus,Badger,Falcon,Salmon,Gazelle,Macaw,Sardine,Baboon,Canary,Caribou,Kangaroo,Narwhal,Panther,Parakeet,Rattlesnake,Ram,Yak,Wallaby,Tarantula|Tapir,Mallard,Hare,Ladybug,Manatee,Mantis,Jackal,Halibut,Haddock,Marmot,Magpie,Mammoth,Raven,Barracuda'],
    ['Animals with exactly 4 letters', 'Words & letters', 'Any animal, including birds, fish and insects.',
      'Lion,Bear,Frog,Wolf|Duck,Deer,Goat,Seal,Crab,Bull,Mule,Lamb,Moth,Swan,Crow|Ibex,Mole,Hare,Toad,Wasp,Hawk,Dove,Newt,Orca,Puma,Lynx,Kiwi,Mink,Boar,Clam,Calf|Gnat,Flea,Slug,Tuna,Carp,Pike,Oryx,Kudu,Vole,Wren,Rook,Lark,Ibis,Kite,Teal'],
    ['Words ending in "ball"', 'Words & letters', 'Written as one word.',
      'Football,Baseball,Basketball,Softball|Volleyball,Snowball,Meatball,Eyeball,Dodgeball,Kickball,Paintball,Pinball,Gumball,Fireball|Oddball,Screwball,Hairball,Cannonball,Handball,Curveball,Fastball,Butterball,Mothball,Racquetball,Pickleball|Spitball,Goofball,Hardball,Netball,Highball,Blackball,Cornball,Lowball,Puffball'],
    ['Words ending in "man"', 'Words & letters', 'Written as one word; Spider-Man counts.',
      'Snowman,Fireman,Batman,Superman,Spider-Man=Spiderman|Mailman,Policeman,Fisherman,Postman,Caveman,Iron Man=Ironman,Aquaman,Pac-Man=Pacman,Woman,Human|Gentleman,Doorman,Salesman,Chairman,Congressman,Garbageman,Milkman,Handyman,Madman,Sportsman,Watchman,Cameraman,Showman,Weatherman,Ant-Man,Hangman|Ottoman,Talisman,Shaman,Layman,Foreman,Freshman,Yeoman,Henchman,Middleman,Boogeyman,Sandman,Strawman'],
    ['Words ending in "fish"', 'Words & letters', 'Written as one word.',
      'Goldfish,Catfish,Swordfish,Jellyfish,Starfish|Shellfish,Clownfish,Blowfish,Crayfish,Pufferfish,Sunfish,Angelfish,Selfish|Monkfish,Lionfish,Dogfish,Flatfish,Codfish,Sailfish,Whitefish,Kingfish,Parrotfish,Bonefish,Zebrafish,Unselfish|Silverfish,Oarfish,Lungfish,Needlefish,Cuttlefish,Toadfish,Triggerfish,Bluefish,Redfish,Butterfish'],
    ['Compound words starting with "sun"', 'Words & letters', 'Written as one word.',
      'Sunflower,Sunshine,Sunglasses,Sunburn,Sunscreen|Sunset,Sunrise,Sunday,Sunlight,Sundae,Sundial,Sunroof,Sunblock|Sunbathe,Suntan,Sunbeam,Sunspot,Sunstroke,Sundown,Sunfish,Sunroom,Sunlamp,Sunhat,Sundress|Sunup,Sunbelt,Sunporch,Sunbird,Sunbonnet,Sunchoke'],
    ['Compound words starting with "fire"', 'Words & letters', 'Written as one word.',
      'Firefly,Fireplace,Firework=Fireworks,Firefighter,Fireman|Fireball,Firewood,Firearm,Firetruck,Firecracker,Firehouse,Firepit|Fireproof,Fireside,Firestorm,Firewall,Firebird,Firelight,Fireboat,Firepower|Firebrand,Firebomb,Firetrap,Firedog,Fireweed'],
    ['Compound words starting with "snow"', 'Words & letters', 'Written as one word.',
      'Snowman,Snowball,Snowflake,Snowboard,Snowstorm|Snowplow,Snowshoe,Snowmobile,Snowfall,Snowdrift,Snowsuit|Snowbank,Snowcap,Snowbound,Snowblower,Snowbird,Snowdrop|Snowfield,Snowpack,Snowmelt,Snowscape,Snowboarder'],
    ['Compound words ending in "house"', 'Words & letters', 'Written as one word.',
      'Greenhouse,Lighthouse,Treehouse,Doghouse,Firehouse|Warehouse,Outhouse,Clubhouse,Farmhouse,Birdhouse,Penthouse,Courthouse,Playhouse|Townhouse,Boathouse,Bathhouse,Henhouse,Schoolhouse,Guesthouse,Roadhouse,Steakhouse,Jailhouse,Powerhouse,Madhouse|Icehouse,Storehouse,Gatehouse,Statehouse,Coffeehouse,Teahouse,Bunkhouse,Smokehouse,Roundhouse,Wheelhouse'],
    ['One-syllable words that rhyme with "cat"', 'Words & letters', 'One syllable.',
      'Hat,Bat,Rat,Mat,Sat|Fat,Pat,Flat,Chat,That,Vat|Gnat,Splat,Brat,Spat,Scat,Slat|Drat,Tat,At,Prat,Sprat'],
    ['One-syllable words that rhyme with "bee"', 'Words & letters', 'One syllable, any spelling.',
      'Tree,Free,Sea,See,Me,Knee,Three|Key,Tea,Pea,Flea,Ski,He,She,We,Fee|Brie,Glee,Plea,Spree,Flee,Tee|Wee,Gee,Ye,Thee,Quay'],
    ['Words with a silent K', 'Words & letters', 'The K must be silent.',
      'Knife,Knee,Know,Knight,Knock,Knot|Knit,Knob,Knuckle,Kneel,Knew,Known,Knowledge,Knack|Knapsack,Knoll,Knead,Knelt,Knave,Knickers,Knockout|Knell,Knickknack,Knish,Knotty'],
    ['Palindrome words', 'Words & letters', 'One word, 3+ letters.',
      'Mom,Dad,Racecar,Wow,Level|Kayak,Noon,Radar,Civic,Pop,Eye,Pup,Nun,Peep,Madam|Rotor,Refer,Tenet,Stats,Solos,Sees,Deed,Gag,Did,Tot,Toot,Redder|Reviver,Sagas,Ewe,Bib,Dud,Tut,Pip,Sis'],
    ['Countries starting with a vowel', 'Words & letters', 'Common English name.',
      'Italy,India,Egypt,Ireland,Australia|Argentina,Iceland,Iran,Iraq,Israel,Afghanistan,Austria,Ukraine,Uganda,Ecuador|Oman,Uruguay,Eritrea,Ethiopia,Estonia,Algeria,Albania,Angola,Armenia,Indonesia,Uzbekistan,El Salvador,United Kingdom=UK,United States=USA=US,United Arab Emirates=UAE|Andorra,Azerbaijan,Antigua and Barbuda,Equatorial Guinea,Eswatini,Ivory Coast,East Timor'],
    ['Words starting with Z', 'Words & letters', 'Any word; no names.',
      'Zebra,Zoo,Zero,Zipper,Zombie|Zone,Zigzag,Zucchini,Zip,Zoom,Zap,Zit|Zeppelin,Zilch,Zest,Zen,Zeal,Zany,Zodiac,Zinc,Zealous,Zenith|Zephyr,Ziti,Zither,Zookeeper,Zoology,Zesty,Zillion,Zing,Zebu,Zircon,Zygote'],
    ['Words starting with "qu"', 'Words & letters', 'Any word; no names.',
      'Queen,Quiet,Quiz,Quick,Question|Quilt,Quarter,Quote,Quack,Quit,Quite,Quest,Quail,Quake|Quesadilla,Quarantine,Quokka,Quirky,Quota,Quart,Quarterback,Quaint,Quench,Quill,Quiver,Quinoa|Quibble,Quadrant,Quarry,Quartz,Quiche,Quicksand,Quality,Quantity,Quirk,Quip,Quorum'],

    ['Dog breeds', 'Science & nature', 'AKC list settles disputes; mixes like Labradoodle don\'t count.',
      'Labrador=Lab=Labrador Retriever,Golden Retriever=Golden,Poodle,German Shepherd,Bulldog|Beagle,Chihuahua,Pug,Husky=Siberian Husky,Dachshund=Wiener Dog,Boxer,Rottweiler,Corgi|Dalmatian,Shih Tzu,Great Dane,Pit Bull=Pitbull,Doberman,Border Collie,Yorkie=Yorkshire Terrier,Maltese,Pomeranian,Chow Chow,Saint Bernard=St. Bernard,Collie,Greyhound,Schnauzer,Bichon Frise=Bichon|Basset Hound,Bloodhound,Cocker Spaniel,Shiba Inu,Akita,Newfoundland,Bernese Mountain Dog,Mastiff,Weimaraner,Whippet,Samoyed,Malamute,Vizsla,Papillon,Pekingese,Afghan Hound,Boston Terrier,French Bulldog=Frenchie,Cavalier King Charles Spaniel=Cavalier,Australian Shepherd,Jack Russell'],
    ['Birds', 'Science & nature', 'Any bird.',
      'Robin,Eagle,Cardinal,Blue Jay,Owl,Penguin|Parrot,Flamingo,Pigeon,Crow,Hawk,Sparrow,Duck,Chicken,Turkey,Hummingbird,Seagull=Gull|Pelican,Toucan,Puffin,Ostrich,Emu,Peacock,Swan,Goose,Falcon,Woodpecker,Vulture,Stork,Heron,Raven,Canary,Parakeet,Finch,Crane,Kiwi,Magpie|Albatross,Condor,Egret,Ibis,Kingfisher,Roadrunner,Oriole,Mockingbird,Nightingale,Cockatoo,Macaw,Quail,Pheasant,Wren,Starling,Dove,Loon,Osprey,Sandpiper,Lark'],
    ['Trees', 'Science & nature', 'Any tree; palms count.',
      'Oak,Maple,Pine,Palm|Birch,Willow,Redwood,Apple,Cherry,Elm,Spruce,Fir,Cedar,Sequoia|Aspen,Ash,Cypress,Magnolia,Dogwood,Sycamore,Poplar,Hickory,Walnut,Beech,Banyan,Baobab,Olive,Orange,Lemon,Eucalyptus,Juniper,Hemlock|Chestnut,Cottonwood,Larch,Mahogany,Teak,Ginkgo,Linden,Alder,Peach,Pear,Plum,Mango,Fig,Joshua Tree,Sassafras,Mulberry'],
    ['Sea creatures', 'Science & nature', 'Lives in the ocean; seabirds don\'t count.',
      'Shark,Whale,Dolphin,Octopus|Jellyfish,Starfish=Sea Star,Crab,Lobster,Seal,Squid,Sea Turtle=Turtle,Stingray,Clownfish,Shrimp|Narwhal,Manatee,Seahorse,Orca=Killer Whale,Walrus,Eel,Sea Lion,Sea Otter=Otter,Coral,Barracuda,Swordfish,Tuna,Clam,Oyster,Sea Urchin,Sea Anemone=Anemone,Pufferfish,Manta Ray|Hammerhead,Blue Whale,Beluga,Humpback,Krill,Plankton,Barnacle,Sea Cucumber,Nudibranch,Anglerfish,Marlin,Sea Slug,Mussel,Scallop,Sea Dragon,Moray Eel,Cuttlefish,Lionfish'],
    ['Insects & bugs', 'Science & nature', 'Spiders and other creepy-crawlies count.',
      'Ant,Bee,Spider,Fly,Butterfly,Mosquito|Ladybug,Beetle,Grasshopper,Cockroach=Roach,Cricket,Dragonfly,Wasp,Moth,Caterpillar,Worm,Firefly|Praying Mantis=Mantis,Cicada,Earwig,Termite,Flea,Tick,Centipede,Millipede,Scorpion,Hornet,Gnat,Stink Bug,Bumblebee,Yellow Jacket,Louse=Lice,Bed Bug,Aphid,Silverfish,Locust,Walking Stick=Stick Bug|Weevil,Katydid,Water Strider,June Bug,Dung Beetle,Horsefly,Fruit Fly,Tarantula,Black Widow,Daddy Longlegs,Pill Bug=Roly-Poly,Mayfly'],
    ['Reptiles', 'Science & nature', 'Amphibians like frogs don\'t count.',
      'Snake,Lizard,Turtle,Alligator=Gator,Crocodile|Gecko,Iguana,Chameleon,Tortoise,Komodo Dragon,Cobra,Python,Rattlesnake|Boa Constrictor=Boa,Anaconda,Gila Monster,Monitor Lizard,Bearded Dragon,Sea Turtle,Box Turtle,Snapping Turtle,Garter Snake,Viper,Black Mamba=Mamba,Copperhead,Cottonmouth=Water Moccasin,Skink,Caiman|Tuatara,Horned Lizard=Horned Toad,Basilisk,Gharial,Anole,King Cobra,Coral Snake,Frilled Lizard,Leatherback'],
    ['Dinosaurs', 'Science & nature', 'Pterodactyls and other prehistoric reptiles count.',
      'T. rex=T rex=Tyrannosaurus=Tyrannosaurus rex,Triceratops,Stegosaurus,Velociraptor=Raptor|Brachiosaurus,Brontosaurus,Pterodactyl,Diplodocus,Ankylosaurus,Spinosaurus|Apatosaurus,Allosaurus,Parasaurolophus,Iguanodon,Pachycephalosaurus,Dilophosaurus,Gallimimus,Mosasaurus,Plesiosaurus,Compsognathus,Carnotaurus,Giganotosaurus,Pteranodon|Utahraptor,Deinonychus,Therizinosaurus,Microraptor,Edmontosaurus,Maiasaura,Oviraptor,Archaeopteryx,Baryonyx,Argentinosaurus,Styracosaurus,Protoceratops,Corythosaurus'],
    ['Flowers', 'Science & nature', 'Any flowering plant; dandelions count.',
      'Rose,Tulip,Daisy,Sunflower,Lily|Orchid,Daffodil,Carnation,Lilac,Lavender,Violet,Dandelion,Poppy,Iris|Hydrangea,Peony,Marigold,Chrysanthemum=Mum,Magnolia,Hibiscus,Gardenia,Jasmine,Lotus,Petunia,Begonia,Zinnia,Geranium,Pansy,Azalea|Camellia,Snapdragon,Honeysuckle,Bluebell,Buttercup,Dahlia,Morning Glory,Forget-Me-Not,Wisteria,Bird of Paradise,Lily of the Valley'],
    ['Gemstones', 'Science & nature', 'Pearl and amber count.',
      'Diamond,Ruby,Emerald,Sapphire|Pearl,Opal,Amethyst,Topaz,Jade,Turquoise|Garnet,Onyx,Aquamarine,Peridot,Citrine,Moonstone,Amber,Tanzanite,Quartz=Rose Quartz,Tourmaline,Lapis Lazuli=Lapis|Jasper,Obsidian,Agate,Alexandrite,Tiger\'s Eye,Zircon,Spinel,Malachite,Morganite,Bloodstone,Coral,Jet'],
    ['Elements on the periodic table', 'Science & nature', 'The 118 elements.',
      'Oxygen,Hydrogen,Gold,Carbon,Iron,Silver|Helium,Nitrogen,Copper,Neon,Sodium,Calcium,Lead,Mercury,Aluminum=Aluminium,Uranium,Zinc,Tin,Platinum|Potassium,Magnesium,Chlorine,Sulfur,Lithium,Titanium,Nickel,Plutonium,Silicon,Phosphorus,Fluorine,Iodine,Argon,Cobalt,Radon,Tungsten,Chromium,Krypton|Boron,Beryllium,Xenon,Radium,Arsenic,Barium,Bismuth,Cesium,Manganese,Palladium,Selenium,Strontium,Thorium,Einsteinium,Californium,Americium,Francium,Gallium,Germanium'],

    ['Fruits & vegetables', 'Food & drink', 'Any fruit or vegetable.',
      'Apple,Banana,Carrot,Orange,Broccoli,Strawberry|Grape,Tomato,Potato,Lettuce,Corn,Watermelon,Pineapple,Cucumber,Onion,Peach,Pear,Lemon,Spinach,Pepper|Kumquat,Rutabaga,Fig,Mango,Kiwi,Papaya,Avocado,Zucchini,Eggplant,Cauliflower,Celery,Asparagus,Cherry,Blueberry,Raspberry,Cabbage,Kale,Radish,Beet,Pumpkin,Squash,Plum,Apricot,Coconut,Lime,Cantaloupe,Grapefruit,Garlic,Pea,Turnip,Artichoke,Okra|Durian,Lychee,Persimmon,Pomegranate,Dragon Fruit,Jicama,Kohlrabi,Parsnip,Leek,Fennel,Bok Choy,Starfruit,Guava,Passion Fruit,Plantain,Quince,Gooseberry,Rhubarb,Brussels Sprout,Yam,Sweet Potato'],
    ['Pasta shapes', 'Food & drink', 'Any named pasta.',
      'Spaghetti,Penne,Macaroni=Elbow,Lasagna|Fettuccine,Ravioli,Linguine,Rigatoni,Farfalle=Bowtie,Rotini,Ziti,Tortellini|Orzo,Angel Hair=Capellini,Gnocchi,Shells=Conchiglie,Manicotti,Cannelloni,Fusilli,Vermicelli,Pappardelle,Ditalini,Orecchiette,Tagliatelle,Bucatini,Cavatappi,Gemelli|Radiatori,Campanelle,Stelline,Paccheri,Cavatelli,Mafalde,Acini di Pepe,Gigli,Lumache,Wagon Wheels=Ruote,Trofie'],
    ['Cheeses', 'Food & drink', 'Any named cheese.',
      'Cheddar,Swiss,Mozzarella,American,Parmesan|Brie,Gouda,Feta,Provolone,Pepper Jack,Colby,Monterey Jack,Ricotta,Cream Cheese,Blue Cheese=Bleu Cheese|Gruyere,Camembert,Havarti,Muenster,Goat Cheese=Chevre,Cottage Cheese,Gorgonzola,Manchego,Asiago,Romano,Mascarpone,Halloumi,Colby Jack,String Cheese,Queso Fresco,Paneer,Burrata|Roquefort,Stilton,Emmental,Edam,Limburger,Jarlsberg,Pecorino,Fontina,Raclette,Taleggio,Boursin,Wensleydale,Oaxaca,Cotija'],
    ['Candy brands', 'Food & drink', 'A brand-name candy or chocolate; gum counts.',
      'M&M\'s=M&Ms=MMs,Skittles,Snickers,Reese\'s=Reese\'s Cups,Kit Kat|Twix,Starburst,Hershey\'s,Sour Patch Kids,Jolly Rancher,Twizzlers,Milky Way,Butterfinger,Nerds,Swedish Fish,Laffy Taffy,Tootsie Roll,Airheads,3 Musketeers=Three Musketeers,Life Savers|Milk Duds,Whoppers,Junior Mints,Almond Joy,Mounds,Baby Ruth,Payday,Heath,Rolo,Hot Tamales,Mike and Ike,Dum Dums,Blow Pop,Warheads,Gobstopper=Everlasting Gobstopper,Pez,Smarties,Sweet Tarts,Crunch=Nestle Crunch,100 Grand|Kinder,Toblerone,Ferrero Rocher,Lindt,Ghirardelli,Haribo,Trolli,Hubba Bubba,Bubblicious,Trident,Big League Chew,Fun Dip,Pop Rocks,Ring Pop,Tic Tac,Peeps,Charleston Chew,York,Andes,Good & Plenty,Red Vines,Mr. Goodbar,Bit-O-Honey'],
    ['Pie flavors', 'Food & drink', 'Sweet pies only; Boston cream pie counts.',
      'Apple,Pumpkin,Cherry,Pecan|Blueberry,Key Lime,Lemon Meringue,Banana Cream,Chocolate,Peach,Strawberry,Sweet Potato|Rhubarb,Strawberry Rhubarb,Coconut Cream,Boston Cream,Blackberry,Mud Pie=Mississippi Mud,French Silk,Raspberry,Shoofly|Chess,Buttermilk,Mincemeat=Mince,Peanut Butter,Grasshopper,Cranberry,Mixed Berry,Custard,Pear,Banoffee'],
    ['Soda brands', 'Food & drink', 'Brand-name soft drinks; diet and zero versions count as the same brand.',
      'Coke=Coca-Cola=Diet Coke=Coke Zero,Pepsi=Diet Pepsi,Sprite,Dr Pepper=Dr. Pepper|Mountain Dew=Mtn Dew,Fanta,7 Up=7Up=Seven Up,A&W,Canada Dry,Sunkist,Mug,Barq\'s,Crush,Schweppes|Squirt,Fresca,RC Cola=RC,Cheerwine,Big Red,Vernors,Surge,Mello Yello,Sierra Mist,Starry,Shasta,Faygo|Jarritos,IBC,Sun Drop,Dr. Brown\'s,Moxie,Tab,Olipop,Poppi'],
    ['Breakfast cereals', 'Food & drink', 'Brand-name cereals; each variety counts on its own.',
      'Cheerios,Froot Loops=Fruit Loops,Frosted Flakes,Lucky Charms,Cinnamon Toast Crunch|Cap\'n Crunch=Captain Crunch,Corn Flakes,Rice Krispies,Cocoa Puffs,Honey Nut Cheerios,Fruity Pebbles,Cocoa Pebbles,Raisin Bran,Special K,Apple Jacks,Honey Bunches of Oats|Kix,Golden Grahams,Trix,Life,Chex,Wheaties,Count Chocula,Cookie Crisp,Corn Pops,Reese\'s Puffs,Honey Smacks=Smacks,Frosted Mini-Wheats=Mini-Wheats,Grape-Nuts,Honeycomb,Golden Crisp|Krave,Boo Berry,Franken Berry,Shredded Wheat,Fiber One,Total,Oreo O\'s,Crunch Berries,Waffle Crisp,Cinnamon Life,Cocoa Krispies,Puffins'],
    ['Cereal mascots', 'Food & drink', 'A cereal box mascot.',
      'Tony the Tiger=Tony,Toucan Sam,Cap\'n Crunch=Captain Crunch,Lucky the Leprechaun=Lucky|Trix Rabbit=Trix Bunny,Snap Crackle and Pop=Snap Crackle Pop,Count Chocula,Sonny the Cuckoo Bird=Sonny,Buzz the Bee=Buzz=BuzzBee|Dig \'Em Frog=Dig Em,Cornelius the Rooster=Cornelius,Fred Flintstone,Barney Rubble,Chip the Wolf=Chip,Cookie Crook,Franken Berry,Boo Berry|Quisp,Sugar Bear,Fruit Brute,Yummy Mummy,Sunny,Coco the Monkey'],
    ['Chip brands', 'Food & drink', 'Bagged chips or crisps; cheese puffs like Cheetos count, crackers don\'t.',
      'Doritos,Lay\'s=Lays,Pringles,Cheetos,Ruffles|Fritos,Tostitos,Sun Chips=SunChips,Funyuns,Takis,Kettle=Kettle Brand,Cape Cod,Utz,Wise|Herr\'s,Zapp\'s,Popchips,Terra,Stacy\'s,Santitas,Bugles,Sabritas,Miss Vickie\'s,Boulder Canyon,Better Made,Old Dutch|Late July,Route 11,Deep River,Hawaiian,Garden of Eatin\',Juanita\'s,Mission'],
    ['Pizza chains', 'Food & drink', 'Chains that mainly sell pizza.',
      'Domino\'s=Dominos,Pizza Hut,Papa John\'s=Papa Johns,Little Caesars|Sbarro,Papa Murphy\'s,Marco\'s,Chuck E. Cheese,Round Table,CiCi\'s=Cicis,Godfather\'s|Hungry Howie\'s,Jet\'s,MOD Pizza=MOD,Blaze,Uno=Pizzeria Uno,California Pizza Kitchen=CPK,Donatos,Mountain Mike\'s,Rosati\'s,Pizza Inn,Toppers,Happy Joe\'s|Imo\'s,Giordano\'s,Lou Malnati\'s,Ledo,Mellow Mushroom,Pieology,&pizza,Old Chicago'],
    ['Burger chains', 'Food & drink', 'Chains that mainly sell burgers.',
      'McDonald\'s=McDonalds,Burger King,Wendy\'s=Wendys,In-N-Out=In N Out|Five Guys,Shake Shack,Whataburger,Sonic,Jack in the Box,Carl\'s Jr.=Carls Jr,Hardee\'s,White Castle,Culver\'s|Steak \'n Shake=Steak n Shake,Checkers,Rally\'s,Krystal,Smashburger,Red Robin,Fatburger,A&W,The Habit=Habit,Freddy\'s|Wayback Burgers,BurgerFi,Johnny Rockets,Fuddruckers,Back Yard Burgers,Good Times,Hopdoddy,Umami Burger'],
    ['Cocktails', 'Food & drink', 'Any named mixed drink with alcohol.',
      'Margarita,Martini,Mojito,Cosmopolitan=Cosmo,Old Fashioned|Pina Colada,Daiquiri,Bloody Mary,Mimosa,Manhattan,Long Island Iced Tea=Long Island,Moscow Mule,Mai Tai,Gin and Tonic,Screwdriver,Whiskey Sour|Tom Collins,Sidecar,Negroni,Mint Julep,Sex on the Beach,White Russian,Black Russian,Paloma,Tequila Sunrise,Rum and Coke=Cuba Libre,Aperol Spritz=Spritz,Bellini,Gimlet,Hurricane,Sangria,Sazerac,Espresso Martini|Dark and Stormy,Amaretto Sour,Mudslide,Lemon Drop,Kamikaze,Rob Roy,French 75,Irish Coffee,Greyhound,Salty Dog,Bahama Mama,Zombie,Grasshopper,Hot Toddy,Caipirinha,Pisco Sour,Michelada'],
    ['Coffee drinks', 'Food & drink', 'Any coffee-shop drink made with coffee.',
      'Latte,Cappuccino,Espresso,Mocha,Frappuccino|Americano,Macchiato,Iced Coffee,Cold Brew,Flat White,Caramel Macchiato,Pumpkin Spice Latte=PSL,Cafe au Lait|Cortado,Affogato,Irish Coffee,Turkish Coffee,Red Eye,Lungo,Ristretto,Breve,Doppio|Vietnamese Iced Coffee,Cafe con Leche,Cafe Cubano=Cuban Coffee,Frappe,Nitro Cold Brew,Dalgona,Gibraltar,Black Eye,Shakerato'],

    ['Superheroes', 'Pop culture', 'Antiheroes like Deadpool count; villains don\'t.',
      'Batman,Superman,Spider-Man=Spiderman,Wonder Woman,Iron Man=Ironman,Captain America|Hulk,Thor,Black Panther,Wolverine,Flash,Aquaman,Green Lantern,Black Widow,Deadpool,Captain Marvel|Hawkeye,Ant-Man,Doctor Strange,Robin,Batgirl,Supergirl,Cyclops,Storm,Daredevil,Green Arrow,Shazam,Cyborg,Vision,Scarlet Witch,Falcon,Star-Lord,Groot,Wasp,She-Hulk,Ms. Marvel,Nightwing,Mr. Incredible,Elastigirl,Frozone|Silver Surfer,Blue Beetle,Moon Knight,Punisher,Luke Cage,Jessica Jones,Iron Fist,Hellboy,Spawn,The Tick,Squirrel Girl,Martian Manhunter,Hawkgirl,Beast,Rogue,Gambit,Jean Grey,Nightcrawler,Professor X,Human Torch,Mr. Fantastic,Invisible Woman,The Thing,Static Shock'],
    ['Superhero secret identities', 'Pop culture', 'The hero\'s real name.',
      'Bruce Wayne,Clark Kent,Peter Parker,Tony Stark|Diana Prince,Steve Rogers,Bruce Banner,Barry Allen,Natasha Romanoff,Logan,Wade Wilson,T\'Challa|Matt Murdock,Hal Jordan,Arthur Curry,Dick Grayson,Kara Danvers,Scott Lang,Stephen Strange,Miles Morales,Carol Danvers,Wanda Maximoff,Sam Wilson,Clint Barton,Oliver Queen,Bucky Barnes,Peter Quill,Barbara Gordon|Victor Stone,Billy Batson,Frank Castle,Johnny Storm,Reed Richards,Sue Storm,Ben Grimm,Charles Xavier,Scott Summers,Ororo Munroe,Kamala Khan,Jennifer Walters,Marc Spector,Jaime Reyes,Kal-El,Bob Parr'],
    ['Disney animated films', 'Pop culture', 'Walt Disney Animation Studios only; Pixar doesn\'t count.',
      'Frozen,The Lion King=Lion King,Aladdin,The Little Mermaid=Little Mermaid,Moana|Beauty and the Beast,Cinderella,Snow White=Snow White and the Seven Dwarfs,Mulan,Tangled,Zootopia,Encanto,Pinocchio,Bambi,Dumbo|Bolt,Hercules,Treasure Planet,Peter Pan,Lady and the Tramp,101 Dalmatians=One Hundred and One Dalmatians,Sleeping Beauty,Pocahontas,The Jungle Book=Jungle Book,Tarzan,Lilo & Stitch=Lilo and Stitch,Big Hero 6,Wreck-It Ralph,Wish,Raya and the Last Dragon=Raya,The Princess and the Frog=Princess and the Frog,Fantasia,Robin Hood,The Aristocats=Aristocats,Alice in Wonderland|The Emperor\'s New Groove=Emperor\'s New Groove,The Hunchback of Notre Dame=Hunchback of Notre Dame,Atlantis,Brother Bear,Chicken Little,Meet the Robinsons,Strange World,Home on the Range,Dinosaur,The Fox and the Hound=Fox and the Hound,The Sword in the Stone=Sword in the Stone,The Rescuers=Rescuers,Oliver & Company,The Great Mouse Detective,The Black Cauldron,Ralph Breaks the Internet,Frozen II=Frozen 2,Moana 2,Zootopia 2,Winnie the Pooh'],
    ['Pixar films', 'Pop culture', 'Pixar feature films.',
      'Toy Story,Finding Nemo,Up,Cars,Monsters Inc.=Monsters Inc|The Incredibles=Incredibles,Inside Out,Coco,WALL-E=Wall-E,Ratatouille,A Bug\'s Life=Bug\'s Life,Brave|Luca,Onward,Soul,Turning Red,Elemental,Finding Dory,Toy Story 2,Toy Story 3,Toy Story 4,Cars 2,Cars 3,Incredibles 2,Inside Out 2,Monsters University|The Good Dinosaur=Good Dinosaur,Lightyear,Elio'],
    ['Marvel movies', 'Pop culture', 'Marvel Cinematic Universe films only.',
      'Iron Man,The Avengers=Avengers,Black Panther,Guardians of the Galaxy,Avengers: Endgame=Endgame|Thor,Captain America: The First Avenger=Captain America=The First Avenger,Avengers: Infinity War=Infinity War,Doctor Strange,Captain Marvel,Spider-Man: Homecoming=Homecoming,Ant-Man,Iron Man 2,Iron Man 3,The Incredible Hulk=Incredible Hulk,Deadpool & Wolverine=Deadpool and Wolverine|Eternals,Shang-Chi,Thor: Ragnarok=Ragnarok,Captain America: Civil War=Civil War,Captain America: The Winter Soldier=Winter Soldier,Avengers: Age of Ultron=Age of Ultron,Black Widow,Spider-Man: No Way Home=No Way Home,Spider-Man: Far From Home=Far From Home,Guardians of the Galaxy Vol. 2=Guardians 2,Guardians of the Galaxy Vol. 3=Guardians 3,Ant-Man and the Wasp|Thor: The Dark World=The Dark World,Thor: Love and Thunder=Love and Thunder,Ant-Man and the Wasp: Quantumania=Quantumania,Doctor Strange in the Multiverse of Madness=Multiverse of Madness,Black Panther: Wakanda Forever=Wakanda Forever,The Marvels,Captain America: Brave New World=Brave New World,Thunderbolts,The Fantastic Four: First Steps=Fantastic Four,Spider-Man: Brand New Day=Brand New Day'],
    ['Broadway musicals', 'Pop culture', 'Has played on Broadway.',
      'Hamilton,Wicked,The Lion King=Lion King,The Phantom of the Opera=Phantom of the Opera=Phantom,Les Miserables=Les Mis,Cats|Chicago,Rent,Grease,Mamma Mia!=Mamma Mia,The Book of Mormon=Book of Mormon,Hairspray,Annie,West Side Story,Dear Evan Hansen,Mean Girls,Aladdin,Frozen|Pippin,Hadestown,Into the Woods,Jersey Boys,Kinky Boots,Matilda,Newsies,Avenue Q,Beetlejuice,Moulin Rouge!=Moulin Rouge,Six,A Chorus Line=Chorus Line,Cabaret,Oklahoma!=Oklahoma,The Sound of Music=Sound of Music,Fiddler on the Roof,Mary Poppins,Sweeney Todd,Little Shop of Horrors,Spamalot,The Producers|Dreamgirls,Waitress,Come From Away,School of Rock,Miss Saigon,Evita,Jesus Christ Superstar,Joseph and the Amazing Technicolor Dreamcoat=Joseph,Shrek the Musical,Spring Awakening,The Music Man=Music Man,My Fair Lady,Guys and Dolls,Anything Goes,South Pacific,The King and I,Funny Girl,Beauty and the Beast,The Wiz,Godspell,Hair'],
    ['Shakespeare plays', 'Pop culture', 'Plays written by Shakespeare.',
      'Romeo and Juliet,Hamlet,Macbeth,Othello|King Lear,A Midsummer Night\'s Dream=Midsummer Night\'s Dream,Julius Caesar,The Tempest=Tempest,Much Ado About Nothing,The Taming of the Shrew=Taming of the Shrew,Twelfth Night,The Merchant of Venice=Merchant of Venice|As You Like It,Richard III,Henry V,Antony and Cleopatra,The Comedy of Errors=Comedy of Errors,The Winter\'s Tale=Winter\'s Tale,Coriolanus,Titus Andronicus|Henry IV,Henry VI,Henry VIII,Richard II,King John,Measure for Measure,All\'s Well That Ends Well,Troilus and Cressida,Cymbeline,Pericles,Timon of Athens,The Two Gentlemen of Verona,Love\'s Labour\'s Lost,The Merry Wives of Windsor'],
    ['Harry Potter characters', 'Pop culture', 'Named in the books or films.',
      'Harry Potter=Harry,Hermione=Hermione Granger,Ron Weasley=Ron,Voldemort,Dumbledore=Albus Dumbledore|Hagrid,Snape=Severus Snape,Draco Malfoy=Draco=Malfoy,Dobby,Neville=Neville Longbottom,Sirius Black=Sirius,Ginny=Ginny Weasley,McGonagall,Luna=Luna Lovegood,Hedwig|Fred Weasley=Fred,George Weasley=George,Lucius Malfoy,Bellatrix=Bellatrix Lestrange,Lupin=Remus Lupin,Cedric Diggory=Cedric,Cho Chang,Dudley,Mad-Eye Moody=Moody,Wormtail=Peter Pettigrew,Umbridge=Dolores Umbridge,Filch,Kreacher,Fawkes,Buckbeak,Nagini,Crookshanks,Molly Weasley,Tonks,Gilderoy Lockhart=Lockhart,Quirrell,Trelawney|Flitwick,Slughorn,Sprout,Moaning Myrtle,Nearly Headless Nick,Peeves,Grindelwald,Aberforth,Fleur Delacour=Fleur,Viktor Krum=Krum,Dean Thomas,Seamus Finnigan=Seamus,Crabbe,Goyle,Lily Potter,James Potter,Scabbers,Fluffy,Aragog,Griphook,Ollivander,Kingsley Shacklebolt'],
    ['Simpsons characters', 'Pop culture', 'Any named character.',
      'Homer,Bart,Marge,Lisa,Maggie|Ned Flanders=Flanders,Mr. Burns=Burns,Apu,Milhouse,Moe,Krusty=Krusty the Clown,Smithers,Barney,Chief Wiggum,Ralph Wiggum=Ralph,Nelson,Principal Skinner=Skinner,Grampa=Grandpa=Abe Simpson,Sideshow Bob|Patty,Selma,Comic Book Guy,Otto,Lenny,Carl,Edna Krabappel=Mrs. Krabappel,Groundskeeper Willie=Willie,Dr. Hibbert,Dr. Nick,Professor Frink=Frink,Troy McClure,Lionel Hutz,Itchy,Scratchy,Santa\'s Little Helper,Snowball,Martin,Kang,Kodos,Mayor Quimby=Quimby,Fat Tony|Hans Moleman,Cletus,Reverend Lovejoy,Rod,Todd,Jimbo,Kearney,Dolph,Sherri,Terri,Duffman,Disco Stu,Bumblebee Man,Kent Brockman,Gil,Superintendent Chalmers=Chalmers,Lunchlady Doris,Crazy Cat Lady,Rainier Wolfcastle,Jasper,Luann'],
    ['Star Wars characters', 'Pop culture', 'From a film or series.',
      'Luke Skywalker=Luke,Darth Vader=Vader,Yoda,Han Solo=Han,Princess Leia=Leia,Chewbacca=Chewie|R2-D2=R2,C-3PO=C3PO,Obi-Wan Kenobi=Obi-Wan,Boba Fett,Jabba the Hutt=Jabba,Darth Maul=Maul,Palpatine=Emperor Palpatine=The Emperor=Darth Sidious,Anakin Skywalker=Anakin,Rey,Kylo Ren,Grogu=Baby Yoda,The Mandalorian=Mandalorian=Mando=Din Djarin|Lando Calrissian=Lando,Jar Jar Binks=Jar Jar,Padme Amidala=Padme,Qui-Gon Jinn=Qui-Gon,Mace Windu,Count Dooku=Dooku,General Grievous=Grievous,Finn,Poe Dameron=Poe,BB-8,Admiral Ackbar=Ackbar,Wicket,Ahsoka Tano=Ahsoka,Jyn Erso,Cassian Andor=Andor|K-2SO,Captain Phasma,Snoke,Greedo,Wedge,Bossk,IG-88,Watto,Sebulba,Rose Tico,Maz Kanata,Grand Moff Tarkin=Tarkin,Jango Fett,Cad Bane,Moff Gideon,Ezra Bridger,Hera,Chopper,Thrawn,Cal Kestis'],
    ['Super Mario characters', 'Pop culture', 'Appears in a Mario-branded game.',
      'Mario,Luigi,Princess Peach=Peach,Bowser,Yoshi,Toad|Wario,Waluigi,Donkey Kong=DK,Princess Daisy=Daisy,Toadette,Koopa Troopa=Koopa,Goomba,Boo,Shy Guy,Rosalina,Bowser Jr.=Bowser Junior|Diddy Kong,Birdo,Lakitu,Piranha Plant,King Boo,Kamek,Dry Bones,Chain Chomp,Bob-omb,Blooper,Bullet Bill,Hammer Bro,Pauline,Toadsworth,E. Gadd=Professor E. Gadd,Cappy,Nabbit,Petey Piranha,Thwomp,Wiggler|Larry Koopa,Morton,Wendy,Iggy,Roy,Lemmy,Ludwig,Funky Kong,Cranky Kong,Dixie Kong,Baby Mario,Baby Luigi,Metal Mario,Dry Bowser,Monty Mole,Spiny,Cheep Cheep'],
    ['Sesame Street characters', 'Pop culture', 'Any Sesame Street character.',
      'Elmo,Big Bird,Cookie Monster,Oscar the Grouch=Oscar,Bert,Ernie|Grover,Count von Count=The Count=Count,Abby Cadabby=Abby,Snuffleupagus=Snuffy=Mr. Snuffleupagus,Zoe,Telly,Rosita,Kermit|Prairie Dawn,Herry Monster,Baby Bear,Julia,Murray,Gordon,Maria,Bob,Mr. Hooper,Luis,Alan,Super Grover,Guy Smiley|Slimey,Dorothy,Mr. Noodle,Two-Headed Monster,Hoots the Owl,Barkley,Forgetful Jones,Little Bird,Gabi,Chris'],
    ['Batman villains', 'Pop culture', 'Any Batman foe; Catwoman counts.',
      'Joker,Riddler,Penguin,Catwoman,Two-Face|Bane,Poison Ivy,Mr. Freeze=Mister Freeze,Harley Quinn,Scarecrow,Killer Croc|Ra\'s al Ghul,Mad Hatter,Hush,Clayface,Hugo Strange,Black Mask,Deathstroke,Firefly,Man-Bat,Ventriloquist=Scarface,Talia al Ghul|Victor Zsasz=Zsasz,Calendar Man,Killer Moth,Court of Owls,Professor Pyg,Red Hood,Deadshot,Solomon Grundy'],
    ['Toy Story characters', 'Pop culture', 'From any Toy Story film.',
      'Woody,Buzz Lightyear=Buzz,Jessie,Rex,Mr. Potato Head=Potato Head|Hamm,Slinky Dog=Slinky,Bo Peep=Bo,Bullseye,Andy,Sid,Lotso,Forky,Zurg=Emperor Zurg,Aliens=Little Green Men|Mrs. Potato Head,Ken,Barbie,Stinky Pete=The Prospector,Wheezy,Al=Al McWhiggin,Bonnie,Duke Caboom,Gabby Gabby,Ducky,Bunny,Dolly,Trixie,Buttercup,Mr. Pricklepants|Big Baby,Chunk,Twitch,Sarge,Hannah,Molly,Combat Carl,Giggle McDimples,Lenny,Rocky Gibraltar,Etch,RC,Mr. Spell,Mr. Shark,Babyface'],
    ['Looney Tunes characters', 'Pop culture', 'Classic Looney Tunes and Merrie Melodies.',
      'Bugs Bunny=Bugs,Daffy Duck=Daffy,Porky Pig=Porky,Tweety=Tweety Bird,Sylvester|Elmer Fudd=Elmer,Wile E. Coyote=Wile E Coyote=Coyote,Road Runner,Taz=Tasmanian Devil,Yosemite Sam,Foghorn Leghorn,Pepe Le Pew,Speedy Gonzales|Marvin the Martian=Marvin,Lola Bunny=Lola,Granny,Michigan J. Frog,Gossamer,Petunia Pig,Henery Hawk,Barnyard Dawg,Sam Sheepdog,Ralph Wolf|Hector the Bulldog,Hubie and Bertie,Penelope Pussycat,Witch Hazel,Beaky Buzzard,Cecil Turtle,Claude Cat,Charlie Dog,Slowpoke Rodriguez,Rocky and Mugsy,Sniffles'],
    ['SpongeBob characters', 'Pop culture', 'From the show or films.',
      'SpongeBob=SpongeBob SquarePants,Patrick=Patrick Star,Squidward,Mr. Krabs=Krabs,Sandy=Sandy Cheeks|Plankton,Gary,Mrs. Puff,Pearl,Karen|Larry the Lobster=Larry,Mermaid Man,Barnacle Boy,Flying Dutchman,Squilliam=Squilliam Fancyson,Bubble Bass,Man Ray,Dirty Bubble,King Neptune=Neptune,Patchy the Pirate=Patchy|Potty the Parrot,Old Man Jenkins,Kevin the Sea Cucumber,Perch Perkins,DoodleBob,Nat Peterson,Harold,Princess Mindy,Dennis'],
    ['Disney villains', 'Pop culture', 'Villain in a Disney or Pixar animated film.',
      'Ursula,Scar,Maleficent,Jafar,Cruella de Vil=Cruella|Hades,Gaston,Captain Hook=Hook,Evil Queen=The Queen,Mother Gothel,Lady Tremaine=Wicked Stepmother,Queen of Hearts,Shere Khan|Frollo,Dr. Facilier=Facilier,Governor Ratcliffe=Ratcliffe,Shan Yu,Yzma,Hans,Syndrome,Lotso,Randall,Prince John,Madam Mim,Medusa,Ratigan,Clayton,Kaa|Chernabog,Horned King,Hopper,Stinky Pete,Charles Muntz,Ernesto de la Cruz,King Candy,Bellwether,Tamatoa,King Magnifico=Magnifico,Edgar,Sykes,McLeach,Stromboli,Honest John,Big Bad Wolf,Pete'],
    ['Muppets', 'Pop culture', 'From The Muppet Show or Muppet films; Sesame Street doesn\'t count.',
      'Kermit=Kermit the Frog,Miss Piggy=Piggy,Fozzie=Fozzie Bear,Gonzo,Animal|Swedish Chef,Statler,Waldorf,Beaker,Dr. Bunsen Honeydew=Bunsen,Rowlf,Scooter,Rizzo=Rizzo the Rat,Sam Eagle=Sam the Eagle|Pepe the King Prawn=Pepe,Camilla the Chicken=Camilla,Dr. Teeth,Floyd Pepper=Floyd,Janice,Zoot,Sweetums,Lew Zealand,Crazy Harry,Robin the Frog=Robin,Walter|Uncle Deadly,Bobo the Bear=Bobo,Beauregard,Marvin Suggs,Link Hogthrob,Dr. Strangepork,Mahna Mahna,Bean Bunny'],
    ['Fictional dogs', 'Pop culture', 'Any dog character; Goofy counts.',
      'Scooby-Doo=Scooby,Snoopy,Clifford=Clifford the Big Red Dog,Pluto,Lassie|Odie,Toto,Brian Griffin=Brian,Goofy,Beethoven,Marley,Lady,Tramp,Bolt,Santa\'s Little Helper,Blue,Courage=Courage the Cowardly Dog|Dug,Gromit,Slinky Dog,Max,Rin Tin Tin,Air Bud=Buddy,Hachi=Hachiko,Nana,Pongo,Perdita,Copper,Astro,Scrappy-Doo=Scrappy,Krypto,Bluey,Bingo,Chase,Marshall,Snowy|Old Yeller,Benji,Fang,Dante,Hooch,Wishbone,Spuds MacKenzie,McGruff,Huckleberry Hound,Droopy,Muttley,Ein,K-9,Mr. Peabody,Sparky'],
    ['Fictional cats', 'Pop culture', 'Any cat character; big cats like lions, tigers and panthers don\'t count.',
      'Garfield,Tom=Tom Cat,Sylvester,Cheshire Cat,Hello Kitty|Puss in Boots,Salem,Felix=Felix the Cat,The Cat in the Hat=Cat in the Hat,Figaro,Lucifer,Marie,Duchess,Thomas O\'Malley=O\'Malley,Snowball,Scratchy|Crookshanks,Mrs. Norris,Pete the Cat,Toulouse,Berlioz,Mr. Bigglesworth,Azrael,Jonesy,Heathcliff,Catbus,Jiji,Luna,Meowth,Stimpy,Mittens|Dinah,Pusheen,Oliver,Mr. Mistoffelees,Grizabella,Macavity,Rum Tum Tugger,Top Cat,Kitty Softpaws,Snowbell,Sassy,Binx=Thackery Binx,Goose,Nyan Cat'],
    ['Fictional bears', 'Pop culture', 'Any bear character; pandas count.',
      'Winnie the Pooh=Pooh,Paddington,Yogi=Yogi Bear,Baloo|Fozzie=Fozzie Bear,Smokey=Smokey Bear,Boo-Boo,Teddy Ruxpin,Lotso,Ted,Po,Little Bear,Corduroy|Grizzly,Panda,Ice Bear,Berenstain Bears,Gentle Ben,Kenai,Koda,Iorek Byrnison=Iorek,Tenderheart Bear,Grumpy Bear,Funshine Bear,Cheer Bear,Rupert=Rupert Bear|Brer Bear,Humphrey,Little John,Barney Bear,Bungle,Pudsey,Fuzzy Wuzzy,Freddy Fazbear'],
    ['Fictional mice', 'Pop culture', 'Any mouse character; rats and Pikachu don\'t count.',
      'Mickey Mouse=Mickey,Minnie Mouse=Minnie,Jerry,Stuart Little=Stuart|Speedy Gonzales=Speedy,Fievel=Fievel Mousekewitz,Mighty Mouse,Pinky,The Brain=Brain,Gus,Jaq,Despereaux,Angelina Ballerina=Angelina|Bernard,Bianca,Basil,Itchy,Danger Mouse,Timothy Q. Mouse=Timothy,Reepicheep,Geronimo Stilton=Geronimo,Mrs. Brisby,Maisy,Chuck E. Cheese,Gadget Hackwrench=Gadget|Monterey Jack,Pixie,Dixie,Algernon,Mr. Jingles,Hunca Munca,Mrs. Tittlemouse,Frederick,Tanya'],
    ['Fictional robots', 'Pop culture', 'Androids and Transformers count; computers like HAL and piloted mechs don\'t.',
      'R2-D2=R2,WALL-E=Wall-E,C-3PO=C3PO,The Terminator=Terminator,Optimus Prime|Baymax,Bender,Rosie,Bumblebee,BB-8,EVE=Eve,Iron Giant=The Iron Giant,Johnny 5=Number 5,Data,Megatron,Ultron,Robby the Robot|Marvin,K-2SO,Vision,Gort,B-9,T-1000,Roz,Astro Boy,Mega Man,Clank,Claptrap,Sonny,Chappie|Ava,Bishop,Ash,Twiki,Tik-Tok,Huey,Dewey,Louie,Mechagodzilla,Voltron'],
    ['Fictional detectives', 'Pop culture', 'Known for solving mysteries; Batman doesn\'t count.',
      'Sherlock Holmes=Sherlock,Nancy Drew,Inspector Gadget,Scooby-Doo=Scooby,Hercule Poirot=Poirot|Columbo,Miss Marple,The Hardy Boys=Hardy Boys,Encyclopedia Brown,Dick Tracy,Ace Ventura,Velma,Magnum P.I.=Magnum,Jessica Fletcher,Benoit Blanc,Inspector Clouseau=Clouseau,Detective Pikachu|Sam Spade,Philip Marlowe,Adrian Monk=Monk,Veronica Mars,Kojak,Dr. Watson=Watson,Shawn Spencer,Nick Charles,Mike Hammer,Lisbeth Salander,Harry Bosch,Jake Peralta,Cam Jansen|Inspector Morse,Father Brown,Lord Peter Wimsey,Nero Wolfe,Mma Ramotswe,Auguste Dupin=Dupin,Detective Conan,Basil of Baker Street'],
    ['Fictional wizards & witches', 'Pop culture', 'Called a wizard, witch, sorcerer or warlock in the story.',
      'Harry Potter,Gandalf,Merlin,Dumbledore,Hermione,Voldemort|Wicked Witch of the West=Elphaba,Glinda,Sabrina,Doctor Strange,Saruman,Scarlet Witch=Wanda,Samantha,Willow,Jafar,Ursula,Snape,Ron Weasley|Rincewind,Howl,Kiki,Prospero,Morgan le Fay=Morgana,Baba Yaga,Winifred Sanderson=Winifred,Mary Sanderson,Sarah Sanderson,Madam Mim,Yen Sid,Grindelwald,Zatanna,Gargamel|Raven,The Wizard of Oz=Oz,Mickey,Shazam,Mumm-Ra,Grand High Witch,Wicked Witch of the East,Mildred Hubble,Hocus Pocus'],
    ['Video game consoles', 'Pop culture', 'Each distinct console counts (PS2 and PS3 are separate).',
      'PlayStation=PS1=PSX,Xbox,Nintendo Switch=Switch,Wii,Game Boy=Gameboy|PlayStation 2=PS2,PlayStation 3=PS3,PlayStation 4=PS4,PlayStation 5=PS5,Xbox 360,Xbox One,Nintendo 64=N64,Super Nintendo=SNES,NES=Nintendo Entertainment System,GameCube,Nintendo DS=DS,Sega Genesis=Genesis,Atari 2600=Atari|Dreamcast,Game Boy Color,Game Boy Advance=GBA,Nintendo 3DS=3DS,Wii U,PSP=PlayStation Portable,PS Vita=Vita,Xbox Series X=Series X,Switch 2=Nintendo Switch 2,Sega Saturn=Saturn,Game Gear,Virtual Boy,Steam Deck|TurboGrafx-16,Neo Geo,Atari Jaguar=Jaguar,Atari Lynx,ColecoVision,Intellivision,Magnavox Odyssey=Odyssey,3DO,Sega CD,Sega Master System=Master System,Ouya,Xbox Series S'],

    ['Card games', 'Games & toys', 'Any game played mainly with cards.',
      'Poker,Uno,Go Fish,Solitaire,War,Blackjack|Crazy Eights,Old Maid,Rummy,Hearts,Spades,Gin Rummy,Slapjack,Spoons,Bridge,Euchre,Speed,Texas Hold\'em|Cribbage,Canasta,Egyptian Ratscrew=Egyptian Rat Screw=ERS,Pinochle,Baccarat,Skip-Bo,Phase 10,Exploding Kittens,Cards Against Humanity,Apples to Apples,Magic: The Gathering=Magic,Pokemon=Pokemon Cards,Yu-Gi-Oh!=Yu-Gi-Oh,Cheat=I Doubt It,Kings Cup,President,Garbage,Concentration=Memory,Snap,Nertz,Spit,Golf|Rook,Durak,Whist,Sheepshead,Pitch,Hand and Foot,Kemps,Mao,Oh Hell,Dutch Blitz,Sushi Go!=Sushi Go,Love Letter,Hanabi,Coup,Fluxx,Monopoly Deal,Five Crowns,Pyramid,FreeCell,Spider Solitaire,Klondike'],
    ['Board games', 'Games & toys', 'Comes with a game board; Jenga, Uno and Connect Four don\'t count.',
      'Monopoly,Clue=Cluedo,Scrabble,Chess,Checkers,Candy Land|Sorry!=Sorry,Battleship,The Game of Life=Life,Risk,Chutes and Ladders=Snakes and Ladders,Trouble,Catan=Settlers of Catan,Backgammon,Mouse Trap,Operation,Stratego,Othello|Ticket to Ride,Pandemic,Carcassonne,Mancala,Parcheesi=Ludo,Aggravation,Chinese Checkers,Go,Pictionary,Trivial Pursuit,Cranium,Mastermind,Sequence,Blokus,Azul,Wingspan|Axis & Allies,Diplomacy,Payday,Masterpiece,Terraforming Mars,Gloomhaven,Labyrinth,Mall Madness,Fireball Island,Shogi'],

    ['NFL teams', 'Sports', 'Current teams; name the team, not just the city.',
      'Cowboys,Patriots,Packers,Chiefs,Steelers|49ers=Niners,Eagles,Giants,Bears,Raiders,Broncos,Seahawks,Dolphins,Jets,Ravens,Bills,Saints,Rams,Vikings,Lions,Buccaneers=Bucs|Jaguars,Titans,Bengals,Browns,Colts,Texans,Chargers,Cardinals,Falcons,Panthers,Commanders'],
    ['NBA teams', 'Sports', 'Current teams; name the team, not just the city.',
      'Lakers,Celtics,Bulls,Warriors,Heat|Knicks,Spurs,Rockets,Mavericks=Mavs,Cavaliers=Cavs,76ers=Sixers,Nets,Suns,Clippers,Bucks,Thunder,Nuggets|Pelicans,Grizzlies,Jazz,Hawks,Hornets,Pistons,Pacers,Magic,Raptors,Kings,Timberwolves=Wolves,Trail Blazers=Blazers,Wizards'],
    ['MLB teams', 'Sports', 'Current teams; name the team, not just the city.',
      'Yankees,Red Sox,Cubs,Dodgers|Mets,Giants,Cardinals,Braves,White Sox,Astros,Phillies,Tigers,Orioles,Blue Jays,Angels,Mariners,Rangers,Royals|Guardians,Rockies,Padres,Brewers,Twins,Reds,Pirates,Marlins,Rays,Diamondbacks=D-backs,Nationals=Nats,Athletics=A\'s'],
    ['Summer Olympic sports', 'Sports', 'On the Paris 2024 or LA 2028 program.',
      'Swimming,Gymnastics,Track and Field=Athletics=Track,Basketball,Soccer=Football|Volleyball,Tennis,Diving,Boxing,Wrestling,Cycling,Rowing,Fencing,Archery,Weightlifting,Golf,Surfing,Skateboarding|Water Polo,Judo,Taekwondo,Handball,Table Tennis=Ping Pong,Badminton,Equestrian,Sailing,Canoeing=Kayaking,Triathlon,Modern Pentathlon,Shooting,Field Hockey=Hockey,Rugby=Rugby Sevens,Sport Climbing=Climbing,Beach Volleyball|Artistic Swimming=Synchronized Swimming,Breaking=Breakdancing,Cricket,Flag Football,Lacrosse,Squash,Baseball,Softball'],
    ['Sports played with a ball', 'Sports', 'The game uses a ball.',
      'Soccer,Basketball,Baseball,Football,Tennis,Golf|Volleyball,Softball,Bowling,Rugby,Kickball,Dodgeball,Ping Pong=Table Tennis,Lacrosse,Handball,Cricket,Pickleball,Racquetball,Squash,Water Polo|Polo,Croquet,Billiards=Pool,Bocce,Four Square,Tetherball,Wiffle Ball,Netball,Field Hockey|Jai Alai,Sepak Takraw,Hurling,Gaelic Football,Australian Rules Football=Aussie Rules,Stickball,Wallyball,Beach Volleyball,Futsal,Korfball,Petanque,Lawn Bowling'],

    ['US presidents', 'History', 'Each person counts once. Use first names for the two Bushes, Adamses, Roosevelts, Johnsons and Harrisons.',
      'George Washington=Washington,Abraham Lincoln=Lincoln=Abe Lincoln,Barack Obama=Obama,Donald Trump=Trump,Joe Biden=Biden|John F. Kennedy=JFK=Kennedy,Ronald Reagan=Reagan,Thomas Jefferson=Jefferson,Bill Clinton=Clinton,George W. Bush,Theodore Roosevelt=Teddy Roosevelt,Franklin D. Roosevelt=FDR=Franklin Roosevelt,Richard Nixon=Nixon,Jimmy Carter=Carter|James K. Polk=James Polk=Polk,William Howard Taft=Taft,Calvin Coolidge=Coolidge,Dwight D. Eisenhower=Eisenhower=Ike,Harry Truman=Truman,Woodrow Wilson=Wilson,John Adams,John Quincy Adams,James Madison=Madison,James Monroe=Monroe,Andrew Jackson=Jackson,Ulysses S. Grant=Grant,Herbert Hoover=Hoover,Gerald Ford=Ford,Lyndon B. Johnson=Lyndon Johnson=LBJ,George H. W. Bush,Andrew Johnson|Martin Van Buren=Van Buren,William Henry Harrison,John Tyler=Tyler,Zachary Taylor=Taylor,Millard Fillmore=Fillmore,Franklin Pierce=Pierce,James Buchanan=Buchanan,Rutherford B. Hayes=Hayes,James Garfield=Garfield,Chester A. Arthur=Chester Arthur=Arthur,Grover Cleveland=Cleveland,Benjamin Harrison,William McKinley=McKinley,Warren G. Harding=Harding'],
    ['Greek gods and goddesses', 'History', 'Titans count; heroes like Hercules don\'t.',
      'Zeus,Poseidon,Hades,Athena,Aphrodite,Apollo|Hera,Ares,Hermes,Artemis,Dionysus,Hephaestus,Demeter,Persephone,Eros,Nike|Hestia,Kronos=Cronus,Gaia,Uranus,Atlas,Prometheus,Rhea,Helios,Selene,Eos,Pan,Hecate,Nemesis,Hypnos,Thanatos,Iris|Nyx,Tyche,Hebe,Morpheus,Oceanus,Themis,Mnemosyne,Hyperion,Asclepius,Aeolus,Triton,Eris,Chaos,Boreas,Phoebe,Tethys,Leto,Psyche'],

    ['Musical instruments', 'Everyday', 'Any instrument; your voice doesn\'t count.',
      'Guitar,Piano,Drums,Violin=Fiddle,Flute,Trumpet|Saxophone=Sax,Cello,Clarinet,Harp,Trombone,Tuba,Banjo,Ukulele,Bass Guitar=Bass,Harmonica,Xylophone,Keyboard,Tambourine,Accordion|Oboe,Bassoon,French Horn,Viola,Double Bass=Upright Bass,Piccolo,Triangle,Cymbals,Bagpipes,Mandolin,Organ,Sitar,Recorder,Kazoo,Bongos,Maracas,Glockenspiel,Synthesizer,Cowbell,Timpani|Harpsichord,Didgeridoo,Steel Drum,Marimba,Theremin,Lute,Conga,Djembe,Pan Flute,Ocarina,Castanets,Washboard,Dulcimer,Zither,Koto,Euphonium,Sousaphone,Bugle'],
    ['Car brands', 'Everyday', 'Current or past car maker.',
      'Toyota,Ford,Honda,Chevrolet=Chevy,BMW,Tesla|Nissan,Jeep,Dodge,Mercedes=Mercedes-Benz,Audi,Volkswagen=VW,Hyundai,Subaru,Kia,Lexus,Mazda,Cadillac,GMC,Ferrari,Porsche,Lamborghini|Volvo,Buick,Lincoln,Chrysler,Acura,Infiniti,Mitsubishi,Land Rover,Jaguar,Mini,Fiat,Alfa Romeo,Maserati,Bentley,Rolls-Royce,Aston Martin,Bugatti,McLaren,Rivian,Genesis,Ram,Pontiac,Saturn,Oldsmobile|Plymouth,Hummer,Mercury,Saab,Scion,Suzuki,Peugeot,Renault,Citroen,Lotus,Isuzu,DeLorean,Studebaker,Koenigsegg,Pagani,Polestar,Lucid,Opel,Skoda,BYD'],
    ['Shoe brands', 'Everyday', 'A brand known mainly for shoes.',
      'Nike,Adidas,Converse,Vans,Crocs|Reebok,Puma,New Balance,Skechers,Birkenstock,Timberland,UGG=Uggs,Dr. Martens=Doc Martens,Asics|Hoka,Brooks,Keds,Fila,Saucony,Clarks,Steve Madden,Air Jordan=Jordan,Allbirds,On=On Running,Merrell,Salomon,Teva,Sperry,Toms,Hush Puppies,Christian Louboutin=Louboutin,Jimmy Choo|Florsheim,Aldo,Nine West,Manolo Blahnik,Stuart Weitzman,Cole Haan,Rockport,Red Wing,Sorel,Heelys,Etnies,K-Swiss,Mizuno,Onitsuka Tiger,Ecco,Chaco,Keen,LA Gear,Airwalk,Stride Rite'],
    ['Airlines', 'Everyday', 'Current or past airline.',
      'Delta,United,American=American Airlines,Southwest|JetBlue,Spirit,Alaska=Alaska Airlines,Frontier,British Airways,Emirates,Lufthansa,Air France,Air Canada,Hawaiian=Hawaiian Airlines|Allegiant,Sun Country,KLM,Qantas,Singapore Airlines,Cathay Pacific,Qatar Airways,Etihad,Virgin Atlantic,Ryanair,EasyJet,Turkish Airlines,Japan Airlines=JAL,Aer Lingus,Korean Air,Aeromexico,Pan Am,TWA|ANA=All Nippon Airways,Iberia,Avianca,LATAM,WestJet,Icelandair,Swiss,Continental,Northwest,US Airways,Virgin America,Breeze,Avelo,Copa,Air India,El Al,Finnair,Norwegian,Volaris'],
    ['Hotel chains', 'Everyday', 'A current hotel or motel brand.',
      'Marriott,Hilton,Holiday Inn,Hampton Inn,Best Western|Motel 6,Hyatt,Sheraton,Comfort Inn,Days Inn,Super 8,Ritz-Carlton=Ritz,Four Seasons,Westin,La Quinta,Embassy Suites,Courtyard|Red Roof Inn,DoubleTree,Holiday Inn Express,Radisson,Ramada,Wyndham,Quality Inn,Fairfield Inn,Residence Inn,Homewood Suites,Hilton Garden Inn,W Hotels,Waldorf Astoria,St. Regis,Kimpton,Omni,Loews|Econo Lodge,Sleep Inn,Candlewood Suites,Extended Stay America,Drury,Mandarin Oriental,Aloft,Renaissance,Crowne Plaza,InterContinental,SpringHill Suites,Travelodge,Howard Johnson,Fairmont,Le Meridien'],
    ['Grocery store chains', 'Everyday', 'Mainly sells groceries; Walmart, Target, Meijer and Costco don\'t count.',
      'Kroger,Publix,Whole Foods,Trader Joe\'s,Aldi,Safeway|Albertsons,H-E-B=HEB,Wegmans,Food Lion,Giant,Stop & Shop,ShopRite,Hy-Vee,Sprouts,Winn-Dixie,Piggly Wiggly,Ralphs,Vons,Harris Teeter,Lidl|The Fresh Market=Fresh Market,Jewel-Osco=Jewel,Market Basket,Price Chopper,Save-A-Lot,Food 4 Less,WinCo,King Soopers,Fry\'s,Smith\'s,Dillons,Giant Eagle,Hannaford,Weis|Ingles,Schnucks,Bashas\',Raley\'s,Stater Bros.,Tops,Acme,Shaw\'s,Lowes Foods,Brookshire\'s,Natural Grocers,Fresh Thyme,Grocery Outlet,A&P,Food City,Cub Foods,Woodman\'s,Festival Foods'],
    ['TV channels', 'Everyday', 'A US TV network or cable channel; streaming services don\'t count.',
      'NBC,CBS,ABC,Fox,ESPN,CNN,HBO|MTV,Nickelodeon=Nick,Disney Channel,Cartoon Network,PBS,HGTV,TLC,Food Network,Comedy Central,Discovery=Discovery Channel,History=History Channel,Bravo,AMC,TNT,TBS,Fox News,MSNBC,The CW=CW|A&E,FX,USA Network=USA,Lifetime,Hallmark Channel=Hallmark,Animal Planet,National Geographic=Nat Geo,Syfy,E!,VH1,BET,CMT,Showtime,Starz,Univision,Telemundo,Travel Channel,Weather Channel|ESPN2,Nick Jr.,Disney Junior,Freeform,Oxygen,IFC,TCM=Turner Classic Movies,CNBC,C-SPAN,QVC,Golf Channel,NFL Network,Paramount Network,OWN,Boomerang,Adult Swim,BBC America,Investigation Discovery=ID,TV Land,Game Show Network=GSN'],
    ['Magazines', 'Everyday', 'A print magazine, current or past.',
      'Time,People,Vogue,Sports Illustrated=SI,National Geographic=Nat Geo|Cosmopolitan=Cosmo,Rolling Stone,Reader\'s Digest,Newsweek,Forbes,GQ,Vanity Fair,Elle,TV Guide,Better Homes and Gardens,Entertainment Weekly=EW,The New Yorker=New Yorker,Seventeen,Us Weekly|Highlights,MAD=Mad Magazine,Popular Mechanics,Popular Science,Wired,Teen Vogue,Glamour,Marie Claire,Harper\'s Bazaar,Men\'s Health,Esquire,Car and Driver,Motor Trend,Field & Stream,Good Housekeeping,Real Simple,Bon Appetit,Southern Living,Smithsonian,The Atlantic,The Economist,Fortune|Scientific American,Ranger Rick,Boys\' Life,Tiger Beat,Golf Digest,Runner\'s World,Spin,Vibe,Billboard,Variety,Ebony,Essence,Life,Parade,Consumer Reports,Architectural Digest,Travel + Leisure,Outdoor Life,Maxim'],
    ['Music genres', 'Everyday', 'A recognized genre of music.',
      'Rock,Pop,Country,Jazz,Hip-Hop,Rap|Blues,R&B,Reggae,Classical,Metal=Heavy Metal,Punk,EDM=Electronic,Disco,Folk,Gospel,Soul,Funk,Techno,Alternative,K-Pop|Ska,Bluegrass,Grunge,Emo,Indie,House,Salsa,Reggaeton,Opera,Swing,Big Band,Dubstep,Trance,Trap,Afrobeat,Bossa Nova,Polka,Zydeco,Doo-Wop,New Wave,Lo-Fi,Ambient|Ragtime,Dixieland,Mariachi,Cumbia,Bachata,Merengue,Calypso,Dancehall,Bhangra,J-Pop,Yacht Rock,Surf Rock,Rockabilly,Psychedelic,Prog Rock,Glam Rock,Death Metal,Industrial,Americana,A Cappella,Barbershop,Chiptune,Drum and Bass,Post-Punk,Pop Punk,Nu Metal'],
    ['Ways to say hello', 'Everyday', 'A real greeting in a language other than English.',
      'Hola,Bonjour,Ciao,Aloha|Konnichiwa,Ni Hao,Namaste,Shalom,Salaam=Salam=As-Salamu Alaykum,Hallo,Guten Tag,Ola,Jambo|Annyeong=Annyeonghaseyo,Sawasdee,Merhaba=Marhaba,Privet,Hej,Hei,Salut,Buongiorno,Buenos Dias,Kia Ora,Sawubona,Ahoj|Dia Duit,Czesc,Szia,Yia Sou=Yassou,Habari,Sat Sri Akal,Xin Chao,Kumusta,Mabuhay,Moin,Servus,Bom Dia,Goedendag,Tere,Labas,Zdravo,Salve,Vanakkam,Konbanwa,Moshi Moshi,Dumela'],
    ['Languages', 'Everyday', 'Any real spoken language, living or dead. Chinese and Mandarin count as the same.',
      'English,Spanish,French,Chinese=Mandarin,German,Japanese|Italian,Russian,Arabic,Portuguese,Korean,Hindi,Latin,Greek,Hebrew,Dutch,Swedish,Polish|Swahili,Tagalog=Filipino,Turkish,Vietnamese,Thai,Cantonese,Persian=Farsi,Urdu,Bengali,Punjabi,Norwegian,Danish,Finnish,Icelandic,Irish=Gaelic,Welsh,Hungarian,Czech,Ukrainian,Romanian,Indonesian,Yiddish,Navajo,Hawaiian,Zulu|Xhosa,Amharic,Somali,Yoruba,Igbo,Hausa,Tamil,Telugu,Marathi,Gujarati,Nepali,Sanskrit,Tibetan,Mongolian,Khmer,Lao,Burmese,Esperanto,Basque,Catalan,Croatian,Serbian,Slovak,Bulgarian,Albanian,Armenian,Georgian,Kurdish,Pashto,Afrikaans,Haitian Creole=Creole,Maori,Samoan,Quechua,Cherokee,Aramaic,Estonian,Latvian,Lithuanian,Maltese'],
    ['Currencies', 'Everyday', 'A current or past national currency; Bitcoin doesn\'t count.',
      'Dollar,Euro,Peso,Yen,Pound|Rupee,Franc,Yuan=Renminbi,Ruble,Won,Lira,Krona=Krone,Real,Rand,Dinar,Shekel,Mark=Deutsche Mark,Drachma|Baht,Dong,Rupiah,Ringgit,Riyal=Rial,Dirham,Zloty,Forint,Koruna,Kuna,Lev,Leu,Hryvnia,Shilling,Escudo,Guilder,Peseta,Schilling,Bolivar,Sol|Tenge,Som,Lari,Dram,Manat,Afghani,Taka,Kyat,Kip,Riel,Tugrik,Rufiyaa,Naira,Cedi,Birr,Kwacha,Kwanza,Pula,Sucre,Colon,Quetzal,Lempira,Cordoba,Balboa,Gourde,Guarani,Boliviano,Florin'],
    ['Units of measurement', 'Everyday', 'A standard unit; "dozen" doesn\'t count.',
      'Inch,Foot=Feet,Mile,Pound,Meter=Metre,Gallon|Yard,Ounce,Gram,Kilogram=Kilo,Liter=Litre,Centimeter,Millimeter,Kilometer,Ton,Cup,Pint,Quart,Teaspoon,Tablespoon,Second,Minute,Hour,Degree,Acre|Fathom,Furlong,Hectare,Watt,Volt,Amp=Ampere,Ohm,Joule,Calorie,Newton,Kelvin,Celsius,Fahrenheit,Hertz,Byte,Megabyte,Gigabyte,Light-Year,Knot,Carat|Stone,League,Cubit,Decibel,Mole,Lumen,Horsepower,Bushel,Peck,Grain,Hand,Nautical Mile,Barrel,Day,Week,Month,Year,Decade,Century,Millisecond,Milligram,Milliliter,Tonne,Parsec,Angstrom,Kilowatt,Terabyte,Pascal'],
    ['Shapes', 'Everyday', '2D or 3D; heart and star count.',
      'Circle,Square,Triangle,Rectangle|Oval,Star,Heart,Diamond,Pentagon,Hexagon,Octagon,Cube,Sphere,Cylinder,Cone,Pyramid|Rhombus,Trapezoid,Parallelogram,Crescent,Ellipse,Prism,Heptagon,Decagon,Nonagon,Kite,Cross,Arrow,Semicircle,Quadrilateral|Polygon,Torus,Tetrahedron,Octahedron,Dodecahedron,Icosahedron,Cuboid,Hemisphere,Trapezium,Spiral,Oblong,Rhomboid,Teardrop,Chevron,Pentagram,Hexagram'],
    ['Keyboard keys', 'Everyday', 'Not letters or numbers; the arrow keys count as one, and so do F1 to F12.',
      'Enter=Return,Shift,Space=Spacebar=Space Bar,Delete,Backspace|Escape=Esc,Tab,Caps Lock,Control=Ctrl,Alt=Option,Command=Cmd,Arrow Keys=Arrows,Windows=Windows Key,Fn=Function|Home,End,Page Up,Page Down,Insert,Print Screen,Num Lock,Scroll Lock,Pause=Break,F Keys=F1=F12=Function Keys|Menu,Power,Eject,Clear,Help'],
    ['Theme parks', 'Everyday', 'A named amusement or theme park.',
      'Disneyland,Disney World=Walt Disney World,Six Flags,Universal Studios=Universal|Cedar Point,Dollywood,Busch Gardens,SeaWorld,Knott\'s Berry Farm=Knotts,Legoland,Magic Kingdom,Epcot,Hersheypark,Kings Island|Kings Dominion,Carowinds,Silver Dollar City,Holiday World,Hollywood Studios,Animal Kingdom,Islands of Adventure,Epic Universe,California Adventure,Kennywood,Knoebels,Lagoon,Worlds of Fun,Canada\'s Wonderland,Coney Island,Six Flags Magic Mountain=Magic Mountain,Six Flags Great Adventure=Great Adventure|Dorney Park,Silverwood,Elitch Gardens,Kentucky Kingdom,Valleyfair,Santa Cruz Beach Boardwalk,Tivoli Gardens=Tivoli,Europa-Park,Efteling,Alton Towers,PortAventura,Tokyo Disneyland,Disneyland Paris,Ocean Park,Sesame Place,Dutch Wonderland,Adventureland,Idlewild,Story Land'],
    ['Dog commands', 'Everyday', 'A command you\'d teach a dog.',
      'Sit,Stay,Come,Fetch,Shake=Paw,Roll Over|Down=Lie Down,Heel,Speak,Play Dead,Beg,Drop It,Leave It,Wait,High Five,Spin|Off,Jump,Crawl,Bang,Go to Bed=Bed=Place,Kennel=Crate,Quiet,Touch,Back Up,Bow,Sit Pretty|Find It,Watch Me=Look,Gentle,Take It,Give,Hold,Let\'s Go,Over,Under,Wave,Kiss,Settle,Catch'],
    ['Hairstyles', 'Everyday', 'A named haircut or hairstyle.',
      'Ponytail,Braid=Braids,Mohawk,Bun,Mullet,Bob|Pigtails,Buzz Cut,Crew Cut,Afro,Dreadlocks=Dreads=Locs,Pixie Cut=Pixie,Cornrows,Bangs,Fade,Perm,Bowl Cut,Beehive,Pompadour,Shag|Undercut,Man Bun,Top Knot,French Braid,Fishtail Braid=Fishtail,Dutch Braid,Space Buns,Bouffant,Mop Top,Flattop,Quiff,Faux Hawk=Fauxhawk,Rattail,Comb-Over,Side Part,Lob,Wolf Cut,The Rachel=Rachel|Feathered,Curtain Bangs,Afro Puffs,Bantu Knots,Box Braids,Twists,Jheri Curl,Chignon,Updo,Ringlets,Victory Rolls,Pageboy,Caesar,Ivy League,Butch,Taper,Liberty Spikes,Frosted Tips'],
  ];

  /* ------------------------------------------------------------ matching */
  const clean = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  function norm(s) {
    let t = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(a|an|the) /, '');
    t = t.replace(/ /g, '');
    if (t.length > 4 && /ies$/.test(t)) t = t.slice(0, -3) + 'y';
    else if (t.length > 4 && /(ches|shes|sses|xes)$/.test(t)) t = t.slice(0, -2);
    else if (t.length > 3 && /s$/.test(t) && !/(ss|us|is)$/.test(t)) t = t.slice(0, -1);
    return t;
  }
  function editDistance(a, b, cap) {
    if (Math.abs(a.length - b.length) > cap) return cap + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  const slackFor = (n) => (n >= 9 ? 2 : n >= 5 ? 1 : 0);

  /* Each category's bank: answers (shown name, tier) and a lookup from every spelling to its answer. */
  const BANKS = CATS.map(([name, group, rule, src]) => {
    const answers = [], lookup = new Map();
    src.split('|').forEach((tierSrc, tier) => tierSrc.split(',').forEach((entry) => {
      const names = entry.split('=').map((s) => s.trim()).filter(Boolean);
      if (!names.length) return;
      const id = answers.length;
      answers.push({ id, name: names[0], tier });
      names.forEach((n) => { const k = norm(n); if (k && !lookup.has(k)) lookup.set(k, id); });
    }));
    return { name, group, rule, answers, lookup };
  });

  /* What an answer is, for matching: {id} when it's in the bank (exactly, or a slip of the keyboard away from
     exactly one spelling), otherwise its normalized spelling. */
  function keyOf(cat, text) {
    const b = BANKS[cat], k = norm(text);
    if (!k) return { k: '', id: null };
    if (b.lookup.has(k)) return { k, id: b.lookup.get(k) };
    const slack = slackFor(k.length);
    if (slack) {
      let hit = null;
      for (const [s, id] of b.lookup) {
        if (Math.abs(s.length - k.length) > slack) continue;
        if (editDistance(s, k, slack) <= slack) { if (hit !== null && hit !== id) return { k, id: null }; hit = id; }
      }
      if (hit !== null) return { k, id: hit };
    }
    return { k, id: null };
  }
  function sameAnswer(a, b) {
    if (!a.k || !b.k) return false;
    if (a.id !== null && b.id !== null) return a.id === b.id;
    if (a.k === b.k) return true;
    const slack = slackFor(Math.min(a.k.length, b.k.length));
    return slack > 0 && editDistance(a.k, b.k, slack) <= slack;
  }

  /* ------------------------------------------------------------ bots */
  const rand = (n, rng) => Math.floor((rng || Math.random)() * n);
  const shuffle = (a, rng) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1, rng); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* A bot's temperament: how much it knows, how long a list it dares to write, and how hard it dodges the obvious. */
  function makeTemper(rng) {
    const r = rng || Math.random;
    const styles = [
      { name: 'cautious', len: [1, 3] },
      { name: 'steady', len: [2, 5] },
      { name: 'bold', len: [4, 7] },
    ];
    const style = styles[rand(styles.length, r)];
    return { know: 0.65 + r() * 0.35, len: style.len, dodge: 0.2 + r() * 0.6, style: style.name, mood: 0 };
  }
  /* The answers a bot writes this round, in the order it thinks of them. Like a person, it writes fewer and
     quirkier answers at a bigger table, and gets more careful after being caught copying (temper.mood). */
  function botList(cat, temper, rng, players) {
    const r = rng || Math.random, b = BANKS[cat], crowd = Math.max(0, (players || 4) - 3);
    const known = b.answers.filter((a) => r() < RULES.tierKnow[a.tier] * temper.know);
    // order of recall: a weighted shuffle, the obvious ones tend to come first
    const keyed = known.map((a) => ({ a, k: Math.pow(r(), 1 / RULES.tierPull[a.tier]) })).sort((x, y) => y.k - x.k).map((x) => x.a);
    const shift = Math.round(crowd * RULES.crowdShrink) - (temper.mood || 0);
    const lo = Math.max(1, temper.len[0] - shift), hi = Math.max(lo, temper.len[1] - shift);
    const want = lo + rand(hi - lo + 1, r);
    const skip = [Math.min(0.97, temper.dodge + RULES.crowdDodge[0] * crowd), Math.min(0.85, temper.dodge * 0.5 + RULES.crowdDodge[1] * crowd), 0, 0];
    const out = [];
    for (const a of keyed) {
      if (out.length >= want) break;
      if (r() < skip[a.tier]) continue;     // "everyone will put that"
      out.push(a.name);
    }
    return out;
  }

  /* ------------------------------------------------------------ the game */
  class Game {
    /* players: [{name, bot}]; opts: {target, secs}; env: {now, rng} for tests */
    constructor(players, opts, env) {
      opts = opts || {}; env = env || {};
      this.now = env.now || (() => Date.now());
      this.rng = env.rng || Math.random;
      this.players = players.map((p) => ({ name: clean(p.name, 20) || 'Player', bot: !!p.bot }));
      this.N = this.players.length;
      const base = RULES.targets[Math.max(RULES.minPlayers, Math.min(RULES.maxPlayers, this.N))];
      this.target = base + ({ quick: -RULES.lengthStep, long: RULES.lengthStep }[opts.length] || 0);
      this.writeMs = [15, 20, 30].includes(+opts.secs) ? +opts.secs * 1000 : RULES.writeMs;
      this.tempers = this.players.map((p) => (p.bot ? makeTemper(this.rng) : null));
      this.scores = this.players.map(() => 0);
      this.history = [];
      this.deck = shuffle(BANKS.map((_, i) => i), this.rng);
      this.round = 0;
      this.startRound();
    }
    startRound() {
      this.round++;
      if (!this.deck.length) this.deck = shuffle(BANKS.map((_, i) => i), this.rng);
      this.cat = this.deck.pop();
      this.phase = 'read';
      this.writeStart = this.now() + RULES.readMs;
      this.writeEnd = this.writeStart + this.writeMs;
      this.lists = this.players.map(() => []);
      this.done = this.players.map(() => false);
      this.result = null;
      // bots decide their lists now and "write" them over the timer
      this.botPlan = this.players.map((p, s) => {
        if (!p.bot) return null;
        const words = botList(this.cat, this.tempers[s], this.rng, this.N);
        const span = this.writeMs - 2500;
        const times = words.map(() => 1500 + this.rng() * span).sort((a, b) => a - b);
        return { words, times, at: 0, doneAt: (times[times.length - 1] || 1500) + 600 + this.rng() * 1500 };
      });
    }
    writing() { return this.phase === 'write'; }
    finishWriting() {
      this.phase = 'reveal';
      this.revealAt = this.now();
      this.score();
    }
    /* Works out the round: which answers matched someone else's, who's a copycat and what everyone scores. */
    score() {
      const cat = this.cat;
      const entries = this.lists.map((list) => list.map((it) => ({ text: it.text, key: keyOf(cat, it.text), struck: !!it.struck, matched: false, inBank: false })));
      entries.forEach((list) => list.forEach((e) => { e.inBank = e.key.id !== null; }));
      const busted = this.players.map(() => false);
      for (let i = 0; i < this.N; i++) for (let j = i + 1; j < this.N; j++) {
        for (const a of entries[i]) {
          if (a.struck) continue;
          for (const b of entries[j]) {
            if (b.struck || !sameAnswer(a.key, b.key)) continue;
            a.matched = b.matched = true;
            busted[i] = busted[j] = true;
          }
        }
      }
      const pts = entries.map((list, s) => (busted[s] ? 0 : list.filter((e) => !e.struck).length));
      this.result = { entries, busted, pts };
    }
    endRound() {
      const r = this.result;
      r.pts.forEach((p, s) => { this.scores[s] += p; });
      // bots that got caught play it safer next round; bots that got away with it push a little
      this.tempers.forEach((tp, s) => { if (tp) tp.mood = Math.max(-2, Math.min(1, (tp.mood || 0) + (r.busted[s] ? -1 : 1))); });
      this.history.push({ round: this.round, cat: BANKS[this.cat].name, pts: r.pts.slice(), busted: r.busted.slice() });
      const top = Math.max(...this.scores);
      const leaders = this.scores.map((v, s) => (v === top ? s : -1)).filter((s) => s >= 0);
      if (top >= this.target && leaders.length === 1) { this.phase = 'end'; this.winner = leaders[0]; return; }
      this.startRound();
    }

    /* ------------------------------------------------------------ the clock (the shared table calls botStep on a timer) */
    botStep() {
      const t = this.now();
      if (this.phase === 'read' && t >= this.writeStart) { this.phase = 'write'; return true; }
      if (this.phase !== 'write') return false;
      let changed = false;
      const el = t - this.writeStart;
      this.botPlan.forEach((plan, s) => {
        if (!plan || this.done[s]) return;
        while (plan.at < plan.words.length && plan.times[plan.at] <= el) { this.lists[s].push({ text: plan.words[plan.at] }); plan.at++; changed = true; }
        if (plan.at >= plan.words.length && el >= plan.doneAt) { this.done[s] = true; changed = true; }
      });
      if (t >= this.writeEnd + RULES.graceMs || this.done.every(Boolean)) {
        this.botPlan.forEach((plan, s) => { if (plan) while (plan.at < plan.words.length) this.lists[s].push({ text: plan.words[plan.at++] }); });
        this.finishWriting();
        return true;
      }
      return changed;
    }
    botDelay() { return 150; }
    idleDelay() { return 150; }
    over() { return false; }   // the clock keeps running at the end so Play again works

    /* ------------------------------------------------------------ actions */
    act(seat, a) {
      a = a || {};
      if (!(seat >= 0 && seat < this.N)) return { ok: false, error: 'You’re not at this table.' };
      const t = this.now();
      switch (a.t) {
        case 'add': {
          if (this.phase === 'read') return { ok: false, error: 'Wait for the timer to start.' };
          if (this.phase !== 'write' || t > this.writeEnd + RULES.graceMs) return { ok: false, error: 'Time’s up. Pens down!' };
          if (this.done[seat]) return { ok: false, error: 'You’ve already locked in your list.' };
          const text = clean(a.text, RULES.maxLen);
          if (!/[a-z0-9]/i.test(text)) return { ok: false, error: 'Write an answer first.' };
          const list = this.lists[seat];
          if (list.length >= RULES.maxAnswers) return { ok: false, error: 'That’s ' + RULES.maxAnswers + ' answers. Brave, but that’s the limit.' };
          const k = keyOf(this.cat, text);
          if (list.some((it) => sameAnswer(keyOf(this.cat, it.text), k))) return { ok: false, error: 'You already wrote that one.' };
          list.push({ text });
          return { ok: true };
        }
        case 'remove': {
          if (this.phase !== 'write' || this.done[seat]) return { ok: false, error: 'Too late to change it now.' };
          const i = a.i | 0, list = this.lists[seat];
          if (i < 0 || i >= list.length) return { ok: false, error: 'Nothing there.' };
          list.splice(i, 1);
          return { ok: true };
        }
        case 'done': {
          if (this.phase !== 'write') return { ok: false, error: 'Not now.' };
          this.done[seat] = true;
          if (this.done.every(Boolean)) this.finishWriting();
          return { ok: true };
        }
        case 'strike': {
          // anyone but the writer can say an answer doesn't fit the category; tap again to put it back
          if (this.phase !== 'reveal') return { ok: false, error: 'You can only challenge answers once the lists are out.' };
          const p = a.p | 0, i = a.i | 0;
          if (p === seat) return { ok: false, error: 'You can’t challenge your own answer.' };
          const it = this.lists[p] && this.lists[p][i];
          if (!it) return { ok: false, error: 'Nothing there.' };
          it.struck = !it.struck;
          this.score();
          return { ok: true };
        }
        case 'next': {
          if (this.phase !== 'reveal') return { ok: false, error: 'Not yet.' };
          if (t - this.revealAt < RULES.revealMinMs) return { ok: false, error: 'Give everyone a second to read the lists.' };
          this.endRound();
          return { ok: true };
        }
        case 'again': {
          if (this.phase !== 'end') return { ok: false, error: 'The game isn’t over yet.' };
          this.scores = this.players.map(() => 0); this.history = []; this.round = 0; this.winner = null;
          this.startRound();
          return { ok: true };
        }
      }
      return { ok: false, error: 'Not allowed.' };
    }

    /* ------------------------------------------------------------ what each seat may see */
    view(seat) {
      const t = this.now(), b = BANKS[this.cat];
      const v = {
        seat, N: this.N, phase: this.phase, round: this.round, target: this.target, writeMs: this.writeMs,
        players: this.players.map((p, s) => ({ name: p.name, bot: p.bot, score: this.scores[s] })),
        card: { name: b.name },
        history: this.history.slice(-8),
      };
      if (this.phase === 'read') v.msToWrite = Math.max(0, this.writeStart - t);
      if (this.phase === 'write') {
        v.msLeft = Math.max(0, this.writeEnd - t);
        v.mine = this.lists[seat].map((it) => it.text);
        v.counts = this.lists.map((l) => l.length);
        v.done = this.done.slice();
      }
      if (this.phase === 'reveal' || this.phase === 'end') {
        const r = this.result;
        if (r) {
          v.reveal = {
            lists: r.entries.map((list) => list.map((e) => ({ text: e.text, matched: e.matched, struck: e.struck, inBank: e.inBank }))),
            busted: r.busted.slice(), pts: r.pts.slice(),
            msToNext: Math.max(0, RULES.revealMinMs - (t - this.revealAt)),
          };
        }
      }
      if (this.phase === 'end') v.winner = this.winner;
      return v;
    }
  }

  const api = { Game, RULES, BANKS, CATS, norm, keyOf, sameAnswer, botList, makeTemper };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Copycat = api;
})(typeof window !== 'undefined' ? window : globalThis);
