/* The story, one company at a time (historia.md). Each rival company has its own
   wrongdoing and the same man behind it, Hugo Brandt:
     news   what reaches the kitchen as the market share grows (config.js › RIVAL.news),
     intro  the panel before the first floor of its tower,
     memos  what is found on each of the ten floors,
     boss   what Hugo Brandt says as the last floor starts,
     won    the panel after the last floor.
   Past the last company the list starts again, like the names (economy.js › rivalName).
   Every string here is a text to translate (tools/i18n-tests.mjs reads them all), so
   nothing else goes in quotes in this file. */
export const STORY = [
  // MegaBrew Corp.: the additive.
  {
    news: [
      'A customer says the coffee at MegaBrew leaves her ill. She is the third this week.',
      'Hugo Brandt, CEO of MegaBrew, on the radio: nobody is made to drink our coffee. They come back by themselves.',
      'The shareholders of MegaBrew want out before the audit. Brandt and his board have locked themselves in the tower.',
    ],
    intro: 'The shareholders sold, but Hugo Brandt and his board will not let an audit in: it would find the additive. Nobody works in the tower any more: ten floors of robots in suits, and Brandt at the top. Your coffee is the good one, and it is hot: throw it.',
    memos: [
      'Floor 1, reception. A memo on the desk: visitors who ask about the additive are to be shown out.',
      'Floor 2, sales. The targets on the wall: sell more cups, whatever is in them.',
      'Floor 3, marketing. A slogan in review: it only tastes like more.',
      'Floor 4, accounts. The bribes are booked as tasting events.',
      'Floor 5, legal. A folder of complaints from customers who could not stop, every one settled in silence.',
      'Floor 6, purchasing. The beans are the cheapest on the market; the additive hides it.',
      'Floor 7, the lab. The report is clear: the additive does nothing for the taste. It makes people need the next cup. It is stamped: do not share.',
      'Floor 8, compliance. The inspectors were paid. The receipts are still here.',
      'Floor 9, the board. They all signed: keep selling.',
      'Floor 10, the CEO. Hugo Brandt has not slept in years, and he has had far too much coffee.',
    ],
    boss: 'You threw coffee at my staff. Do you know what a robot costs? Less than a barista. That is the whole idea.',
    won: 'The additive is off the shelves and the cafés of MegaBrew pour honest coffee. Brandt got away down the goods lift that Beto came up in. Where he stood there is a dark stain that smells of burnt coffee. Your income is ×{x} for good.',
  },
  // Kolossal Kaffee AG: coffee with no coffee in it.
  {
    news: [
      'A customer brings a cup from Kolossal Kaffee and asks you what it is. You cannot tell either.',
      'Kolossal Kaffee has a new CEO. He looks a lot like Hugo Brandt with a moustache.',
      'A lab tested a bag of Kolossal Kaffee: no coffee found. The shareholders are selling; the board has gone up the tower.',
    ],
    intro: 'Kolossal Kaffee sells husks, barley and brown dye as pure arabica, and its new CEO is Hugo Brandt with a moustache. Ten floors of robots again, and he has had more coffee since the last time.',
    memos: [
      'Floor 1, reception. The sign says pure arabica. The small print under it says: in spirit.',
      'Floor 2, sales. The script for complaints: tell them that is how real coffee tastes.',
      'Floor 3, marketing. The poster of the farm is a stock photo. The farm is a car park.',
      'Floor 4, accounts. Not one invoice for coffee beans all year.',
      'Floor 5, legal. They are registering the word coffee as a brand, so that it need not be a crop.',
      'Floor 6, purchasing. The orders: barley, husks, brown dye.',
      'Floor 7, the lab. The recipe on the board has no coffee in it. Someone wrote: add smell.',
      'Floor 8, compliance. The quality seal is printed in the basement.',
      'Floor 9, the board. The minutes: nobody here drinks it.',
      'Floor 10, the CEO. Hugo Brandt, with a moustache now. His cup is the only real coffee in the building.',
    ],
    boss: 'We have not met. I am new here. Stop looking at the moustache.',
    won: 'The cafés of Kolossal Kaffee serve coffee made of coffee. The moustache stayed on the floor; Brandt did not. The same dark stain, the same smell of burnt coffee. Your income is ×{x} for good.',
  },
  // Grupo Tueste Negro: the growers.
  {
    news: [
      'A grower at your door: Grupo Tueste Negro took her harvest and says she still owes them.',
      'Grupo Tueste Negro presents its founder, Don Hugo. He wears a hat. It is Brandt.',
      'Growers are marching on Grupo Tueste Negro. Its shareholders are selling; Don Hugo has gone up the tower.',
    ],
    intro: 'Grupo Tueste Negro takes harvests and pays in debts, then roasts the beans black so that nobody can tell. Don Hugo is Brandt in a hat. Ten floors of robots, and he is faster than ever.',
    memos: [
      'Floor 1, reception. Photos of smiling growers. None of them was asked.',
      'Floor 2, sales. The label says fair trade. Fair is the name of the brand.',
      'Floor 3, marketing. A campaign in review: every bean has a story. The stories are written here.',
      'Floor 4, accounts. Each year every grower owes the company more than the harvest pays.',
      'Floor 5, legal. The contracts are forty pages long, and the growers get one day to sign.',
      'Floor 6, purchasing. The price paid for a sack has not changed in twenty years.',
      'Floor 7, the roastery. Mouldy beans go in; everything comes out black, so nobody can tell.',
      'Floor 8, compliance. The inspector of the farms has never left this floor.',
      'Floor 9, the board. A map of the farms to take next, with pins in it.',
      'Floor 10, the CEO. Hugo Brandt, in a hat now. The good harvest he drinks himself.',
    ],
    boss: 'Don Hugo does not run. Don Hugo walks very fast.',
    won: 'The farms go back to their growers, and Grupo Tueste Negro pays for what it roasts. The hat is yours; Brandt is gone again. He left the stain, and he had not touched his cup. Your income is ×{x} for good.',
  },
  // Bean Empire Ltd.: the owner of the other three.
  {
    news: [
      'The papers you took from three towers all carry one stamp: Bean Empire Ltd.',
      'Hugo Brandt, on every screen: Bean Empire is coffee. Without me you will all drink tea.',
      'The shareholders of Bean Empire are selling everything. Brandt has no company left to run to, only his tower.',
    ],
    intro: 'Bean Empire owned the other three all along, and its CEO is Hugo Brandt with no disguise. He has nowhere left to run and he has not stopped drinking coffee. Ten floors. Finish it.',
    memos: [
      'Floor 1, reception. Three logos in the bin: MegaBrew, Kolossal Kaffee, Tueste Negro.',
      'Floor 2, sales. One price list for the three companies, and one hand that signed it.',
      'Floor 3, marketing. Drafts for the next brand. All of them are the same company.',
      'Floor 4, accounts. The fines of the three companies were paid from one account.',
      'Floor 5, legal. A folder for each company you bought, and a thicker one about you.',
      'Floor 6, purchasing. An order for your beans, cancelled: they cost what coffee costs.',
      'Floor 7, the lab. They tried to copy your coffee. The note says: it cannot be done cheaply.',
      'Floor 8, compliance. A list of inspectors, and what each one costs.',
      'Floor 9, the board. Empty chairs. They have all resigned by letter.',
      'Floor 10, the CEO. Hugo Brandt, no disguise. He has not slept since the first tower.',
    ],
    boss: 'No more towers. No more names. Only me, and I have had forty cups.',
    won: 'Bean Empire is yours. There is nobody to take to court: Hugo Brandt died eight years ago, and the machine in his chair went on signing. The file went to the shareholders, who are people. The plant is dark, the sea is clearing and every café in the city pours honest coffee. Your income is ×{x} for good.',
  },
];

