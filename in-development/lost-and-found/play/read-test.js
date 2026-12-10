/* Lost & Found — do the bots read details the way a person means them? Each case is a card, a fill a person
   might type, a thing, and whether the detail is true of it. Run: node read-test.js */
const D = require('./engine.js'), B = D.Bot;
const C = (re) => D.CLUES.findIndex((c) => re.test(c));
const T = [
 [/mostly made of/, 'steel', 'hammer', 1], [/mostly made of/, 'cloth', 't-shirt', 1], [/mostly made of/, 'wood', 'smartphone', -1], [/mostly made of/, 'cotton', 'socks', 1], [/mostly made of/, 'metal', 'banana', -1],
 [/find one in a/, 'kitchen', 'spoon', 1], [/find one in a/, 'kitchen', 'lion', -1], [/find one in a/, 'bathroom', 'soap', 1], [/find one in a/, 'restroom', 'toilet', 1], [/find one in a/, 'jungle', 'tiger', 1], [/find one in a/, 'classroom', 'pencil', 1], [/find one in a/, 'garage', 'cupcake', -1], [/find one in a/, 'woods', 'bear', 1],
 [/People use it to/, 'eat soup', 'spoon', 1], [/People use it to/, 'write', 'pen', 1], [/People use it to/, 'writing', 'pencil', 1], [/People use it to/, 'cut things', 'scissors', 1], [/People use it to/, 'clean', 'broom', 1], [/People use it to/, 'travel', 'car', 1], [/People use it to/, 'make music', 'guitar', 1], [/People use it to/, 'write', 'hammer', -1], [/People use it to/, 'stay warm', 'coat', 1],
 [/You can ___ it/, 'eat', 'apple', 1], [/You can ___ it/, 'eat', 'hammer', -1], [/You can ___ it/, 'wear', 'scarf', 1], [/You can ___ it/, 'ride', 'bicycle', 1], [/You can ___ it/, 'throw', 'baseball', 1], [/You can ___ it/, 'drive', 'bus', 1],
 [/^It can ___$/, 'fly', 'eagle', 1], [/^It can ___$/, 'fly', 'cow', -1], [/^It can ___$/, 'swim', 'dolphin', 1], [/^It can ___$/, 'bounce', 'basketball', 1], [/^It can ___$/, 'melt', 'ice cream cone', 1], [/^It can ___$/, 'bite', 'dog', 1],
 [/^It has a ___$/, 'tail', 'cat', 1], [/^It has a ___$/, 'tail', 'chair', -1], [/^It has a ___$/, 'handle', 'frying pan', 1], [/^It has a ___$/, 'screen', 'television', 1], [/^It has a ___$/, 'wheels', 'bicycle', 1], [/^It has a ___$/, 'beak', 'owl', 1],
 [/covered in/, 'fur', 'bear', 1], [/covered in/, 'feathers', 'duck', 1], [/covered in/, 'hair', 'dog', 1], [/covered in/, 'scales', 'fish', 1], [/covered in/, 'fur', 'snake', -1],
 [/bigger than a/, 'dog', 'elephant', 1], [/bigger than a/, 'dog', 'key', -1], [/smaller than a/, 'breadbox', 'ring', 1], [/smaller than a/, 'cat', 'bus', -1], [/bigger than a/, 'person', 'whale', 1], [/fits inside a/, 'pocket', 'key', 1], [/fits inside a/, 'pocket', 'couch', -1], [/heavier than a/, 'brick', 'piano', 1], [/bigger than a/, 'microwave', 'ladybug', -1], [/smaller than a/, 'shoe', 'bed', -1], [/bigger than a/, 'toaster', 'horse', 1],
 [/same color as a/, 'lemon', 'banana', 1], [/same color as a/, 'tomato', 'fire truck', 1], [/same color as a/, 'tomato', 'frog', -1], [/same color as a/, 'sky', 'jeans', 1], [/same color as a/, 'snow', 'swan', 1],
 [/shaped roughly like/, 'ball', 'orange', 1], [/shaped roughly like/, 'ball', 'pencil', -1], [/shaped roughly like/, 'stick', 'pencil', 1], [/shaped roughly like/, 'box', 'package', 1], [/shaped roughly like/, 'circle', 'plate', 1],
 [/buy one at a/, 'grocery store', 'bread', 1], [/buy one at a/, 'supermarket', 'apple', 1], [/buy one at a/, 'pet shop', 'hamster', 1], [/buy one at a/, 'hardware store', 'hammer', 1], [/buy one at a/, 'toy store', 'hammer', -1], [/buy one at a/, 'bakery', 'cupcake', 1],
 [/A ___ uses one every day/, 'chef', 'frying pan', 1], [/A ___ uses one every day/, 'cook', 'knife', 1], [/A ___ uses one every day/, 'student', 'pencil', 1], [/A ___ uses one every day/, 'carpenter', 'hammer', 1], [/A ___ uses one every day/, 'kid', 'backpack', 1], [/A ___ uses one every day/, 'chef', 'hammer', -1], [/A ___ uses one every day/, 'musician', 'guitar', 1],
 [/It's a kind of/, 'animal', 'lion', 1], [/It's a kind of/, 'animal', 'spoon', -1], [/It's a kind of/, 'food', 'pizza', 1], [/It's a kind of/, 'fruit', 'apple', 1], [/It's a kind of/, 'tool', 'wrench', 1], [/It's a kind of/, 'clothing', 'dress', 1], [/It's a kind of/, 'vehicle', 'train', 1], [/It's a kind of/, 'instrument', 'violin', 1], [/It's a kind of/, 'bird', 'penguin', 1], [/It's a kind of/, 'bug', 'ant', 1], [/It's a kind of/, 'toy', 'kite', 1], [/It's a kind of/, 'vegetable', 'carrot', 1], [/It's a kind of/, 'vegetable', 'donut', -1],
 [/touches your/, 'feet', 'socks', 1], [/touches your/, 'head', 'baseball cap', 1], [/touches your/, 'mouth', 'spoon', 1], [/touches your/, 'feet', 'glasses', -1], [/touches your/, 'hands', 'gloves', 1],
 [/It needs/, 'batteries', 'flashlight', 1], [/It needs/, 'electricity', 'television', 1], [/It needs/, 'water', 'cactus', 1], [/It needs/, 'food', 'dog', 1], [/It needs/, 'gas', 'car', 1],
 [/It comes from/, 'a farm', 'cow', 1], [/It comes from/, 'a tree', 'apple', 1], [/It comes from/, 'the ocean', 'whale', 1], [/It comes from/, 'Africa', 'giraffe', 1], [/It comes from/, 'a factory', 'laptop', 1], [/It comes from/, 'the sea', 'crab', 1],
 [/makes a ___ sound/, 'loud', 'drum', 1], [/makes a ___ sound/, 'ringing', 'bell', 1], [/makes a ___ sound/, 'barking', 'dog', 1], [/makes a ___ sound/, 'noisy', 'trumpet', 1],
 [/keep it away from a/, 'baby', 'knife', 1], [/protects you from/, 'rain', 'umbrella', 1], [/protects you from/, 'the cold', 'coat', 1], [/protects you from/, 'the sun', 'sunglasses', 1],
 [/pack it for a/, 'camping trip', 'tent', 1], [/pack it for a/, 'picnic', 'sandwich', 1], [/pack it for a/, 'beach trip', 'sunglasses', 1],
 [/call a/, 'vet', 'dog', 1], [/call a/, 'plumber', 'toilet', 1], [/call a/, 'mechanic', 'car', 1], [/call a/, 'veterinarian', 'cat', 1],
 [/during/, 'winter', 'scarf', 1], [/during/, 'dinner', 'plate', 1], [/during/, 'a game', 'soccer ball', 1], [/gets used most around/, 'bedtime', 'bed', 1],
 [/Rain would ___ it/, 'ruin', 'newspaper', 1], [/A dog would ___ it/, 'chase', 'tennis ball', 1], [/A dog would ___ it/, 'eat', 'hamburger', 1],
 [/usually kept in a/, 'fridge', 'milk', 1], [/usually kept in a/, 'refrigerator', 'cheese', 1], [/usually kept in a/, 'closet', 'coat', 1], [/usually kept in a/, 'toolbox', 'wrench', 1], [/usually kept in a/, 'drawer', 'spoon', 1], [/usually kept in a/, 'cage', 'hamster', 1], [/usually kept in a/, 'fridge', 'hammer', -1],
 [/give one as a ___ gift/, 'birthday', 'teddy bear', 1], [/give one as a ___ gift/, 'wedding', 'ring', 1], [/sold by the/, 'dozen', 'egg', 1], [/sold by the/, 'pound', 'apple', 1], [/sold by the/, 'pair', 'socks', 1],
 [/lots of them at a/, 'zoo', 'giraffe', 1], [/lots of them at a/, 'farm', 'pig', 1], [/lots of them at a/, 'concert', 'guitar', 1], [/lots of them at a/, 'zoo', 'fork and knife', -1],
 [/has ___ inside it/, 'seeds', 'watermelon', 1], [/has ___ inside it/, 'bones', 'dog', 1], [/has ___ inside it/, 'wires', 'laptop', 1], [/has ___ inside it/, 'air', 'balloon', 1],
 [/on one end/, 'handle', 'broom', 1], [/on one end/, 'eraser', 'pencil', 1], [/on one end/, 'tail', 'horse', 1],
 [/moved by/, 'wind', 'kite', 1], [/moved by/, 'wheels', 'car', 1], [/moved by/, 'legs', 'dog', 1], [/moved by/, 'its wings', 'eagle', 1],
 [/popular with/, 'kids', 'teddy bear', 1], [/popular with/, 'children', 'balloon', 1], [/popular with/, 'athletes', 'basketball', 1],
];
function run() {
  let ok = 0, unsure = 0; const miss = [];
  for (const [re, fill, name, want] of T) {
    const c = C(re), t = B.findThing(name); if (c < 0 || !t) throw new Error('bad reading case: ' + re + ' ' + name);
    const s = B.truth(c, fill, t), line = D.CLUES[c].replace('___', fill) + ' [' + name + ']';
    if (s == null) { unsure++; miss.push('?  ' + line); } else if ((s > 0) === (want > 0)) ok++; else miss.push((s > 0 ? '+  ' : '-  ') + line);
  }
  return { ok, unsure, total: T.length, miss };
}
module.exports = run;
if (require.main === module) { const r = run(); console.log(r.ok + '/' + r.total + ' read right, ' + r.unsure + ' unsure'); console.log(r.miss.join('\n')); }
