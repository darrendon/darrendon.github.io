#!/usr/bin/env python3
"""Builds the In Development pages from the data below: python3 in-development/build.py
Writes in-development/index.html and in-development/<slug>/index.html. Edit the copy, specs and
feedback questions here, not in the generated HTML."""
import json, os, html
ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = 'https://darrendon.com'
V = lambda f: __import__('hashlib').md5(open(os.path.join(ROOT, '..', 'assets', 'css', f), 'rb').read()).hexdigest()[:8]
e = html.escape
ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'

GAMES = [
  dict(slug='abducted', title='Abducted', cls='d-abd',
       hook='A social deduction game where everyone knows your team except you. Your card faces out, so the only way to learn your side is to decide who to believe.',
       card='The Town Leader splits the town, a search party secretly Transmits or Jams, and the Lookout sends someone to check out the light. They might come back on the other side.',
       specs=[('Players', '5–12'), ('Time', '15–25 min'), ('Genre', 'Social Deduction')],
       now='Whether players can keep up with who is on which side as people get abducted, and how the game feels with 5 players compared with 12.',
       steps=[('Cards face out', 'Shuffle the 10 Human and 10 Alien cards and deal one face down to each player, who stands it facing out <b>without looking</b>. You can read every card in town except your own. The rest are the deck. Everyone takes a Transmit and a Jam.'),
              ('Split', 'The Town Leader lays the two split cards on the table to cut the town into two parties, as evenly as possible, and not the same way as last round.'),
              ('Vote', 'On three, everyone except the Town Leader holds up 1 or 2 fingers. The party with more votes goes out searching. The Town Leader breaks ties.'),
              ('Signal', 'Each searcher secretly plays <b>Transmit</b> if they think they’re an Alien, or <b>Jam</b> if they think they’re Human. Shuffle and reveal: the majority scores for its team. On a tie, flip the deck’s top card, and its team scores.'),
              ('Check out that light', 'The Lookout points at one searcher. That player looks at their card and the deck’s top card, mixes them face down and stands one without looking. The other goes under the deck. Pass the Town Leader and Lookout cards clockwise.'),
              ('Winning', 'The first team to 5 wins. Everyone looks at their own card: if it shows the winning team, you win. Say anything you like, but never show anyone their own card.')],
       play=dict(url='/games/abducted/play/', modes=[('Learn to play', 'Two coached rounds at a six-player table.'), ('Play against bots', 'Four to eleven bots. They count cards, vote for parties that help their team and send their rivals toward the light.'), ('Host an online table', 'Join with a five-letter code and talk on a call. Bots fill empty seats.')]),
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='By the end, how sure were you of your own team?', type='scale', lo='No idea', hi='Certain'),
           dict(q='How did it feel when someone was sent to check out the light?', type='choice', options=['The best part', 'Fine', 'Confusing']),
           dict(q='As Town Leader, did splitting the town feel like a real decision?', type='choice', options=['Yes', 'Sometimes', 'Not really']),
           dict(q='Did people tell you the truth about your card?', type='choice', options=['Mostly', 'About half the time', 'Rarely']),
           dict(q='How many players, and how did that count feel?', type='text', rows=2),
           dict(q='What would you change?', type='text'),
           dict(q='Would you play it again?', type='choice', options=['Yes', 'Maybe', 'No'])]),
  dict(slug='slipstream', title='Slipstream', cls='d-slip',
       hook='A game of chicken. Race to the cliff edge, and the rider who stops closest without going over wins.',
       card='Everyone picks the same few speed cards in secret. Play one fast and hope nobody else did, or play it safe. Slipstreams can carry you right off the edge.',
       specs=[('Players', '3–6'), ('Time', '15–20 min'), ('Genre', 'Racing · Simultaneous Selection')],
       now='Whether reading what your rivals picked is the fun part, and whether slipstreams make races swing enough without feeling random.',
       steps=[('Pick in secret', 'Everyone has the same six speed cards. Before each race, pick three of them in secret. Each seat starts a different distance from the edge, so everyone can see roughly how far each rider wants to go.'),
              ('Lead a card', 'In turn, lead one of your picked cards and say whether you play it <b>risky</b> or <b>safe</b>. Everyone else who picked the same card must play it too, risky or safe.'),
              ('Caught', 'Safe moves the small number. Risky moves the big number, but only for the last rider to play that card risky. Anyone who went risky before them is caught and moves just 1.'),
              ('The road', 'Land exactly on a boost and move 1 more. Land on a pothole and drop back 2.'),
              ('Slipstream', 'Finish right behind another rider and you slipstream past them to the next open space. Every move can trigger it, and it can carry you over the edge.'),
              ('Closest wins', 'When every card is played, the rider closest to the edge without going over wins the race. First to two race wins takes the game.')],
       play=dict(modes=[('Play against bots', 'Two to five bots, each reading the road its own way.'), ('Host an online table', 'Up to six people, with a five-letter code. Bots fill empty seats.')]),
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='How often could you guess which cards other riders had picked?', type='scale', lo='Never', hi='Almost always'),
           dict(q='Playing a card risky felt…', type='choice', options=['Never worth it', 'About right', 'Always worth it']),
           dict(q='Did slipstreams make races more exciting, or just more random?', type='scale', lo='Just random', hi='More exciting'),
           dict(q='First to two race wins was…', type='choice', options=['Too short', 'About right', 'Too long']),
           dict(q='What moment from the game stuck with you?', type='text'),
           dict(q='What would you change?', type='text'),
           dict(q='Would you play it again?', type='choice', options=['Yes', 'Maybe', 'No'])]),
  dict(slug='day-one', title='Day One', cls='d-day',
       hook='On the world’s first day, young gods carry earth across an empty sea, raising islands and giving gifts to win the sky’s favour before nightfall.',
       card='Gather earth, then carry the stack across the sea, dropping one disc on every space you enter. Drop earth on a rival’s shrine and the sky rewards your generosity.',
       specs=[('Players', '2–5'), ('Time', '30–45 min'), ('Genre', 'Mancala · Area Majority')],
       now='Whether giving offerings to rivals feels like a real choice, and how planning a walk feels before you commit.',
       steps=[('Gather earth', 'Top up the stack under your god to two discs of one land from the shared supply.'),
              ('Walk the sea', 'Carry the whole stack one space at a time, dropping the bottom disc on each space you enter, and never cross your own path.'),
              ('Give offerings', 'A disc that lands on a rival’s shrine grows their island and their mastery, and earns you a point of favour, so give them what they don’t need.'),
              ('Surge', 'Finish on an unclaimed stack that holds the land you gathered and it surges: take its top disc, add one of yours and walk again, once per turn.'),
              ('Raise a shrine', 'Collect the top disc where you stop and claim the space. When all three spaces around a peak hold shrines, whoever has the most there names it for 3 points.'),
              ('Nightfall', 'When a god can’t gather earth, the game ends. Each land pays 10 to its master and 5 to a clear second, plus stars, favour and peaks.')],
       play=dict(modes=[('Play against bots', 'One to four bots.'), ('Host an online table', 'Two to five gods, with a five-letter code. Bots fill empty seats.')]),
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='How easy was it to plan a walk before committing?', type='scale', lo='Guesswork', hi='I could see exactly what would happen'),
           dict(q='How often did giving an offering feel like a real choice rather than something forced?', type='scale', lo='Never', hi='Almost every turn'),
           dict(q='Which scoring felt most important to chase?', type='choice', options=['Mastery', 'Fallen stars', 'Favour', 'Peaks', 'Couldn’t tell']),
           dict(q='How satisfying were surges when they happened?', type='scale', lo='Barely noticed them', hi='Highlight of my turn'),
           dict(q='Did nightfall arrive when you expected it?', type='choice', options=['Saw it coming', 'Somewhat', 'It surprised me']),
           dict(q='How did the game’s length feel?', type='choice', options=['Too short', 'About right', 'A bit long', 'Dragged']),
           dict(q='What was the most confusing moment, and what one change would you make?', type='text')]),
  dict(slug='polar-bear-market', title='Polar Bear Market', cls='d-pbm',
       hook='Every agent you hire is your money, your muscle on the map and your one-shot trick, and each one only gets used one way.',
       card='Pitch for turn order, then place agents on the floes, spend them to hire stronger ones, or use a specialist’s one-shot trick. Three seasons of area majority.',
       specs=[('Players', '2–5'), ('Time', '45–75 min'), ('Genre', 'Bag Building · Area Majority'), ('Board', 'Seven regions around the Midfloe')],
       now='Whether choosing between placing, spending and activating a tile stays a hard choice, and how crowded the board gets at 4–5 players.',
       steps=[('Pitch', 'Everyone plays a card from 1–5 at once. High cards act first, low cards draw bonus tiles, and in the closing round of each season the order flips.'),
              ('Two different actions', 'Place, Hire or Activate, each once a turn, then draw back up to 5.'),
              ('Place or outbid', 'Open offices in regions within reach, or beat a weaker tile anywhere by paying the difference. The covered tile goes back to its owner.'),
              ('Build your bag', 'Spend tiles as money to hire stronger agents and one-shot specialists. The market grows every season.'),
              ('Score each season', 'Spring pays 1st place in each region, Summer the top two, Autumn the top three. Most VP after Autumn wins.')],
       play=dict(modes=[('Play against bots', 'One to four bots, each weighing every option it has.'), ('Host an online table', 'Two to five players, with a five-letter code. Bots fill empty seats.')]),
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='How often was choosing between placing, spending and activating a tile a hard choice?', type='scale', lo='Never', hi='Every turn'),
           dict(q='How did the pitch cards feel?', type='choice', options=['A real puzzle every round', 'Sometimes interesting', 'Mostly obvious']),
           dict(q='Outbidding gives your rival their tile back. Did attacking feel worth it?', type='choice', options=['Usually', 'Sometimes', 'Rarely']),
           dict(q='How easy was it to tell who was winning each region?', type='scale', lo='Very hard', hi='Very easy'),
           dict(q='The game length was…', type='choice', options=['Too short', 'About right', 'Too long']),
           dict(q='Which specialist did you most want to draw, and why?', type='text', rows=2),
           dict(q='What would you change?', type='text')]),
  dict(slug='mr-magpie', title='Mr. Magpie', cls='d-magpie',
       rules='/in-development/mr-magpie/mr-magpie-rules.pdf',
       hook='Mr. Magpie has a nest full of shiny things and a larder to fill before winter. The woodland critters can’t resist a sparkle, so every autumn they trade him their winter acorns for his treasures. He keeps every acorn, win or lose, and whoever is lowest at the first snow has to hand back their finest treasure.',
       card='Beat the top offering or drop out. Mr. Magpie never sends a guest home empty-handed: drop out and he gives you a bauble for every acorn card you brought. Stay in to the end and the treasure is yours.',
       specs=[('Players', '3–5'), ('Time', '20–25 min'), ('Genre', 'Auction · Set Collection')],
       now='Whether the wide spread of acorn cards makes every offering a real choice, whether sticking someone with a treasure they didn’t want happens at the table, and whether rolled-over treasures pile up into a pot worth breaking a late-game standoff for.',
       steps=[('Same stash', 'Every critter starts with the same 13 acorn cards, from 1 up to 20, hidden in hand. You can’t make change, so the card you reach for matters.'),
              ('Mr. Magpie’s treasure', 'Mr. Magpie shows off the top treasure. Starting with whoever won the last treasure, beat the top offering by adding acorn cards, or pass for good. Nobody has to open, and passing without an offering lets you draw from the acorn deck, a hidden 1, 2 or 3, so nobody is ever stuck with nothing to bring. If everyone passes, the treasure stays out and goes with the next one, so the next winner takes both.'),
              ('He keeps every acorn', 'Win or lose, your offering goes face down into his larder. The last critter in wins the treasure, even if nobody else brought anything.'),
              ('Baubles', 'Mr. Magpie never sends a guest home empty-handed. Drop out after offering and, once the auction is over, take one bauble from the row for <b>every acorn card</b> you brought. The smallest offering picks first. The row holds 8 baubles; before each treasure the oldest one leaves and the row is dealt back up. Six kinds each score their own way, and some bite: a lone earring costs you, two glass beads are worse than one until you find a third, and whoever has the fewest bottle caps loses 6.'),
              ('Frosts', 'Four treasures are frosts: everyone brings a secret offering at once. The biggest wins, and everyone else who brought one takes baubles, smallest offering first. Tied for biggest? Nobody wins it, and it waits for the next winner.'),
              ('The first snow', 'The fourth frost ends the game at once. The critter with the fewest acorns left hands their best treasure back to Mr. Magpie, and so does anyone tied with them. Then most points wins.')],
       play=dict(modes=[('Play against bots', 'Two to four bots, each with its own appetite.'), ('Host an online table', 'Three to five critters, with a five-letter code. Bots fill empty seats.')]),
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='Did you stick someone with a treasure they didn’t want, or get stuck yourself?', type='choice', options=['Yes, and it was great', 'Yes, and it felt bad', 'Never happened']),
           dict(q='How often did you have to bring more than you wanted because you couldn’t make the exact amount?', type='scale', lo='Never', hi='All the time'),
           dict(q='When nobody opened and treasures piled up, breaking the standoff felt…', type='choice', options=['Tense in a good way', 'Fine', 'Like dead time']),
           dict(q='As the snow got close, did you know who was lowest on acorns?', type='choice', options=['Always', 'Roughly', 'No idea']),
           dict(q='Which bauble did you chase most?', type='choice', options=['Earrings', 'Berries', 'Buttons', 'Feathers', 'Bottle caps', 'Glass beads', 'None']),
           dict(q='How did the game’s length feel?', type='choice', options=['Too short', 'About right', 'Too long']),
           dict(q='What would you change?', type='text')]),
  dict(slug='knead-to-know', title='Knead to Know', cls='d-knead',
       hook='It’s the night shift at the bakery, and nobody passes on the order tickets. Each decorator starts a cake from their own secret order, then the shift changes and the next decorator keeps going without ever seeing the ticket.',
       card='Start decorating your customer’s order, then hand the cake on at shift change. The next decorators never see the ticket, and the whole crew guesses each order together.',
       specs=[('Players', '3–8'), ('Time', '15–25 min'), ('Genre', 'Party · Drawing · Cooperative'), ('For fans of', 'Telestrations · Bullseye')],
       now='Whether the orders are pitched right (a familiar thing plus a twist, like an ice cream truck or a cowboy boot, so the twist has to survive the relay), whether three decorators per cake is the sweet spot or the whole crew is funnier, and whether the middle decorators steer the guess too hard.',
       steps=[('Take the orders', 'Someone picks an order number from 1 to 6, then everyone takes an order ticket and decorates that order from their own ticket. Flip the tickets for themes: the customer names a theme and you decide what goes on the cake.'),
              ('Decorate', 'Everyone starts at once and pipes their order onto a cake for 5 seconds. One piping bag, no scraping it off.'),
              ('Shift change', 'Every cake passes left. Now you’re finishing someone else’s cake and <b>you never saw the ticket</b>. Keep decorating whatever you think it is. Each cake gets three decorators.'),
              ('The front counter', 'Go through the cakes one at a time. The whole crew agrees on what the customer ordered, while the decorator who took that order stays quiet.'),
              ('Open up', 'Read the ticket. Every order you get right is a happy customer. Play a few nights and try to beat your best.')],
       play=dict(modes=[('Host an online table', 'Three to eight people, each on their own phone or computer, with a five-letter code. Get everyone on a call so you can talk while you guess.')]),
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='How did 5 seconds a shift feel?', type='choice', options=['Too short', 'About right', 'Too long']),
           dict(q='When you inherited a cake, how often could you tell what it was meant to be?', type='scale', lo='Never', hi='Almost always'),
           dict(q='Did the decorators in the middle steer the guess, for better or worse?', type='choice', options=['Helped a lot', 'Mixed', 'Led us astray']),
           dict(q='How hard were the orders to decorate in one shift?', type='scale', lo='Too easy', hi='Too hard'),
           dict(q='Did the night-shift bakery add to the fun?', type='scale', lo='Didn’t notice it', hi='Made the game'),
           dict(q='What was the funniest cake?', type='text', rows=2),
           dict(q='What would you change?', type='text')]),
  dict(slug='copycat', title='Copycat', cls='d-copy',
       hook='A push-your-luck party game about not thinking alike. Write as many answers as you dare, but if any one of them matches someone else’s, you’re both copycats and score nothing.',
       card='A category, 20 seconds and a pen. Every answer is a point, unless someone else wrote it too. Then you’re both copycats.',
       specs=[('Players', '3–8'), ('Time', '10–15 min'), ('Genre', 'Party · Push Your Luck'), ('For fans of', 'Scattergories')],
       now='Whether one match wiping out your whole round feels fair or too harsh at a big table, how many answers people actually dare to write, and which categories have the best mix of answers everyone thinks of and answers that make the table say “oh, good one.”',
       steps=[('Draw a category', 'Flip a card: something with plenty of answers everyone knows, like Dog breeds, Pixar films or Words ending in “ball.”'),
              ('Write', 'Everyone has 20 seconds to write as many answers as they dare.'),
              ('Copycat!', 'Read the lists out. If <b>any one</b> of your answers matches an answer on anyone else’s list, you’re both copycats and score nothing this round.'),
              ('Score', 'If nobody copied you, every answer on your list is a point.'),
              ('Push your luck', 'One more answer is one more point and one more chance to be copied. The obvious answers are dangerous, unless everyone else is avoiding them too.'),
              ('Win', 'The first player to the target wins: 15 points with 3 players, one fewer for each extra player, down to 10 with 8.')],
       play=dict(modes=[('Play against bots', 'Two to seven bot cats. They know the obvious answers, dodge them at a big table and play it safer after getting caught.'), ('Host an online table', 'Three to eight people, each on their own phone, with a five-letter code. Bots fill empty seats.')]),
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='How many answers did you usually dare to write?', type='choice', options=['1–2', '3–4', '5 or more']),
           dict(q='How did getting caught as a copycat feel?', type='choice', options=['Hilarious', 'Fair', 'Too harsh']),
           dict(q='Did writing the obvious answer ever pay off?', type='choice', options=['Yes', 'Once or twice', 'Never']),
           dict(q='How hard were the categories?', type='scale', lo='Too easy', hi='Too hard'),
           dict(q='Any category you loved, or one that should go?', type='text', rows=2),
           dict(q='How many players, and how did that count feel?', type='text', rows=2),
           dict(q='What would you change?', type='text')]),
  dict(slug='lost-and-found', title='Lost & Found', cls='d-lost',
       hook='A customer has lost something, and every detail they give has to be true of something wrong you’ve brought up to the counter. The closer your finds get, the sharper the details.',
       card='Four things sit on the counter. Whatever the customer says about what they lost has to be true of a wrong one, so everything you bring up shapes what they say next.',
       specs=[('Players', '2–8'), ('Time', '15–20 min'), ('Genre', 'Party · Deduction · Cooperative')],
       now='Whether “true of at least one wrong item on the counter” keeps details from getting too specific without boxing the customer in, whether one item always staying keeps the counter moving, whether clerks sorting their own tags feels fair, whether picture cards make the customer’s silence make sense, whether five details is the right length, and which detail cards get played and which sit in the hand.',
       steps=[('Lose something', 'One player steps up as the customer and secretly picks what they lost from a card of six pictures. They know exactly what it looks like, but they can’t say what it’s called. Everyone else works the lost-and-found counter. Take turns being the customer.'),
              ('The counter', 'Four claim tags sit on the counter, each owned by a clerk. The first four come from the back room; after that, clerks write down whatever they think it could be. Everything on the counter has to fit every detail so far, and all four must be different.'),
              ('Give a detail', 'The customer holds five detail cards and plays one each round, filling in its blank: “It’s mostly made of <b>fabric</b>.” It has to be true of what they lost and of <b>at least one wrong item on the counter</b>, so it can never single out the lost item, even once you’ve found it. Nobody checks: that’s on the customer. So the details can only get as specific as your finds are close.'),
              ('Back to the shelf', 'Each clerk decides whether the item on their own tag still fits. What doesn’t goes back on the shelf, and its clerk brings up something new that fits every detail. One item always stays on the counter from round to round. Put the lost item back on the shelf and everyone loses on the spot.'),
              ('Is this yours?', 'After five details, the clerks agree on one thing to hand over. Name the lost item (any fair name for the picture counts) and everyone wins. You can hand something over early, but only once.')],
       play=dict(modes=[('Play against bots', 'One to seven bots. Each round you choose who’s the customer: you or a bot. They know about 5,000 everyday things, so write what you’d write for a person.'), ('Host an online table', 'Two to eight people, each on their own phone or computer, with a five-letter code. Bots fill empty seats. Get everyone on a call so you can talk the counter over.')]),
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='As the customer, how often could you give a detail that was true of something on the counter?', type='scale', lo='Never', hi='Every time'),
           dict(q='Did a detail ever give the lost item away too early?', type='choice', options=['Never', 'Once or twice', 'Often']),
           dict(q='How did five details feel?', type='choice', options=['Too few', 'About right', 'Too many']),
           dict(q='As a clerk, did choosing what to put on the counter feel like a real decision?', type='choice', options=['Yes', 'Sometimes', 'Not really']),
           dict(q='As a clerk, was it ever hard to tell whether your item still fit?', type='choice', options=['Never', 'Sometimes', 'Often']),
           dict(q='Did picking a picture (not a word) make it feel right that the customer can’t just say it?', type='choice', options=['Yes', 'Sort of', 'No']),
           dict(q='Did the lost-and-found counter help the rules make sense?', type='scale', lo='Didn’t notice it', hi='Made it click'),
           dict(q='Which detail card was the best, or the worst?', type='text', rows=2),
           dict(q='What would you change?', type='text')]),
  dict(slug='rad-libs', title='Rad Libs', cls='d-rad',
       hook='A cooperative fill-in-the-blank party game. Everyone writes one word about a secret word without seeing the story it goes into, then the guesser reads the story out loud, saying “BLANK” wherever the secret word goes.',
       card='Write one word about the secret word without seeing the story it fills. The guesser reads the story out loud and says “BLANK” for the secret.',
       specs=[('Players', '3–6'), ('Time', '15–20 min'), ('Genre', 'Party · Word · Cooperative'), ('For fans of', 'Just One')],
       now='Whether writing blind gives the guesser enough to go on, whether knowing the category makes guessing fair without making it easy, whether 3 clues (at 4 players) are enough, and which stories get the biggest laughs.',
       steps=[('Pick a number', 'One player is the guesser and picks a number from 1 to 4 on a word card they can’t see: a person, a place, a thing or a wild card. Everyone else sees the secret word, like <b>volcano</b>.'),
              ('Write blind', 'A story card comes up face down. Its back lists only the blanks, one for each of its five lines: “1 Adjective · 2 Noun · 3 Verb…”. Each writer takes a line and writes one word that points at the secret word. With fewer than five writers, skip line 4, then line 2, and the story still makes sense. With three players, each writer writes two lines.'),
              ('Story time', 'The guesser turns the card over and reads the title, then the story one line at a time, saying “BLANK” wherever the secret word goes: “The BLANK Goes to the Dentist. The BLANK hadn’t been to the dentist in years, and its smile was looking pretty <b>grumpy</b>.”'),
              ('Guess', 'Once the whole story is read, the guesser guesses once. Right is a star.'),
              ('How rad were you?', 'The guesser moves one seat each round. After seven rounds, compare your stars with the scale: 7 is totally rad.')],
       play=dict(modes=[('Play against bots', 'Two to five bots. They write the strongest clue they know, and as the guesser they miss a link now and then, like a person would.'), ('Host an online table', 'Three to six people, each on their own phone or computer, with a five-letter code. Bots fill empty seats. Get everyone on a call so the guesser can read the story out loud.')]),
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='As the guesser, how often did the story give you enough to go on?', type='scale', lo='Never', hi='Every time'),
           dict(q='Knowing it was a person, place, thing or wild card made guessing…', type='choice', options=['Too easy', 'About right', 'Still too hard']),
           dict(q='Writing without seeing the story was…', type='choice', options=['The best part', 'Fine', 'Frustrating']),
           dict(q='How funny were the stories?', type='scale', lo='Not really', hi='Crying laughing'),
           dict(q='Which part of speech was hardest to write?', type='choice', options=['Noun', 'Adjective', 'Verb', 'Adverb']),
           dict(q='Any story that killed, or one that should go?', type='text', rows=2),
           dict(q='How many players, and how did that count feel?', type='text', rows=2),
           dict(q='What would you change?', type='text')]),
  dict(slug='2-jibber-2-jabble', title='2 Jibber 2 Jabble', cls='d-jib',
       hook='The sequel to Jibber Jabble. Instead of spelling a clue one letter at a time, your team builds a question one word at a time.',
       card='One player guesses while everyone else builds a question one word at a time. Every question starts with Who, What, When, Where or Why and ends with “hmm?”',
       specs=[('Genre', 'Party · Word'), ('For fans of', 'Jibber Jabble')],
       now='How hard each kind of word feels, so the five words on a card land at the right difficulty.',
       steps=[('Draw a card', 'One player is the guesser. Everyone else sees the card: five words, one each for Who?, What?, When?, Where? and Why?'),
              ('One word each', 'Going around the table, each player adds one word to the question. A Who question starts with “Who”, a Where question with “Where”, and so on.'),
              ('Hmm?', 'Every question ends with “hmm?” Once someone says it, the guesser answers.'),
              ('Next word', 'Get it right and move on to the next word on the card.')],
       example=('Who: Abraham Lincoln', 'Who is on the penny, hmm?'),
       cards=[[('Who?', 'Robin Hood'), ('What?', 'Hourglass'), ('When?', 'Rush Hour'), ('Where?', 'Laundromat'), ('Why?', 'Bad Luck')],
              [('Who?', 'Sherlock Holmes'), ('What?', 'Boomerang'), ('When?', 'Graduation'), ('Where?', 'Submarine'), ('Why?', 'Boredom')],
              [('Who?', 'Amelia Earhart'), ('What?', 'Toaster'), ('When?', 'Thanksgiving'), ('Where?', 'Bowling Alley'), ('Why?', 'Jealousy')]],
       play=None,
       fb=[dict(q='How much fun was it?', type='scale', lo='Not for me', hi='Loved it'),
           dict(q='Which kind of word was hardest to get your guesser to?', type='choice', options=['Who', 'What', 'When', 'Where', 'Why']),
           dict(q='Which kind of word was easiest?', type='choice', options=['Who', 'What', 'When', 'Where', 'Why']),
           dict(q='Did ending every question with “hmm?” add to the fun?', type='scale', lo='Not really', hi='Loved it'),
           dict(q='Did everyone get a fair share of words in?', type='choice', options=['Yes', 'Mostly', 'No']),
           dict(q='How many players, and how did that count feel?', type='text', rows=2),
           dict(q='Any words that were too hard, too easy, or just great?', type='text'),
           dict(q='What would you change?', type='text')]),
]