// The story of the company a save is on.
export const tale = (level) => STORY[level % STORY.length];

/* The scenes: short talks in 2D over the kitchen (dialogue.js draws them, cafe.js starts them).
   A scene is who speaks, a title for the list in the shop, and its lines: each line is a face
   and a text, and a NOTE is a line that nobody says. A scene may end in `replies` to pick from,
   with the lines that answer each one in `after`; `quiet` is the reply that stands for saying
   nothing (1 for the first), which is also what skipping the scene picks.
     opening  a new game: the owner before you sells the bar (after the film of idle/world.js),
     envoy    with the third café, a man sent by Hugo Brandt sits down in the room,
     calls    Hugo Brandt on the phone of the bar, one call for each company (cafe.js › phone).
   Only texts go in quotes inside SCENES, as in STORY: the test reads them all. */
export const ANSELMO = 'anselmo', BRANDT = 'brandt', ENVOY = 'envoy';
export const CALM = 'calm', WORRIED = 'worried', ANGRY = 'angry', NOTE = 'note';
const MOUSTACHE = 'moustache', HAT = 'hat';
const BETO = 'beto', TOMAS = 'tomas', ROSA = 'rosa';
const LUCHO = 'lucho', CARMEN = 'carmen';
// The sound a scene opens with (kitchen/sound.js › STORY).
const DOOR = 'door', SCREEN = 'screen', PIN = 'pin', PAPER = 'paper', STING = 'sting';
export const SCENES = {
  opening: {
    who: ANSELMO,
    title: 'Don Anselmo sells the bar',
    lines: [
      [CALM, 'So it is you. Come in. Mind the dust: nobody has swept in two years.'],
      [CALM, 'Thirty years I opened this door. The sea was already there, before the first cup.'],
      [WORRIED, 'Then the chain put a robot on every corner. And then the pandemic: the chairs went up on the tables and stayed there.'],
      [WORRIED, 'I tried to open again. My suppliers stopped answering. The door filled up with reviews from people who had never come in.'],
      [NOTE, 'On the bar, a letter with one stamp: MegaBrew Corp. An offer to buy. It was never answered.'],
      [CALM, 'To them I would not sell. To a barista they put out on the street for a machine, yes.'],
      [CALM, 'My people had to go and find a living. If this place wakes up, they will see the lights.'],
      [CALM, 'I am selling you everything, and with it I leave you all my dreams. Clear it up little by little: it comes back.'],
      [WORRIED, 'One more thing. When they call to buy you out, and they will call, you do not owe them an answer.'],
    ],
  },
  // The third café: Hugo Brandt sends somebody to sit down in it.
  // The café's people come back one by one, as it comes back to life (idle/world.js › FILMS.arrive).
  tomas: {
    who: TOMAS, title: 'A bicycle stops at the door',
    lines: [
      [NOTE, 'A delivery rider brakes outside, one foot on the kerb. He looks at the lights for a long moment.'],
      [CALM, 'It is open. It is really open. I waited these tables for six years.'],
      [WORRIED, 'Now I carry their cups up and down the hill. Forty a day. I do not drink it: I have seen the ones who do.'],
      [CALM, 'If you need hands, mine know where everything is. I will leave the bicycle outside.'],
    ],
  },
  betoBack: {
    who: BETO, title: 'Somebody at the door',
    lines: [
      [NOTE, 'A man in a worn cap comes in without quite looking at anything. He goes to the storeroom door as if it were his.'],
      [CALM, 'The sacks are in the wrong order. No matter. I will see to it.'],
      [NOTE, 'He does not say his name. He does not ask for anything.'],
    ],
  },
  rosa: {
    who: ROSA, title: 'A barista asks for work',
    lines: [
      [CALM, 'They say you make it by hand here. Is that true? Show me your hands. Good.'],
      [WORRIED, 'Three years I ran a MegaBrew counter. Then they sent a machine and I trained it. That was my last week.'],
      [WORRIED, 'I know what the machine puts in each cup. Two pumps of something. Nobody ever told me what.'],
      [CALM, 'Give me the bar. I have not pulled a real shot in a long time.'],
    ],
  },
  // Eight cafés: the tower sends for the player. Nobody in the lobby; a screen in the meeting room.
  summons: {
    who: BRANDT, title: 'The meeting room, floor 10',
    lines: [
      [NOTE, 'The screen comes on. A man in a grey suit, sitting very straight. He does not blink.'],
      [CALM, 'Good evening. Thank you for coming. Thank you for coming.'],
      [CALM, 'Eight cafés. Nobody in this city has done that since we arrived. We have measured it.'],
      [CALM, 'Mr. Vidal told you his offer was the last one. Mr. Vidal is often wrong.'],
      [CALM, 'I propose an alliance. Your name stays on the door. We supply the coffee, the machines and the hours.'],
      [CALM, 'Your income doubles from the first day. It is a good contract. It is the only one we offer.'],
      [NOTE, 'A sheet of paper slides out of a slot in the table. There is a pen beside it.'],
    ],
    replies: ['Sign. It cannot be undone', 'Refuse'], quiet: 2,
    after: [
      [[CALM, 'Correct. A contract with us is not broken. You will see that it does not need to be.'], [NOTE, 'The screen goes dark before you have put the pen down.']],
      [[CALM, 'I see.'],
        [CALM, 'The closed cafés you drove past. The ones with the shutters down. Each of their owners sat in that chair.'],
        [CALM, 'I know your suppliers. I know your landlord. I know who inspects the kitchens of this city. Good evening.'],
        [NOTE, 'The lift is already open when you turn round.']],
    ],
  },
  // The contract, signed: what it takes away, one thing at a time (cafe.js › pactStep).
  pact: [
    { who: TOMAS, sfx: DOOR, title: 'A crate at the door', lines: [
      [WORRIED, 'The money doubled, like they said. And this came with it. A machine that carries cups.'],
      [WORRIED, 'It does not greet anybody. It does not drop anything. There was a letter too, with my name on it.'],
      [CALM, 'The apron is on its hook. My bicycle is outside. Do not call me.'],
    ] },
    { who: ROSA, sfx: DOOR, title: 'Two more crates', lines: [
      [WORRIED, 'One machine for the bar. I watched it pull a shot. Then two pumps of something. I counted, the way I used to.'],
      [CALM, 'My keys are on the counter. I trained one of those once. I will not do it twice.'],
      [NOTE, 'The other crate was for the storeroom. It is empty already. The sacks are in perfect order.'],
    ] },
    { who: CARMEN, title: 'An empty stool', lines: [
      [WORRIED, 'Lucho does not come in any more. Anselmo came by yesterday. He did not come in.'],
      [WORRIED, 'They queue before you open now. Look at their hands until the first cup. I taught half of them to read.'],
      [CALM, 'I will cross the street from now on. Look out of your window, when you have a moment.'],
    ] },
  ],
  replaced: {
    title: 'Every screen in the café', sfx: SCREEN,
    lines: [
      [NOTE, 'Every screen in the café shows the same line: "Mr. Brandt will see you at the tower. Now."'],
      [NOTE, 'The car is already outside. Nobody is driving it.'],
    ],
  },
  // Floor 7 of the first tower was a laboratory: what the additive is (idle/world.js › FILMS.lab).
  lab: {
    who: ROSA, title: 'Rosa, at the bar',
    lines: [
      [WORRIED, 'Two pumps in every cup. Three years I watched it go in.'],
      [CALM, 'It wears off. Twelve days, the notes say. Twelve bad days.'],
      [CALM, 'Somebody has to be open when they come looking for a real coffee.'],
    ],
  },
  // The contract refused: the file begins (cafe.js), and its parts come one by one.
  file: {
    who: BETO, title: 'Beto, at the kitchen door', sfx: PIN,
    lines: [
      [CALM, 'You said no to him. Good. Now he stops being polite.'],
      [CALM, 'Everything they do to us leaves something behind. A false review, a cut invoice, the card of an inspector. Keep it. All of it.'],
      [CALM, 'I have put a cork board by the storeroom. When it is full, I know who will print it.'],
      [NOTE, 'The file: in the shop, with the rival.'],
    ],
  },
  carmenList: {
    who: CARMEN, title: 'Doña Carmen, at her table', sfx: PAPER,
    lines: [
      [CALM, 'They say you are keeping a file. Then this is yours.'],
      [NOTE, 'A school notebook. Forty-one names in the hand of a teacher: who cannot sleep, who cannot stop, since when.'],
      [WORRIED, 'I taught half of them to read. Put it where it will be seen.'],
    ],
  },
  betoCount: {
    who: BETO, title: 'Beto, in the storeroom', sfx: PIN,
    lines: [
      [CALM, 'Sacks. I count sacks. It is what I do.'],
      [CALM, 'A chain their size roasts so many a week. Their plant takes in three times that. Something else goes into those cups, and it comes by the tonne.'],
      [NOTE, 'He pins a sheet of figures to the board. Every column adds up.'],
    ],
  },
  vidalBack: {
    who: ENVOY, title: 'Mr. Vidal, without his briefcase', sfx: PAPER,
    lines: [
      [WORRIED, 'Do not get up. I am not here. I was never here.'],
      [WORRIED, 'My wife queues at one of ours before it opens. I told her not to drink it. She cannot stop now.'],
      [WORRIED, 'Nine years I have worked for Mr. Brandt. I have never been in a room with him. Nobody has. Only the screen.'],
      [WORRIED, 'These are the purchase orders for the additive. And the complaints they paid to close. My signature is on half of them.'],
      [NOTE, 'He leaves an envelope under the saucer and goes without finishing his cup.'],
    ],
  },
  scandal: {
    who: ROSA, title: 'The television in the room', sfx: STING,
    lines: [
      [NOTE, 'The match is cut short. A journalist is holding up a school notebook.'],
      [NOTE, '"Forty-one names from one street. Purchase orders for a compound that is not coffee. Sacks that do not add up."'],
      [WORRIED, 'They will queue at MegaBrew tomorrow all the same. They cannot help it.'],
      [CALM, 'But the people who own it can read. And they can be taken to court. By tonight they will want out.'],
      [CALM, 'Nobody serious will buy that. We will. Everybody they sent home, with you in front.'],
      [NOTE, 'The company can be bought now: in the shop.'],
    ],
  },
  // The shutters of the room are opened for the first time (idle/world.js › the window).
  window: {
    who: BETO,
    title: 'The window on the shore',
    lines: [
      [NOTE, 'Beto has come out of the storeroom. He looks at the open window for a while.'],
      [CALM, 'Don Anselmo shut it the year that plant went up. He said the view put people off their coffee.'],
      [CALM, 'That is not their tower. That is where they make it.'],
      [WORRIED, 'My old man fished off that beach. The nets come up brown now.'],
      [CALM, 'Anyway. The sacks will not count themselves.'],
    ],
  },
  envoy: {
    who: ENVOY,
    title: 'A visit from the tower',
    lines: [
      [NOTE, 'A man in a dark suit sits down without a look at the menu. He asks for the owner.'],
      [CALM, 'Three cafés. Mr. Brandt noticed. He notices everything, and he sent me to say: well done.'],
      [CALM, 'He also sent an offer. It is a generous one. It is the last one.'],
      [ANGRY, 'Cafés are fragile things. A supplier forgets you. An inspector remembers you. A window breaks in the night.'],
      [CALM, 'Think about it. No coffee for me, thank you. I know what goes into ours.'],
    ],
    replies: ['This café is not for sale', 'I will think about it'], quiet: 2,
    after: [
      [[ANGRY, 'He will like that. He keeps a list of the people who say it.'], [NOTE, 'The two tables by the wall heard you. By tonight the street has too.']],
      [[CALM, 'Do. He is patient. Up to a point.'], [NOTE, 'He leaves a card under the sugar bowl. For a while, nobody bothers you.']],
    ],
  },
  // The cheap beans (config.js › BEANS): the offer, and the day somebody notices.
  beans: {
    who: BETO, title: 'Beto, with an invoice', sfx: PAPER,
    lines: [
      [WORRIED, 'A lorry I do not know. Forty sacks, half the price of ours. No farm on the label.'],
      [CALM, 'The driver says it is a gift for a growing chain. I have never seen a gift with an invoice.'],
      [WORRIED, 'We would earn more. I will put them where you say. I only carry them.'],
    ],
    replies: ['Take them in: stations earn a quarter more', 'Send them back'], quiet: 2,
    after: [
      [[WORRIED, 'As you say. I will put them at the back. I am not going to count these.']],
      [[CALM, 'Good. I had not switched the lorry off.'], [NOTE, 'Word gets round that you sent them back.']],
    ],
  },
  beansNoticed: {
    who: CARMEN, title: 'Doña Carmen, without her cup', sfx: DOOR,
    lines: [
      [WORRIED, 'I did not finish it. It tastes of nothing, and I wanted another one straight away.'],
      [WORRIED, 'I know that feeling. I have a notebook full of it.'],
      [CALM, 'I am not asking what is in your storeroom. I am asking whether you know.'],
    ],
    replies: ['Throw every sack away', 'Say it is only this month'], quiet: 2,
    after: [
      [[CALM, 'Then I will have that coffee now. The other one.'], [NOTE, 'Beto carries the sacks out by himself. He whistles.']],
      [[WORRIED, 'They said that too, the first month.'], [NOTE, 'You can still throw them away: in the shop.']],
    ],
  },
  // The blind tasting: it is asked for in the shop, with the rival.
  duel: {
    who: BRANDT, dark: true, title: 'A tasting, live',
    lines: [
      [CALM, 'A blind tasting. Your cup and mine, on every screen in the city. How generous of you to ask.'],
      [CALM, 'Three cups, one after another. Mine are always the same. Can you say that of yours?'],
      [NOTE, 'Three perfect orders in a row, with no mistakes and the whole tip.'],
    ],
  },
  calls: [
    // MegaBrew Corp.: a kind offer.
    {
      who: BRANDT, dark: true,
      title: 'A call from MegaBrew',
      lines: [
        [CALM, 'Hugo Brandt, MegaBrew. I hear the old man sold. A pity: I was about to be generous with him.'],
        [CALM, 'I will be generous with you instead. Name a price for the bar. You may keep the apron.'],
      ],
      replies: ['Tell him no', 'Say nothing'], quiet: 2,
      after: [
        [[ANGRY, 'No. People tell me that once.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Quiet. The old man taught you that. It will not last.'], [NOTE, 'He hangs up.']],
      ],
    },
    // Kolossal Kaffee AG: somebody else, with the same voice.
    {
      who: BRANDT, dark: true, guise: MOUSTACHE,
      title: 'A call from Kolossal Kaffee',
      lines: [
        [CALM, 'Good evening. I am the new CEO of Kolossal Kaffee. We have never spoken.'],
        [CALM, 'I admire small businesses. I collect them. Shall we say a price?'],
      ],
      replies: ['Tell him no', 'Say nothing'], quiet: 2,
      after: [
        [[ANGRY, 'A no. How familiar. From what I am told, of course.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Silence. How familiar. From what I am told, of course.'], [NOTE, 'He hangs up.']],
      ],
    },
    // Grupo Tueste Negro: no offer, only what he knows.
    {
      who: BRANDT, dark: true, guise: HAT,
      title: 'A call from Grupo Tueste Negro',
      lines: [
        [CALM, 'Don Hugo speaking. I am not offering anything this time.'],
        [CALM, 'You open at dawn. You grind by hand. Your supplier takes the north road. The drawer of your till sticks.'],
        [ANGRY, 'I only wanted you to know that I know.'],
      ],
      replies: ['Tell him you know about him too', 'Say nothing'], quiet: 2,
      after: [
        [[ANGRY, 'Then we understand each other. Sleep well. I never do.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Good. Listen, then. Sleep well. I never do.'], [NOTE, 'He hangs up.']],
      ],
    },
    // Bean Empire Ltd.: he does not speak.
    {
      who: BRANDT, dark: true,
      title: 'A call from Bean Empire',
      lines: [
        [NOTE, 'Nobody speaks. Somebody is drinking, slowly, close to the phone.'],
        [NOTE, 'A cup is set down. Another one is poured.'],
      ],
      replies: ['Say his name', 'Hang up'], quiet: 2,
      after: [
        [[ANGRY, 'Ten floors. Come up and say it to my face.'], [NOTE, 'He hangs up.']],
        [[NOTE, 'The phone rings once more as you put it down. Then it stops.']],
      ],
    },
  ],
};