def head(title, desc, url, img, body_cls=''):
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{SITE}{img}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{SITE}{url}">
<meta property="og:url" content="{SITE}{url}">
<meta property="og:site_name" content="Darren Don, Board Game Designer">
<meta name="goatcounter" content="darrendon">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/img/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/jost.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="/assets/css/fonts.css?v={V('fonts.css')}">
<link rel="stylesheet" href="/assets/css/site.css?v={V('site.css')}">
<link rel="stylesheet" href="/assets/css/dev.css?v={V('dev.css')}">
</head>
<body{(' class="' + body_cls + '"') if body_cls else ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="site-head">
  <div class="wrap">
    <a class="brand" href="/" aria-label="Darren Don, home">
      <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="3.5" fill="#E18C0A"/><rect x="17" y="1" width="14" height="14" rx="3.5" fill="#898FA9"/><rect x="1" y="17" width="14" height="14" rx="3.5" fill="#949015"/><rect x="17" y="17" width="14" height="14" rx="3.5" fill="#CD9993"/><circle cx="8" cy="8" r="2.4" fill="#fff"/><circle cx="20.5" cy="4.5" r="2" fill="#fff"/><circle cx="27.5" cy="11.5" r="2" fill="#fff"/><circle cx="4.5" cy="20.5" r="1.8" fill="#fff"/><circle cx="8" cy="24" r="1.8" fill="#fff"/><circle cx="11.5" cy="27.5" r="1.8" fill="#fff"/><circle cx="20.5" cy="20.5" r="1.8" fill="#fff"/><circle cx="27.5" cy="20.5" r="1.8" fill="#fff"/><circle cx="20.5" cy="27.5" r="1.8" fill="#fff"/><circle cx="27.5" cy="27.5" r="1.8" fill="#fff"/></svg>
      <div><b>Darren Don</b><span>Board Game Designer</span></div>
    </a>
    <nav class="nav" aria-label="Main">
      <a href="/games/">Games</a>
      <a href="/in-development/" aria-current="page">Playtest</a>
      <a href="/#about">About</a>
      <a href="/contact/">Contact</a>
    </nav>
  </div>
</header>
'''

FOOT = '''
<footer class="site-foot">
  <div class="wrap">
    <span>© 2026 Darren Don · Board Game Designer, Kansas City</span>
    <span><a href="mailto:darren@darrendon.com">darren@darrendon.com</a></span>
  </div>
</footer>
<script src="/assets/js/site.js"></script>
'''

# every game named under "For fans of" links to its BoardGameGeek page
BGG = {'Scattergories': 2381, 'Jibber Jabble': 438964, 'The Resistance': 41114, 'Hanabi': 98778, 'Telestrations': 46213, 'Bullseye': 423989, 'Just One': 254640}
def comps(v): return ' · '.join(f'<a href="https://boardgamegeek.com/boardgame/{BGG[n]}" target="_blank" rel="noopener">{e(n)}</a>' if n in BGG else e(n) for n in v.split(' · '))
def specs_meta(g): return ''.join(f'<li>{e(v)}{" Players" if k == "Players" else ""}</li>' for k, v in g['specs'] if k in ('Players', 'Time', 'Genre'))
def img(g, name, w=None): return f'/in-development/{g["slug"]}/img/{name}{("-" + str(w)) if w else ""}.webp'

def card(g):
    alt = f'{g["title"]} box front.'
    return f'''      <a class="dev-card {g["cls"]}" href="/in-development/{g["slug"]}/">
        <div class="art"><img src="{img(g, 'box-front', 480)}" srcset="{img(g, 'box-front', 480)} 480w, {img(g, 'box-front')} 900w" sizes="(max-width: 420px) calc(100vw - 40px), (max-width: 760px) 45vw, 260px" width="900" height="900" loading="lazy" alt="{e(alt)}"></div>
        <div class="in">
          <span class="tag">{"Play in your browser" if g["play"] else ("Party game" if g["slug"].startswith("2-") else "In development")}</span>
          <h3>{e(g["title"])}</h3>
          <p>{e(g["card"])}</p>
          <ul class="meta">{specs_meta(g)}</ul>
          <span class="go">{"Play and give feedback" if g["play"] else "See the game"} {ARROW}</span>
        </div>
      </a>'''

def build_index():
    out = head('Playtest · Darren Don', 'Games Darren Don is still building: play them in your browser and tell him what you think.', '/in-development/', '/in-development/slipstream/img/scene.webp')
    out += f'''
<main id="main">
  <section class="page-hero wrap dev-hero" aria-labelledby="d-h">
    <p class="label"><a href="/games/" style="color:inherit">Games</a> / Playtest</p>
    <h1 id="d-h">Playtest<span class="dot" style="color:var(--orange)">.</span></h1>
    <p class="lede">Games I’m still building. Most of them are playable in your browser, against bots or with friends at an online table. Each page ends with a few questions, and your answers come straight to me.</p>
  </section>
  <section class="section wrap" style="padding-top:clamp(12px,2vw,24px)" aria-label="Games in development">
    <div class="dev-grid">
{chr(10).join(card(g) for g in GAMES)}
    </div>
  </section>
  <section class="wrap" aria-labelledby="cta-h">
    <div class="band">
      <div>
        <h2 id="cta-h">Want to play one at your table?</h2>
        <p>I can send a print-and-play kit for any of these.</p>
      </div>
      <div class="actions">
        <a class="btn yellow" href="mailto:darren@darrendon.com?subject=Print-and-play%20kit">Request a kit</a>
        <a class="btn" href="/games/">Finished games</a>
      </div>
    </div>
  </section>
</main>
''' + FOOT + '</body>\n</html>\n'
    open(os.path.join(ROOT, 'index.html'), 'w').write(out)

def build_game(g):
    url = f'/in-development/{g["slug"]}/'
    out = head(f'{g["title"]} · Playtest · Darren Don', g['hook'], url, img(g, 'scene'), 'dev ' + g['cls'])
    specs = ''.join(f'<div class="spec"><dt>{e(k)}</dt><dd>{comps(v) if k == "For fans of" else e(v)}</dd></div>' for k, v in g['specs'])
    acts = []
    if g['play']: acts.append('<a class="btn accent" href="#play">Play in your browser</a>')
    acts.append(f'<a class="btn{"" if g["play"] else " accent"}" href="#feedback">Give feedback</a>')
    if g.get('rules'): acts.append(f'<a class="btn" href="{g["rules"]}" download>Rules (PDF)</a>')
    acts.append(f'<a class="btn" href="mailto:darren@darrendon.com?subject={e(g["title"].replace(" ", "%20"))}%20print-and-play%20kit">Request a kit</a>')
    nav = ['<a href="#how">How it plays</a>']
    if g['play'] or g.get('play_soon'): nav.append('<a href="#play">Play</a>')
    nav.append('<a href="#feedback">Feedback</a>')
    out += f'''
<main id="main">
  <div class="wrap crumbs"><a href="/games/">Games</a> / <a href="/in-development/">Playtest</a> / {e(g["title"])}</div>
  <section class="wrap d-hero" aria-labelledby="t">
    <div>
      <span class="tag">In development</span>
      <h1 id="t">{e(g["title"])}</h1>
      <p class="hook">{e(g["hook"])}</p>
      <dl>{specs}</dl>
      <div class="actions">{"".join(acts)}</div>
    </div>
    <figure class="boxart"><img src="{img(g, 'box-front')}" srcset="{img(g, 'box-front', 480)} 480w, {img(g, 'box-front')} 900w" sizes="(max-width: 820px) 300px, 420px" width="900" height="900" fetchpriority="high" alt="{e(g["title"])} box front, by Darren Don."></figure>
  </section>

  <section class="d-sec" id="how" aria-labelledby="how-h">
    <div class="wrap">
      <div class="head"><div><p class="label">How it plays</p><h2 id="how-h">The rules in brief</h2></div></div>
      <ol class="steps">{"".join(f"<li><span class=\"t\">{e(t)}</span>{d}</li>" for t, d in g["steps"])}</ol>'''
    if g.get('example'):
        out += f'\n      <p class="example">{e(g["example"][0])} → <q>{e(g["example"][1])}</q></p>'
    if g.get('cards'):
        out += '\n      <h3 style="margin:28px 0 12px;font-size:20px">Sample cards</h3>\n      <div class="qcards">' + ''.join('<dl class="qcard">' + ''.join(f'<div><dt>{e(k)}</dt><dd>{e(v)}</dd></div>' for k, v in c) + '</dl>' for c in g['cards']) + '</div>'
    out += f'''
      <p class="d-now" style="margin-top:22px"><b>What I’m looking at right now:</b> {e(g["now"])}</p>
    </div>
  </section>
'''
    if g['play']:
        purl = g['play'].get('url') or url + 'play/'   # a build that lives elsewhere on the site
        modes = ''.join(f'<li><span class="t">{e(t)}</span>{e(d)}</li>' for t, d in g['play']['modes'])
        out += f'''
  <section class="d-sec" id="play" aria-labelledby="pl-h">
    <div class="wrap">
      <div class="head"><div><p class="label">Play</p><h2 id="pl-h">Play it now</h2></div><p>Then scroll down and tell me how it went.</p></div>
      <ol class="steps" style="margin-bottom:18px">{modes}</ol>
      <div class="play-frame" id="frame"><iframe src="{purl}" title="{e(g["title"])}, playable in your browser" loading="lazy" allow="fullscreen; clipboard-write"></iframe></div>
      <div class="play-meta">
        <div class="actions"><button class="btn" type="button" id="fs">Full screen</button><a class="btn" href="{purl}" target="_blank" rel="noopener">Open in a new tab</a></div>
      </div>
    </div>
  </section>
'''
    elif g.get('play_soon'):
        out += f'''
  <section class="d-sec" id="play" aria-labelledby="pl-h">
    <div class="wrap">
      <div class="head"><div><p class="label">Play</p><h2 id="pl-h">Play it in your browser</h2></div><p>The browser version is on its way. Until then, I’m happy to send a print-and-play kit.</p></div>
    </div>
  </section>
'''
    fbj = json.dumps(g['fb'], ensure_ascii=False).replace('</', '<\\/')
    others = ''.join(f'<a class="dev-mini {o["cls"]}" href="/in-development/{o["slug"]}/"><img src="{img(o, "scene", 640)}" alt="" loading="lazy" width="640" height="400"><b>{e(o["title"])}</b><span>{" · ".join(v + (" Players" if k == "Players" else "") for k, v in o["specs"] if k in ("Players", "Genre"))}</span></a>' for o in (GAMES[GAMES.index(g) + 1:] + GAMES[:GAMES.index(g)])[:3])
    out += f'''
  <section class="d-sec" id="feedback" aria-labelledby="fb-h">
    <div class="wrap">
      <div class="head"><div><p class="label">Feedback</p><h2 id="fb-h">How did it go?</h2></div><p>{"Played it? " if g["play"] else "Played it at your table? "}Answer whatever you like and send it straight to me. Honest is more useful than nice.</p></div>
      <form class="fb" data-game="{e(g["title"])}"><script type="application/json">{fbj}</script></form>
    </div>
  </section>

  <section class="d-sec" aria-labelledby="more-h">
    <div class="wrap">
      <div class="head"><div><p class="label">Playtest</p><h2 id="more-h">More to playtest</h2></div><a class="btn" href="/in-development/">All of them</a></div>
      <div class="more-dev">{others}</div>
    </div>
  </section>
</main>
''' + FOOT + '''<script src="/assets/js/dev-feedback.js"></script>
<script>
(function(){var f=document.getElementById('frame'),b=document.getElementById('fs');if(!f||!b)return;
b.addEventListener('click',function(){var r=f.requestFullscreen||f.webkitRequestFullscreen;if(r)r.call(f);else location.href=f.querySelector('iframe').src;});})();
</script>
</body>
</html>
'''
    os.makedirs(os.path.join(ROOT, g['slug']), exist_ok=True)
    open(os.path.join(ROOT, g['slug'], 'index.html'), 'w').write(out)

if __name__ == '__main__':
    build_index()
    for g in GAMES: build_game(g)
    print('built', len(GAMES) + 1, 'pages')