/* Beto, the first time each kind of sabotage comes (config.js › SABOTAGES): what it is and
   how it is answered. After that he only warns, in one line by the coins (cafe.js).
   Only texts go in quotes inside BETO_SAYS. */
// Beto on the infiltrators, once, when they can start to come (cafe.js).
export const GUEST_SAYS = {
  spy: {
    who: BETO, title: 'Beto: not everybody in the queue is a person',
    lines: [
      [WORRIED, 'Listen. They are sending robots to queue here. They order, they watch, they go back and tell.'],
      [CALM, 'You can tell them. They do not blink. They ask for the coffee in millilitres. They hold the exact coins before you say the price.'],
      [CALM, 'Anybody can have one odd habit. Two odd things, and it is not a person: look with V, turn it away with N, and I keep the proof.'],
      [WORRIED, 'Serve one, and the rival gets ahead. Turn away a real customer, and the street hears of it.'],
    ],
  },
};

// Beto in the storeroom, when the player goes and talks to him: the first time, then one of `again`.
export const BETO_HELLO = {
  first: {
    who: BETO, title: 'Beto, in the storeroom',
    lines: [
      [CALM, 'Oh. Hello. I am Beto. I am here to help you.'],
      [CALM, 'I carry the sacks. I count them. Some days I count them twice.'],
      [WORRIED, 'If something does not arrive, tell me. I know people. Well. I know lorries.'],
    ],
  },
  again: [
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'Still here. Still counting.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'The sacks are fine. I asked them.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[WORRIED, 'Somebody moved my stool. It was me. I remember now.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'Do you need a sack? I have sacks.']] },
  ],
};
// The regulars (idle/world.js): each has a first talk, and then one line at a time that goes
// with the water. `dirty`: the rival holds most of the market; `mid`; `clean`: the player does;
// `won`: the rival is bought and its plant stands still.
const one = (who, title, face, text) => ({ who, title, lines: [[face, text]] });
export const REGULARS = {
  lucho: {
    first: {
      who: LUCHO, title: 'Don Lucho, at the bar',
      lines: [
        [CALM, 'Black, no sugar. Anselmo knew. You will learn.'],
        [CALM, 'Forty years on a boat under this cliff. Sole, sea bass, the odd octopus.'],
        [WORRIED, 'Then the plant came. Now I fish for plastic, and I am good at it.'],
        [CALM, 'I come for the view. Out of habit. Do not tell me it has changed.'],
      ],
    },
    dirty: [
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'The water was brown again this morning. Brown like their coffee.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'I took the boat out. I brought it back. That is all I caught.'),
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'Do you know what a pelican does when it gives up? It moves to another beach.'),
    ],
    mid: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'I saw the bottom near the rocks today. First time in years.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'Less smoke this week. Or my eyes are going. One of the two.'),
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'A boy asked me if there were ever fish here. I showed him a photograph.'),
    ],
    clean: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'Two sea bass this morning. Two. I threw one back to be polite.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'The pelicans are back. Loud, greedy, beautiful.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'Keep selling coffee. Every cup of yours is one they do not sell.'),
    ],
    won: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'The stacks are cold. I rowed past to make sure.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'My grandson wants to learn the nets. I told him to ask the sea first.'),
    ],
  },
  anselmo: {
    first: {
      who: ANSELMO, title: 'Don Anselmo, at his old table',
      lines: [
        [CALM, 'Do not get up. I am a customer now. I always wanted to know what that felt like.'],
        [CALM, 'You cleaned it. Even the corner by the television. I never got to that corner.'],
        [WORRIED, 'I shut that window the year the plant went up. I could not serve coffee with that in front of me.'],
        [CALM, 'Whatever you do next, somebody will tell you it cannot be done. They told me too.'],
      ],
    },
    dirty: [
      one(ANSELMO, 'Don Anselmo, at his old table', WORRIED, 'They called me too, at the start. A very polite voice. Too polite.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'When they offer you a good price, ask yourself what they are buying.'),
    ],
    mid: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'The room sounds right again. Cups, chairs, somebody laughing.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Tomás says you count the till every night. Good. I never did.'),
    ],
    clean: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'I walked the cliff this morning. I had not done that in years.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'You have more cafés than I ever had chairs.'),
    ],
    won: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'I would like to see that plant dark. Walk me to the terrace.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Thirty years. It was worth keeping the door.'),
    ],
  },
  carmen: {
    first: {
      who: CARMEN, title: 'Doña Carmen, by the wall',
      lines: [
        [CALM, 'So the lights are on again. I live across the park. I notice things.'],
        [CALM, 'I taught at the school on the hill for thirty years. Half this district learnt to read from me.'],
        [WORRIED, 'Half my street cannot get through a morning without that cup. Nobody writes that down, so I do.'],
        [CALM, 'A cortado, when you can. I am in no hurry. I never was.'],
      ],
    },
    dirty: [
      one(CARMEN, 'Doña Carmen, by the wall', WORRIED, 'Three more on my street who cannot sleep. I keep a list.'),
      one(CARMEN, 'Doña Carmen, by the wall', ANGRY, 'They painted the plant white. As if that were the problem.'),
      one(CARMEN, 'Doña Carmen, by the wall', WORRIED, 'I wrote to the council again. They sent me a leaflet about recycling.'),
    ],
    mid: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'The air was better on Sunday. I opened my windows.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'They talk about your coffee at the market. I say nothing. I only smile.'),
    ],
    clean: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'I could see the island from my kitchen today. I had forgotten it was there.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'My list is shorter this month. That is the only number I care about.'),
    ],
    won: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'The plant is quiet. I slept with the window open.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'My list was on the television. It was time somebody read it.'),
    ],
  },
};
// What somebody at a table says after the rival has been on the television ({name}: the company).
export const GOSSIP = [
  'They say {name} is opening another one down the road.',
  'That man from {name} again. He is on every channel.',
  'My cousin cannot start the day without one from {name}. He used to hate coffee.',
  'It is cheap at {name}, yes. But have you tasted it?',
  'This one is good. It does not hit like the one from {name}, though.',
  'I had a cup here and still needed one from {name} after. Is that normal?',
];

export const BETO_SAYS = {
  reviews: {
    who: BETO, title: 'Beto: the fake reviews',
    lines: [
      [WORRIED, 'Boss. Forty reviews of the café went up in one minute. All of them say the coffee tastes of soap.'],
      [CALM, 'Robots write them. Nobody will tip while they are on top.'],
      [CALM, 'Serve a few orders with nothing wrong in them. Real people write too, and they bury the rest.'],
    ],
  },
  supply: {
    who: BETO, title: 'Beto: the supply cut',
    lines: [
      [WORRIED, 'They bought the whole load of our supplier this morning. The stations of our best method are about to stop.'],
      [CALM, 'It passes by itself when the next load comes. With more in the stockroom, sooner.'],
      [CALM, 'Or I take the other road today. It costs, but the stations go on. Your call.'],
    ],
  },
  blackout: {
    who: BETO, title: 'Beto: the blackout',
    lines: [
      [WORRIED, 'A man from the power company is at the box on the corner. He is not from the power company.'],
      [CALM, 'When the light goes, everything with a plug stops. A flame does not have a plug.'],
      [CALM, 'Moka, cowboy, Turkish, percolator, cuccumella. People pay double for a hot coffee in the dark.'],
    ],
  },
  inspector: {
    who: BETO, title: 'Beto: the inspector',
    lines: [
      [WORRIED, 'An inspector is on his way. He had lunch with their lawyers. He already knows what he will find.'],
      [CALM, 'He writes a fine and leaves. Unless you show him one of the proofs we keep: then he remembers another appointment.'],
      [CALM, 'A proof shown is a proof spent. Every sabotage we answer leaves us a new one.'],
    ],
  },
  locals: {
    who: BETO, title: 'Beto: trouble at the old cafés',
    lines: [
      [WORRIED, 'Somebody is at the cafés we left. Locks glued, deliveries sent back, a queue of people who order nothing.'],
      [CALM, 'They keep no rent coming while it lasts. Nobody can close them, and nobody can take them.'],
      [CALM, 'Say the word and I go round with the van. It costs you nothing but the word.'],
    ],
  },
  prices: {
    who: BETO, title: 'Beto: the price war',
    lines: [
      [WORRIED, 'They are giving coffee away on every corner, and opening cafés as fast as they can paint them.'],
      [CALM, 'They cannot keep it up if we grow too. Open a branch and they stop.'],
      [CALM, 'Or serve the special of the day. A queue at our door is the one thing they cannot copy.'],
    ],
  },
};

/* What is heard in a tower, the same in every company (tower/game.js › say):
     speakers  Hugo Brandt over the speakers, one line as each floor below his starts,
     notices   the recorded voice of the building, once a floor,
     beto      Beto, who comes up in the goods lift on floor 8 and goes on with the player.
   Only texts go in quotes inside TOWER. */
export const TOWER = {
  // The last tower: what Hugo Brandt says when he gets up, and when he stops (tower/game.js › reveal).
  truth: {
    up: ['MegaBrew. The taste that never changes.', 'Hugo Brandt signed his last paper eight years ago. I have signed the rest.', 'Thank you for coming. Thank you for coming.'],
    down: ['A cup. Please. One cup.', 'The taste that never'],
  },
  speakers: [
    'Reception: a visitor has no appointment. Show the visitor out.',
    'Units on two, stand up. That is not a customer.',
    'Whoever is throwing coffee in my building: that carpet is new.',
    'Switch to the generator. Nobody needs the lights but the visitor.',
    'Manager, you have one job left in this company. Do it.',
    'I am not worried. I am awake. It is not the same thing.',
    'Do not read what is in the lab. It is all out of context.',
    'Enough. Lights off. Every unit on eight, wake up. All of them.',
    'The board signed everything. Ask them. Oh, you cannot: they are not here.',
  ],
  notices: [
    'Smiling is mandatory during service hours.',
    'This floor has gone a whole year without a human error. There are no humans on this floor.',
    'Please report any taste to your supervisor.',
    'Your seat has been reassigned. Thank you for your years of service.',
  ],
  beto: {
    arrive: [
      'Twenty years carrying boxes up this building. The goods lift stops at eight.',
      'I never delivered anything above this floor. Let us see what is up there.',
    ],
    again: 'They locked the loading dock this time. They forgot who has the keys.',
    cart: 'Stay close to the cart: it fills your tank, and there is coffee for you too.',
    box: 'The box on top says floor ten. I carried his coffee up for twenty years.',
    left: 'On your left!', right: 'On your right!', behind: 'Behind you!', ahead: 'In front of you!',
  },
};

// The call of the company a save is on. Like the story, the calls start again past the last.
export const callFor = (level) => SCENES.calls[level % SCENES.calls.length];
