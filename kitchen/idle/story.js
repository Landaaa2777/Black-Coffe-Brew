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
    // What it says on the radio between the news, by how much of the market it has lost (config.js › RADIO).
    ads: [
      'MegaBrew: the taste the whole city comes back for. A kiosk on every corner, and a second cup at half the price.',
      'MegaBrew: the second cup is free today, and so is the third. Tested, approved, and nothing to worry about at all.',
      'MegaBrew: every cup is free this week. Please come back. You always came back before.',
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
    // What it says on the radio between the news, by how much of the market it has lost (config.js › RADIO).
    ads: [
      'Kolossal Kaffee: more cup for your money. Bigger, darker, and ready before you have finished asking for it.',
      'Kolossal Kaffee, now with real coffee flavour. Our new CEO drinks it himself, on camera, every morning.',
      'Kolossal Kaffee: bring a cup from any small café, empty, and we will fill it twice. No questions about what is in it.',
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
    // What it says on the radio between the news, by how much of the market it has lost (config.js › RADIO).
    ads: [
      'Grupo Tueste Negro: from our farms to your cup. Every grower is one of the family.',
      'Grupo Tueste Negro: the growers you may have seen in the street are actors. Ours are happy. Two bags for the price of one.',
      'Grupo Tueste Negro: three bags for the price of one, while the harvest lasts. Don Hugo asks you, personally, not to listen to them.',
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
    // What it says on the radio between the news, by how much of the market it has lost (config.js › RADIO).
    ads: [
      'Bean Empire. You have always drunk our coffee, whatever the name on the cup.',
      'Bean Empire: one company, one cup, one price. There is no other coffee, and there was never meant to be.',
      'Bean Empire: without us you will all drink tea. Come back. This message will repeat. Come back. This message will repeat.',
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
const LUCHO = 'lucho', CARMEN = 'carmen', INES = 'ines', OFELIA = 'ofelia';
// The sound a scene opens with (kitchen/sound.js › STORY).
const DOOR = 'door', SCREEN = 'screen', PIN = 'pin', PAPER = 'paper', STING = 'sting';
export const SCENES = {
  opening: {
    who: ANSELMO,
    title: 'Don Anselmo sells the bar',
    lines: [
      [CALM, 'Ah, you’re the one who’s buying. I’m Anselmo. Sorry about the state of the place... nobody’s opened this door in two years.'],
      [CALM, 'Before that, I opened it myself. Every morning, for thirty years. People came in for the coffee, and then, well, they stayed for the sea.'],
      [WORRIED, 'Then the chain came. A kiosk on every corner, half the price, and not a soul behind the counter. And my tables... one by one, they emptied.'],
      [WORRIED, 'I held on, believe me. Until my suppliers stopped picking up the phone. First one, then another, and nobody would tell me why. And what do you serve, if there’s nothing to serve?'],
      [NOTE, 'He takes an envelope from his jacket and turns it over in his hands: it carries a single stamp, MegaBrew Corp., and it has never been opened.'],
      [CALM, 'I never opened it. What for? I know what they want: to buy the café and shut it down. No. I’d much rather sell it to someone who lost their apron to one of those machines.'],
      [CALM, 'It needs work, I won’t lie to you. The light went the winter I closed. The board’s at the back, in the logistics room. Fix that first, and then we’ll see about the rest.'],
      [NOTE, 'He puts a dented red toolbox in your hands, and it turns out to be heavier than it looks.'],
      [CALM, 'There’s thirty years of repairs in that box. Whatever’s broken in there, it’ll fix. Once you’ve got light, take the boards off the front window and give it a good dusting. You’ll see, the neighbours will notice.'],
      [CALM, 'My people had to find work somewhere else. I don’t blame them, how could I? But when they see the lights on... some of them will be back. I know them.'],
      [CALM, 'Well... that’s everything. The key’s in the door. It’s yours now. Look after it for me, will you?'],
    ],
  },
  // The third café: Hugo Brandt sends somebody to sit down in it.
  // The café's people come back one by one, as it comes back to life (idle/world.js › FILMS.arrive).
  tomas: {
    who: TOMAS, title: 'A bicycle stops at the door',
    lines: [
      [NOTE, 'A delivery rider brakes outside with one foot on the kerb, and he looks at the lights for a long moment before he makes up his mind to come in.'],
      [CALM, 'So it’s true! Somebody opened it again. I waited these tables for six years, you know? Right up to the morning Don Anselmo closed. I still slow down every time I ride past.'],
      [WORRIED, 'Now I carry their cups up and down the hill. Forty a day. And I’ve never tried one, not one. You should see the hands of the people who open the door for me.'],
      [CALM, 'Look, if you need somebody, I still know where everything goes in here. I leave the bike outside and I start today. What do you say?'],
    ],
  },
  betoBack: {
    who: BETO, title: 'Somebody at the door',
    lines: [
      [NOTE, 'A man in a worn cap comes in without quite looking at anything, and goes to the storeroom door as if it had always been his.'],
      [CALM, 'I kept this storeroom for Don Anselmo. And from here I can see the sacks are in the wrong order. It’s all right, that’s quickly fixed. Call me Beto.'],
      [NOTE, 'He does not ask for anything, and on his way in he stops only to straighten a chair.'],
    ],
  },
  rosa: {
    who: ROSA, title: 'A barista asks for work',
    lines: [
      [CALM, 'They say you make it by hand here. Let me see your hands, then. Ah, good... those are steam burns. Nobody gets those from a touch screen.'],
      [WORRIED, 'I ran a MegaBrew counter for three years. Then one day they send a machine, and they ask me to train it. So I did. And the week it knew everything I knew... that was my last week.'],
      [WORRIED, 'You know what I still think about? It put two pumps of something clear in every cup. After the coffee. Three years I asked what it was, and nobody ever told me.'],
      [CALM, 'So, if you’ve got nobody on the bar yet, give it to me. It’s been so long since I pulled a real shot... I want to remember how it feels.'],
    ],
  },
  // Eight cafés: the tower sends for the player. Nobody in the lobby; a screen in the meeting room.
  summons: {
    who: BRANDT, screen: true, title: 'The meeting room, floor 10',
    lines: [
      [NOTE, 'The screen comes on and shows a man in a grey suit, sitting very straight, who does not blink once while he waits for you to sit down.'],
      [CALM, 'Good evening. Thank you for coming. Please, take the chair in front of the screen. It has been kept for you. Thank you for coming.'],
      [CALM, 'You have eight cafés now. Nobody in this city has managed that since we arrived. I am quite sure of it. We have measured it.'],
      [CALM, 'Mr. Vidal told you that his offer was our last. Mr. Vidal is often wrong. That is why he is not the one speaking to you tonight.'],
      [CALM, 'What I propose is an alliance. Your name stays on the door, exactly as it is. We supply the coffee, the machines and the hours.'],
      [CALM, 'Your income doubles from the first day. It is in the second paragraph. It is a good contract. It is also the only one.'],
      [NOTE, 'A sheet of paper slides out of a slot in the table, and there is a pen already lying beside it.'],
    ],
    replies: ['Sign. It cannot be undone', 'Refuse'], quiet: 2,
    after: [
      [[CALM, 'Correct. A contract with us cannot be broken. In time you will see that it never needs to be.'], [NOTE, 'The screen goes dark before you have put the pen down.']],
      [[CALM, 'I see.'],
        [CALM, 'On your way into this city you passed a number of closed cafés. The ones with the shutters down. Every one of their owners sat in that chair. The one you are sitting in now.'],
        [CALM, 'I know your suppliers. I know your landlord. And I know the name of every person who inspects a kitchen in this city. Good evening.'],
        [NOTE, 'The lift is already open when you turn round.']],
    ],
  },
  // The contract, signed: what it takes away, one thing at a time (cafe.js › pactStep).
  pact: [
    { who: TOMAS, sfx: DOOR, title: 'A crate at the door', lines: [
      [WORRIED, 'Well, the money doubled, just like they said. And this came with it, this morning. It’s a machine. It carries the cups to the tables.'],
      [WORRIED, 'It doesn’t say hello to anybody. And all day, it hasn’t dropped a thing, not one. There was a letter in the crate too... with my name on it.'],
      [CALM, 'I left the apron on its hook. The bike’s still outside, so... tonight I’m back on the hill. Don’t call me, please.'],
    ] },
    { who: ROSA, sfx: DOOR, title: 'Two more crates', lines: [
      [WORRIED, 'There was one for the bar in the first crate. I stood there and watched it. It pulls the shot, and then... two pumps of something clear. I counted them. Like before.'],
      [CALM, 'My keys are on the counter. I already trained one of those once. I’m not doing it again. Not for you, not for anybody.'],
      [NOTE, 'The other crate was for the storeroom, and it is empty already. Nobody is in there now, and the sacks stand in perfect order.'],
    ] },
    { who: CARMEN, title: 'An empty stool', lines: [
      [WORRIED, 'Lucho doesn’t come any more. You’ll have noticed the stool. And Anselmo, yesterday... he stood at the door for a while. He didn’t come in either.'],
      [WORRIED, 'There’s a queue before you open, now. Do me a favour: look at their hands while they wait for that first cup. I taught half of those people to read.'],
      [CALM, 'From today, when I pass by here, I’ll cross to the other side. And you... look out of your own window, when you have a moment.'],
    ] },
  ],
  replaced: {
    title: 'Every screen in the café', sfx: SCREEN,
    lines: [
      [NOTE, 'Every screen in the café shows the same line: "Mr. Brandt will see you at the tower. Now."'],
      [NOTE, 'A car is already waiting outside with its door open, and there is nobody at the wheel.'],
    ],
  },
  // Floor 7 of the first tower was a laboratory: what the additive is (idle/world.js › FILMS.lab).
  lab: {
    who: ROSA, title: 'Rosa, at the bar',
    lines: [
      [WORRIED, 'So that’s what it was. Two pumps in every cup... Three years I stood next to that thing, watching it drip, and nobody would give me an answer.'],
      [CALM, 'It does wear off. Their own notes say so. But it takes twelve days. And the notes don’t pretend any of them are good.'],
      [CALM, 'So on day thirteen, when those people come out looking for a real coffee, somebody has to be open. It might as well be us, no?'],
    ],
  },
  // The contract refused: the file begins (cafe.js), and its parts come one by one.
  // The last company is bought, and there is another: why there always will be.
  endless: {
    who: BETO, title: 'Beto, with a new invoice',
    lines: [
      [WORRIED, 'There’s a new name on the invoices this morning. I’d never heard of it. And it’s already got more kiosks than the last one had, the day we bought it.'],
      [CALM, 'Rosa read their notices. She says it’s how he wrote, word for word. Nobody sits in that chair now, but the program that did... nobody switched it off. And it goes on founding companies, all by itself.'],
      [CALM, 'So there’ll always be another one. As long as somebody leaves it on. Well... at least we know the way up by now.'],
      [NOTE, 'The next company: in the shop, with the rival.'],
    ],
  },
  file: {
    who: BETO, title: 'Beto, at the kitchen door', sfx: PIN,
    lines: [
      [CALM, 'So you told him no, up there. Good. But listen: up to now he’s been polite. From today, he doesn’t have to be.'],
      [CALM, 'Everything they do to us leaves something behind. A fake review, an invoice for a load that never came, an inspector’s card. Keep it. All of it.'],
      [CALM, 'I put up a cork board, over by the storeroom. And when it’s full... I know somebody who’ll print it.'],
      [NOTE, 'The file: in the shop, with the rival.'],
    ],
  },
  carmenList: {
    who: CARMEN, title: 'Doña Carmen, at her table', sfx: PAPER,
    lines: [
      [CALM, 'They tell me you’re keeping a file on those people. Is that true? Then this belongs there, not in my handbag.'],
      [NOTE, 'It is a school notebook with forty-one names in the careful hand of a teacher, and beside each one she has written who cannot sleep, who cannot stop, and since when.'],
      [WORRIED, 'Half the people on that list, I taught them to read. So the least I can do is ask you: put it where people will see it.'],
    ],
  },
  betoCount: {
    who: BETO, title: 'Beto, in the storeroom', sfx: PIN,
    lines: [
      [CALM, 'I count sacks, that’s what I do. And lately I’ve been counting the ones that aren’t ours, too. You can see them from the road above their plant.'],
      [CALM, 'A chain that size roasts so much coffee a week, no more. I’ve seen three times that go in through the gates. Whatever the rest is, it doesn’t come from any farm. And it comes by the tonne.'],
      [NOTE, 'He pins a sheet of figures to the board, all of it written in pencil, and every column on it adds up.'],
    ],
  },
  vidalBack: {
    who: ENVOY, title: 'Mr. Vidal, without his briefcase', sfx: PAPER,
    lines: [
      [WORRIED, 'Don’t get up, please. And don’t say my name. I’m not here this afternoon. If anyone from the tower asks... I never was.'],
      [WORRIED, 'My wife is in the queue at one of our kiosks every morning, before it opens. I asked her not to drink it. Years ago. And now I just... watch her hands, until she’s had the first one.'],
      [WORRIED, 'Nine years I’ve worked for Mr. Brandt. Nine. And I’ve never been in a room with him. I’ve asked around, and nobody has. There’s always a screen.'],
      [WORRIED, 'It’s all in here. The purchase orders for what goes in the cups, besides coffee. The complaints we paid to make disappear. You’ll find my signature on... on half of them.'],
      [NOTE, 'He leaves an envelope under the saucer and goes without finishing his cup.'],
    ],
  },
  scandal: {
    who: ROSA, title: 'The television in the room', sfx: STING,
    lines: [
      [NOTE, 'The match on the television is cut short, and in its place a journalist is holding a school notebook up to the camera.'],
      [NOTE, '"Forty-one names from a single street, purchase orders for a compound that is not coffee, and a count of sacks that does not add up."'],
      [WORRIED, 'And tomorrow morning they’ll be in the MegaBrew queue all the same. Every one of them. Knowing it doesn’t make your hands stop.'],
      [CALM, 'But the owners read the paper too. And they can be taken to court. By tonight they’ll be looking for the door, you’ll see.'],
      [CALM, 'No serious investor will touch it now. But we can. Everyone they ever sent home, each of us putting in what we’ve got... and you at the front.'],
      [NOTE, 'The company can be bought now: in the shop.'],
    ],
  },
  // The shutters of the room are opened for the first time (idle/world.js › the window).
  // Nobody speaks in it: the player may open them before anybody has come back.
  window: {
    title: 'The window on the cliff',
    lines: [
      [NOTE, 'The shutters had been nailed shut for years. Behind them is the whole cliff, and at the far end of it, something that was not there when this café first opened.'],
      [NOTE, 'A plant the size of a neighbourhood, on a headland of its own: two stacks, a tower with two white letters, and a pipe that runs down the rock to the sea.'],
      [NOTE, 'Where the pipe ends, the water is brown, and the stain drifts this way.'],
      [NOTE, 'Nobody said a word about it when the café changed hands. Whoever nailed these shutters shut did it so as not to have to look at that over every cup they served.'],
    ],
  },
  envoy: {
    who: ENVOY,
    title: 'A visit from the tower',
    lines: [
      [NOTE, 'A man in a dark suit sits down without a look at the menu, and asks for the owner.'],
      [CALM, 'Three cafés already. Mr. Brandt has noticed. He notices everything in this city. He sent me in person, to tell you: well done.'],
      [CALM, 'He’s also sent an offer, for all three. It’s generous, I think you’ll agree. And, he asked me to say this part, it’s the last one he’ll make.'],
      [ANGRY, 'Before you answer... a café is a fragile thing, you know? One week, a supplier forgets you. The next, an inspector remembers you. And one night, well, a window breaks.'],
      [CALM, 'Take your time. Think it over. No, no coffee for me, thank you, you’re very kind. I haven’t had a cup in years. And one of ours... never.'],
    ],
    replies: ['This café is not for sale', 'I will think about it'], quiet: 2,
    after: [
      [[ANGRY, 'Oh, he’ll enjoy that. He keeps a list, you know, of the people who’ve told him no. He likes to watch it get shorter.'], [NOTE, 'The two tables by the wall heard every word of it, and by tonight the whole street will have heard it too.']],
      [[CALM, 'Do. Take all the time you need. He’s a patient man. I just wouldn’t try to find out how patient.'], [NOTE, 'He leaves a card under the sugar bowl on his way out, and for a while after that nobody bothers you.']],
    ],
  },
  // The cheap beans (config.js › BEANS): the offer, and the day somebody notices.
  beans: {
    who: BETO, title: 'Beto, with an invoice', sfx: PAPER,
    lines: [
      [WORRIED, 'There’s a lorry outside. I don’t know it. Forty sacks, half the price of ours. And I’ve looked at every label: not one says what farm it’s from.'],
      [CALM, 'The driver says it’s a gift, because we’re growing. Could be. But in all my years I’ve never seen a gift that comes with an invoice.'],
      [WORRIED, 'We’d make more money, I won’t say we wouldn’t. Tell me where you want them and I’ll put them there. It’s your café. I just carry the sacks.'],
    ],
    replies: ['Take them in: stations earn a quarter more', 'Send them back'], quiet: 2,
    after: [
      [[WORRIED, 'As you say. I’ll put them at the back, out of the way. But I’m telling you now... these ones, I’m not counting.']],
      [[CALM, 'Good. I’d told him not to turn the engine off anyway. He’ll be gone in a minute.'], [NOTE, 'Word gets round that you sent them back.']],
    ],
  },
  beansNoticed: {
    who: CARMEN, title: 'Doña Carmen, without her cup', sfx: DOOR,
    lines: [
      [WORRIED, 'I’ve left my cup there, half full. It doesn’t taste of anything. And the strange thing is, I hadn’t even got halfway... and I already wanted another.'],
      [WORRIED, 'I know that feeling. Until today I’d only seen it in other people. I have a whole notebook of them.'],
      [CALM, 'I won’t ask what you’ve got in that storeroom. That’s your business. What I’m asking is... do you know?'],
    ],
    replies: ['Throw every sack away', 'Say it is only this month'], quiet: 2,
    after: [
      [[CALM, 'Then I’ll sit down again. And I’ll have that coffee, if you’d be so kind. The other one. The one you used to make.'], [NOTE, 'Beto carries the sacks out by himself, all forty of them, and he whistles the whole way.']],
      [[WORRIED, 'Only this month... That’s what they said too, at the beginning. And most of us believed them.'], [NOTE, 'You can still throw them away: in the shop.']],
    ],
  },
  // The blind tasting: it is asked for in the shop, with the rival.
  duel: {
    who: BRANDT, dark: true, title: 'A tasting, live',
    lines: [
      [CALM, 'A blind tasting. Your cup beside mine, on every screen in the city. How generous of you to ask. We are always glad to be compared.'],
      [CALM, 'Three cups, one after another. Mine are always the same. Every cup, every café, every hour. Can you say that of yours?'],
      [NOTE, 'Three perfect orders in a row, with no mistakes and the whole tip.'],
    ],
  },
  // Don Anselmo, one line the first time each kind of thing is bought (cafe.js › advice). Until he
  // is back at his table it is read from a card of his, found in the toolbox: `card` says so.
  card: 'Under the tray of the red toolbox there is a card in the handwriting of Don Anselmo.',
  advice: {
    rig: { who: ANSELMO, title: 'Don Anselmo: the rig', lines: [[CALM, 'What takes your hands six steps, a rig does in one. There’s no shame in it, eh? It leaves you free to look at the person waiting. And without one, no station will run.']] },
    station: { who: ANSELMO, title: 'Don Anselmo: the stations', lines: [[CALM, 'A station works by itself all day, and it keeps going while you sleep. I had two. They paid for the roof! So first more of those, and then the pretty things.']] },
    hire: { who: ANSELMO, title: 'Don Anselmo: the people', lines: [[CALM, 'Everyone you hire adds a little to everything the café makes. Take the ones who lost their apron to a machine. They know what it’s worth. They won’t let you down.']] },
    tech: { who: ANSELMO, title: 'Don Anselmo: the upgrades', lines: [[CALM, 'You buy an upgrade once, and it’s yours for as long as you have the café. Start with the grinder, like I did. Everything else hangs from that.']] },
    machine: { who: ANSELMO, title: 'Don Anselmo: the machine', lines: [[CALM, 'My old lever teaches you patience. A better machine gives you time: the tip holds for longer. But spend it on the cup, eh? Not on the clock.']] },
    freight: { who: ANSELMO, title: 'Don Anselmo: Beto', lines: [[CALM, 'What you put into Beto is never wasted. With his routes every station makes more. And what he builds belongs to the chain: it goes with you, to every café you open.']] },
    branch: { who: ANSELMO, title: 'Don Anselmo: the closed cafés', lines: [[CALM, 'Every closed café you buy opens again with your name on it, and it multiplies everything you make. I never dared, me. Each one asks for more people, so hire first, and then sign.']] },
    cafe: { who: ANSELMO, title: 'Don Anselmo: the next branch', lines: [[CALM, 'When you go and open the next one, this one stays open. Same name, and it pays you rent. The machine goes with you. And every new place has an upstairs that’ll ask you for a better one.']] },
  },
  // A regular gives a face to what each company does, one scene for each company, when the player
  // holds a share of its market (config.js › RIVAL.face). Past the last they start again, like the calls.
  faces: [
    // MegaBrew Corp.: the additive.
    {
      who: LUCHO, title: 'Don Lucho and his daughter',
      lines: [
        [NOTE, 'Don Lucho leaves his stool and comes round to the end of the bar, which he has not done once since the day you opened.'],
        [WORRIED, 'It’s my daughter. Four of theirs, before noon. She walks to the kiosk for the first one in the dark, before the baby’s even awake.'],
        [WORRIED, 'And she doesn’t even like it! She told me so. She says it’s the only thing that stops her hands. And she laughed when she said it... as if it was funny.'],
        [CALM, 'On Sunday I’ll bring her. I’ll sit her down right here. Make her one of yours... and don’t tell her what it’s for.'],
      ],
    },
    // Kolossal Kaffee AG: coffee with no coffee in it.
    {
      who: ANSELMO, title: 'Don Anselmo tastes a cup',
      lines: [
        [NOTE, 'Don Anselmo puts a paper cup from Kolossal Kaffee on the bar, still full, and pushes it toward you with one finger.'],
        [CALM, 'I bought it on the way here. Curiosity, you know. Thirty years behind this bar, and I couldn’t tell you what country that’s from. Or what year!'],
        [WORRIED, 'And then I remembered. When I was a boy, and there was no money, my mother used to toast barley in a pan. She called it coffee. It tasted exactly like this.'],
        [ANGRY, 'But she never charged anybody for it. And she never wrote “arabica” on the tin.'],
      ],
    },
    // Grupo Tueste Negro: the growers.
    {
      who: CARMEN, title: 'Doña Carmen and a letter',
      lines: [
        [NOTE, 'Doña Carmen unfolds a letter on the table and flattens it with both hands, the way she must have flattened a thousand exercise books.'],
        [CALM, 'It’s from a girl I taught. She grows coffee now, up the valley, on her grandfather’s land. She writes to me every harvest. They used to be long, her letters.'],
        [WORRIED, 'This one is four lines. Grupo Tueste Negro took the whole crop. And do you know what they paid her with? A paper that says how much she owes them... for the sacks.'],
        [ANGRY, 'They roast it all black, she says. The good with the mouldy, so nobody can tell which was hers. I taught that child to write her own name.'],
      ],
    },
    // Bean Empire Ltd.: one signature.
    {
      who: LUCHO, title: 'Don Lucho and three letters',
      lines: [
        [NOTE, 'Don Lucho takes three letters out of his jacket, soft at the folds, and holds them one over another against the light of the window.'],
        [CALM, 'They sold the harbour three times in ten years. Three companies, three names. And every one of them wrote to me to say my mooring was going up.'],
        [WORRIED, 'Now look at the signature, through the paper. See? It’s the same. And I don’t mean alike, no. I mean it doesn’t move. Not by a hair.'],
        [WORRIED, 'Forty years I’ve signed the book at the harbour office, every single morning. It’s never come out the same twice. No hand does that. So... whose is it?'],
      ],
    },
  ],
  calls: [
    // MegaBrew Corp.: a kind offer.
    {
      who: BRANDT, dark: true,
      title: 'A call from MegaBrew',
      lines: [
        [CALM, 'This is Hugo Brandt, of MegaBrew. I hear the old man has finally sold. A pity. I was just about to be generous with him.'],
        [CALM, 'So I will be generous with you. Name a price for the bar, and we never need to speak again. You may even keep the apron.'],
      ],
      replies: ['Tell him no', 'Say nothing', 'Say yes'], quiet: 2, yes: 3,
      after: [
        [[ANGRY, 'No. People say that word to me once. I have noticed they never find a second occasion.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Nothing to say. I see. The old man taught you that. It worked for him, for a while. Only for a while.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Yes. I hear that less often than you would think. I confess I had nothing prepared. A car will come for the keys in the morning.'], [NOTE, 'He hangs up, and for once the line sounds pleased.']],
      ],
    },
    // Kolossal Kaffee AG: somebody else, with the same voice.
    {
      who: BRANDT, dark: true, guise: MOUSTACHE,
      title: 'A call from Kolossal Kaffee',
      lines: [
        [CALM, 'Good evening. I am the new CEO of Kolossal Kaffee. And let me be very clear: you and I have never spoken before.'],
        [CALM, 'I admire small businesses like yours. So much that I have started to collect them. Shall we agree on a price, while it is still a pleasant evening?'],
      ],
      replies: ['Tell him no', 'Say nothing', 'Say yes'], quiet: 2, yes: 3,
      after: [
        [[ANGRY, 'A no. How familiar that sounds. Or rather, how familiar I am told it would sound. I was not there for the last one, of course.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Silence. How familiar. Or rather, how familiar I am told it would be. I was not there the last time, of course.'], [NOTE, 'He hangs up.']],
        [[CALM, 'A yes, at the first time of asking. The last owner kept my predecessor waiting a whole season. Or so I am told. You will have the papers tonight.'], [NOTE, 'He hangs up, and for once the line sounds pleased.']],
      ],
    },
    // Grupo Tueste Negro: no offer, only what he knows.
    {
      who: BRANDT, dark: true, guise: HAT,
      title: 'A call from Grupo Tueste Negro',
      lines: [
        [CALM, 'This is Don Hugo. You can put the pen down. I am not calling to offer you anything.'],
        [CALM, 'You open at dawn. You grind by hand. Your supplier comes in by the north road. And the drawer of your till sticks, unless you push it from the left.'],
        [ANGRY, 'I want nothing from you tonight. I only want you to know how much I know. And to wonder who told me.'],
      ],
      replies: ['Tell him you know about him too', 'Say nothing'], quiet: 2,
      after: [
        [[ANGRY, 'Then we understand each other, you and I. That is rare. Sleep well tonight. I never do.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Good. Say nothing, and go on listening. I would do the same. Sleep well tonight. I never do.'], [NOTE, 'He hangs up.']],
      ],
    },
    // Bean Empire Ltd.: he does not speak.
    {
      who: BRANDT, dark: true,
      title: 'A call from Bean Empire',
      lines: [
        [NOTE, 'Nobody speaks on the other end, but somebody is drinking, slowly, very close to the phone.'],
        [NOTE, 'A cup is set down on something hard, and straight away another one is poured.'],
      ],
      replies: ['Say his name', 'Hang up'], quiet: 2,
      after: [
        [[ANGRY, 'There are ten floors between your mouth and my chair. Climb them. All of them. And say it to my face.'], [NOTE, 'He hangs up.']],
        [[NOTE, 'The phone rings once more as you put it down, and then it stops for good.']],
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
      [WORRIED, 'Listen, come here a second. They’re sending their machines to queue up in here. Dressed like anybody. They order, they watch how you make it, and they go back and tell.'],
      [CALM, 'You can tell, if you look. They don’t blink. They ask for their coffee in millilitres. And they’ve got the exact coins out before you’ve even told them the price.'],
      [CALM, 'Now, anybody can have one odd habit. One doesn’t count. Two, and that’s not a person. Look with V, turn it away with N, and I’ll keep the proof.'],
      [WORRIED, 'If you serve one, the rival gets ahead of us for a while. And if you get it wrong and throw out a real customer... the whole street knows before dark.'],
    ],
  },
};

/* What is told over the films (world.js). The narrator says it, as he says the NOTE lines of the
   scenes; on the drive of the first morning it is whoever plays, thinking aloud: a woman or a man
   (options.js › WHO), each with a recording of their own. Only texts go in quotes inside FILM. */
export const FILM = {
  // The owner at home, before it is light (idle/world.js › wake): a night without sleep, what they
  // go back to with their eyes shut, and what they get up to do.
  wake: [
    'Another night of tossing and turning.',
    'I always go back to the same counter. Eight years I stood behind it, and I knew how everybody took their coffee.',
    'Until MegaBrew bought the place. And one Monday, they gave my apron to a machine.',
    'I got my severance in an envelope, and an “it’s nothing personal”. Eight years, and they fit in one hand.',
    'Since then, two years of little jobs. A shift here, a delivery there. Whatever came up.',
    'But the severance, I never touched. And today, finally, I’m putting all of it into a café.',
    'I hope it goes well. I really do. Because this is everything I have.',
  ],
  drive: [
    'I used to come down this street to work, every morning.',
    'I worked in half of these. Closed, every one of them.',
    'And on every corner, that same cup. I never liked it.',
    'There is one left, at the end of the street. An old café, by the sea. From today, mine.',
  ],
  cliff: 'A café on the cliff, above the sea. It has seen better years.',
  door: 'Somebody is at the door.',
  outside: 'Somebody has stopped outside.',
  closing: 'Closing time.',
  night: 'The night shift.',
  // The tower: the first time, and the last.
  car: 'A car from MegaBrew was waiting outside. Nobody was driving it.',
  lobby: 'The lobby of the tower. Nobody at the desk. Nobody anywhere.',
  table: 'Floor 10. A long table. Every chair pushed in exactly.',
  lobbyAgain: 'The same lobby. The gates open before you reach them.',
  tableAgain: 'The same room. The screen is off.',
  behind: 'A door opens behind you.',
  // The café that goes on without the player.
  after: [
    'The café opens at six. They were queuing already.',
    'Nobody waits. Nobody talks. Every cup is the same.',
    'At the bar there is somebody who looks like you.',
    'It is not you.',
  ],
  lab: [
    'Floor 7 of their tower was a laboratory. Its notes were about this place.',
    '"Compound 7. No effect on taste. Subjects ask for the next cup sooner each time."',
    '"Without it: no sleep, tremor, a headache that only the product relieves. Internal name: loyalty."',
    '"Output: by the tonne. Residue: to the outfall. No action needed."',
  ],
};
// A recording of a line that more than one voice says is kept under the line and whose it is (speech.js).
// What the customers say has one voice a line, by turns: who says it at the tables is one or the other.
export const guestOf = (n) => (n % 2 ? 'man' : 'woman');

// Beto in the storeroom, when the player goes and talks to him: the first time, then one of `again`.
export const BETO_HELLO = {
  first: {
    who: BETO, title: 'Beto, in the storeroom',
    lines: [
      [CALM, 'Oh. Hello. I didn’t hear you come in. I’m Beto. I think I told you that already. Anything heavy, you tell me.'],
      [CALM, 'I bring the sacks in and I count them. Some days I count them twice. It’s not that I got it wrong... I just like to be sure.'],
      [WORRIED, 'If something you ordered doesn’t turn up, tell me first. I know people on that road. Well... to be honest, mostly I know their lorries.'],
    ],
  },
  again: [
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'Still here, as you can see. Still counting.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'The sacks are fine. I asked them.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[WORRIED, 'Somebody moved my stool last night. I was going to tell you, but... it was me. I remember now.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'Do you need a sack? I’ve got sacks.']] },
  ],
};
// The regulars (idle/world.js): each has a first talk, and then one line at a time that goes
// with the water. `dirty`: the rival holds most of the market; `mid`; `clean`: the player does;
// `won`: the rival is bought and its plant stands still.
// `talks`: what some of them have to say as the market turns, one for each share of config.js › TALKS,
// in order and once each (cafe.js › talkTo); the lines of the water come when there is none left to say.
const one = (who, title, face, text) => ({ who, title, lines: [[face, text]] });
export const REGULARS = {
  lucho: {
    first: {
      who: LUCHO, title: 'Don Lucho, at the bar',
      lines: [
        [CALM, 'Black for me, no sugar. Anselmo knew that for thirty years, I never had to ask. You’ll have it by Friday, I reckon.'],
        [CALM, 'Forty years on a boat, right down there, under this cliff. Sole, sea bass, the odd octopus. Most days I’d sold half of it before I got to the top of the steps.'],
        [WORRIED, 'Then they built that plant, out on the point, and the nets came up lighter every season. Now I mostly fish plastic. I’ve got quite good at it, mind you.'],
        [CALM, 'I still come up for the view. Habit, I suppose. So do me a favour... don’t tell me it’s changed.'],
      ],
    },
    dirty: [
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'The water was brown again this morning, all the way out to the rocks. Same brown as that coffee they sell, now that I think of it.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'I took the boat out at dawn and I brought it back at noon. And that, my friend, is everything I caught today: the boat.'),
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'You know what a pelican does when it gives up on a place? It goes to another beach. I’ve been counting the ones we’ve got left. It doesn’t take long.'),
    ],
    mid: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'I saw the bottom today, near the rocks! The sand, the stones, everything. I don’t even know how many years it’s been.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'There’s less smoke over the point this week. Or it’s my eyes that are going. At my age, could be either.'),
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'A boy on the beach asked me if there were ever fish here. If there were ever fish... All I could do was show him a photo I keep in my wallet.'),
    ],
    clean: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'Two sea bass this morning! Two, in the same hour. I threw one back. It seemed only polite.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'The pelicans are back on the rocks. Noisy, greedy, same as ever. I tell you, I’ve never seen anything so beautiful.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'You just keep selling your coffee, and don’t let anyone rush you. The way I see it, every cup of yours is one they don’t sell.'),
    ],
    won: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'The stacks are cold, out on the point. I read it in the paper, but you know how papers are. So I rowed out there this morning, to see for myself.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'My grandson wants to learn the nets. I told him: you have to ask the sea first, like I did. But I think... I think it’ll say yes.'),
    ],
  },
  anselmo: {
    first: {
      who: ANSELMO, title: 'Don Anselmo, at his old table',
      lines: [
        [CALM, 'No, no, don’t get up. I’m a customer now! Thirty years on the other side of that bar, always wondering what it was like from here.'],
        [CALM, 'You cleaned everything! Even the corner by the television. I’ll tell you a secret: in thirty years, I never got to that corner.'],
        [WORRIED, 'That window... I nailed it shut myself. The year they built the plant. I couldn’t do it, you understand? I couldn’t serve a coffee with that thing standing there in front of me.'],
        [CALM, 'Whatever you do next, somebody’s going to tell you it can’t be done. They told me that for thirty years. And every morning, I opened the door.'],
      ],
    },
    talks: [
      { who: ANSELMO, title: 'Don Anselmo and the cups', lines: [
        [CALM, 'I knew them by their cups before I knew their names. The cortado, by the wall. The two blacks, at the bar. Learn the cups first. The names come by themselves.'],
        [CALM, 'And when one of them stops coming, don’t tell yourself he’s moved away. Go and ask. The day I stopped asking... that’s the day I started to lose them.'],
      ] },
      { who: ANSELMO, title: 'Don Anselmo and the year he closed', lines: [
        [WORRIED, 'People on this street say I closed because of the money. It wasn’t the money. The money was bad, yes. But it’d been bad before, and here I was.'],
        [WORRIED, 'One morning my oldest customer walked past that door with one of their cups in his hand. And he didn’t look in. He wasn’t being rude, no... He just didn’t see us any more. That day I closed.'],
      ] },
      { who: ANSELMO, title: 'Don Anselmo and an old customer', lines: [
        [CALM, 'He came in yesterday. The one I told you about. He sat where he always sat, and he asked for a black. His hand shook a little, when he picked it up.'],
        [CALM, 'I didn’t say a word about all those years. Neither did he. That’s what a café is for, no?'],
      ] },
    ],
    dirty: [
      one(ANSELMO, 'Don Anselmo, at his old table', WORRIED, 'They phoned me too, at the start. A very polite voice. So polite, and so... even. I remember thinking: nobody talks like that for a whole call.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'When they offer you a good price for this place, don’t ask yourself if it’s enough. Ask yourself what it is they’re really buying.'),
    ],
    mid: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Listen... The cups, the chairs, somebody laughing at the back. I’d forgotten. Half of a café is what it sounds like.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Tomás says you count the till every night before you lock up. That’s good. And this is a man talking who never did it once!'),
    ],
    clean: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'I walked the whole cliff this morning. All the way to the point, and back. I hadn’t felt like doing that in... phew, years.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'You’ve got more cafés now than I ever had chairs. I still don’t know if that makes me proud or just old.'),
    ],
    won: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'They say the plant is dark. I want to see it with my own eyes. Have you got a minute? Come on, walk me out to the terrace.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Thirty years I kept that door. There were mornings when I couldn’t have told you why. Now I can. It was worth it.'),
    ],
  },
  carmen: {
    first: {
      who: CARMEN, title: 'Doña Carmen, by the wall',
      lines: [
        [CALM, 'So there are lights in here again! I live across the park, you see. And from my kitchen, well... I don’t miss much.'],
        [CALM, 'I taught at the school on the hill for thirty years. Half this district learnt to read in front of me. I still know them by name. And by their handwriting, poor things.'],
        [WORRIED, 'Lately half my street can’t get through the morning without that cup from the corner. Their hands shake until they’ve had it. Nobody’s writing that down. So I am.'],
        [CALM, 'A cortado for me, when you can. There’s no hurry. To tell you the truth, there never was.'],
      ],
    },
    dirty: [
      one(CARMEN, 'Doña Carmen, by the wall', WORRIED, 'There are three more on my street this week who can’t sleep. I’ve put them on the list.'),
      one(CARMEN, 'Doña Carmen, by the wall', ANGRY, 'They’ve painted the plant white. White! As if the colour was what was wrong with it.'),
      one(CARMEN, 'Doña Carmen, by the wall', WORRIED, 'I wrote to the council again, about the water. Three pages, in my best handwriting. And do you know what they sent me? A leaflet. About recycling.'),
    ],
    mid: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'The air on Sunday, did you notice? The best it’s been all year. I opened every window in the house and left them like that till dark.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'They’re talking about your coffee at the market. I don’t say a thing. I just stand there with my basket... and smile.'),
    ],
    clean: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'I saw the island from my kitchen today! Clear as a drawing. I’m ashamed to say it, but I’d forgotten it was there.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'My list is shorter this month. People quote all sorts of numbers at me, you know. That’s the only one I care about.'),
    ],
    won: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'It’s gone quiet, the plant. Finally. I slept with the window open last night... and the sea woke me up.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'My list was on television! In my own handwriting. Well, I thought, it was about time somebody else read it.'),
    ],
  },
  // Rosa, behind the bar of the room from the day she is hired (idle/customers.js › staff).
  rosa: {
    first: {
      who: ROSA, title: 'Rosa, behind the bar',
      lines: [
        [CALM, 'The grinder was too fine, so I moved it one notch. You don’t mind, do you? By tomorrow you’ll think it was your idea.'],
        [CALM, 'Three years I made a hundred cups an hour, and I never tasted one. Here I taste every single one. I’m slower, yes. And nobody’s complained.'],
      ],
    },
    talks: [
      { who: ROSA, title: 'Rosa and the machine she trained', lines: [
        [WORRIED, 'I walked past my old counter yesterday. And there it was, the one I trained. Wiping the steam wand twice after every cup. That’s me, I do that. There’s no reason for it. I just do it.'],
        [CALM, 'It didn’t know me. Well, of course it didn’t. But I stood there, you know? Waiting, in case it did.'],
      ] },
      { who: ROSA, title: 'Rosa and four letters', lines: [
        [CALM, 'Four of the girls from MegaBrew wrote to me. They’ve heard there’s a bar in this city where a person still pulls the shot.'],
        [CALM, 'I told them I’d ask you. So... I’m asking. You don’t have to answer today. Just think of them, next time you open a door.'],
      ] },
      { who: ROSA, title: 'Rosa and the two pumps', lines: [
        [WORRIED, 'A woman came in today and asked me for the two pumps. She didn’t know what they were either. She just said: the one on the corner has them, and yours doesn’t.'],
        [CALM, 'I made her a cortado. She sat there with it for an hour. And when she left, she told me it was the first one in a year she’d finished... without wanting another.'],
      ] },
    ],
    dirty: [one(ROSA, 'Rosa, behind the bar', WORRIED, 'The queue at the corner was out the door again this morning. I counted it on my way in. I can’t help it.')],
    mid: [one(ROSA, 'Rosa, behind the bar', CALM, 'Somebody asked for me today. By name! Three years at that counter, and nobody ever knew I had one.')],
    clean: [one(ROSA, 'Rosa, behind the bar', CALM, 'I burnt my hand on the steam wand again this morning. And you know what? I was happy about it.')],
    won: [one(ROSA, 'Rosa, behind the bar', CALM, 'They switched it off. The one I trained. I thought I’d feel something... and no. Nothing.')],
  },
  // Inés, a nurse on nights: she comes in only on the night shift (config.js › NIGHT).
  ines: {
    first: {
      who: INES, title: 'Inés, on her break',
      lines: [
        [CALM, 'A black one, please. Strong. I’m on nights, up at the hospital. And between the ward and my bus, yours is the only door with a light on.'],
        [CALM, 'Twelve years of nights, I’ve done. You get to know a city by what comes in before dawn. And for eleven of those years, it was the same as anywhere.'],
        [WORRIED, 'This last year, they come in with their hands shaking. And there’s nothing else wrong with them. “I’m not ill,” they tell me. “It’s just that the kiosk was shut.”'],
        [CALM, 'I write it on the chart anyway. Nobody’s asked me for it. But I’ve never thrown a chart away.'],
      ],
    },
    talks: [
      { who: INES, title: 'Inés and a man who could not sleep', lines: [
        [WORRIED, 'On Tuesday we had a man who hadn’t slept since Saturday. And he only wanted one thing. Not a doctor, no... He wanted the cup from the corner.'],
        [CALM, 'I gave him water, and I sat with him till it passed. It took all night. In the morning he thanked me, very politely... and he went straight down to the kiosk.'],
      ] },
      { who: INES, title: 'Inés counts the beds', lines: [
        [CALM, 'I counted the beds before I came out. I always do. Two of the shaky ones tonight. Two! A month ago I had nowhere to put them.'],
        [CALM, 'One of them asked me where the night nurse gets her coffee. So I told her. I wrote the name of your street on her hand, so she wouldn’t lose it.'],
      ] },
      { who: INES, title: 'Inés and a quiet ward', lines: [
        [CALM, 'It was so quiet up there tonight, I could hear the lift. I’d forgotten it makes a noise!'],
        [WORRIED, 'I’ve still got a year of charts in my locker. All with the same line on them. If anyone ever wants to read them, tell them to ask for Inés. The one on nights.'],
      ] },
    ],
    dirty: [one(INES, 'Inés, on her break', WORRIED, 'Four, before midnight. And it’s only Tuesday. Make it a strong one, please.')],
    mid: [one(INES, 'Inés, on her break', CALM, 'Slow night, up there. Ah... I’d forgotten how much I like a slow night.')],
    clean: [one(INES, 'Inés, on her break', CALM, 'I read a whole chapter of my book tonight, on the ward. Twelve years of nights, and that’s the first one!')],
    won: [one(INES, 'Inés, on her break', CALM, 'They’ve closed the kiosk at the hospital gate. I stood there looking at it for a minute. And then, well... I came here.')],
  },
  // Ofelia, who grows the lot that Beto brings (cafe.js › bringLot): she comes down with it and stays the day.
  ofelia: {
    first: {
      who: OFELIA, title: 'Ofelia, down from the valley',
      lines: [
        [NOTE, 'A woman with a canvas bag at her feet sits very straight at the table with both hands round the cup, and she smells it for a long time before she drinks.'],
        [CALM, 'So this is where my sack ends up. I’m Ofelia. I grow it, up the valley, on my grandfather’s slope. Beto’s been carrying it down for me since long before you.'],
        [CALM, 'The best lot, I bring down myself. I like to see who’s going to drink it. You know how many people have ever asked me to? Very few.'],
        [WORRIED, 'The buyers who come up in the lorries pay by the kilo. They don’t even open the sack. I could fill it with stones, and they’d sign just the same.'],
      ],
    },
    talks: [
      { who: OFELIA, title: 'Ofelia and the price', lines: [
        [CALM, 'You know what they paid me for a kilo this year? Less than you charge for one cup. And I’m not complaining about you, eh? Your price is fair.'],
        [WORRIED, 'They don’t bargain. That’s what I find strange. A person always bargains. These ones send a paper, with the price already on it. And the same paper goes to every farm.'],
      ] },
      { who: OFELIA, title: 'Ofelia and her neighbours', lines: [
        [WORRIED, 'Three farms above mine have sold. Nobody lives there now. The trees are still standing, but a machine does the picking, and it can’t tell a ripe cherry from a green one.'],
        [CALM, 'I told my neighbours about you. Two of them are keeping a lot back this year, like me. It isn’t much. But it’s the best we have.'],
      ] },
      { who: OFELIA, title: 'Ofelia plants a row', lines: [
        [CALM, 'I planted a new row this month, up on the top terrace. It takes four years to give anything, you know. So tell them, down here... somebody up there thinks you’re going to last.'],
        [CALM, 'And when it gives, the first sack is yours. I’ll bring it down myself.'],
      ] },
    ],
    dirty: [one(OFELIA, 'Ofelia, down from the valley', WORRIED, 'The river was brown again, by my farm. I saw it on the way down. It goes to the same sea as yours.')],
    mid: [one(OFELIA, 'Ofelia, down from the valley', CALM, 'They asked for my coffee at the market. By name! I didn’t even know it had one.')],
    clean: [one(OFELIA, 'Ofelia, down from the valley', CALM, 'The lorries didn’t come up this week. It was so quiet in the valley... you could hear people picking.')],
    won: [one(OFELIA, 'Ofelia, down from the valley', CALM, 'No paper this harvest. We set the price ourselves, at my kitchen table. It took us all night! But we set it.')],
  },
};
// What a customer says of a room that opened with the dirt of the day before (cafe.js › grumble).
export const DIRT_SAYS = [
  'Did nobody clean last night?',
  'My shoes are sticking to the floor.',
  'I would drink it here, if the tables were clean.',
  'If the room is like this, how is the kitchen?',
];
// What somebody at a table says after the rival has been on the television ({name}: the company).
export const GOSSIP = [
  'They say {name} is opening another one down the road.',
  'That man from {name} is on every channel again, and have you noticed that he always smiles the same way?',
  'My cousin cannot start the day without one from {name} now, and the odd thing is that he used to hate coffee.',
  'It is cheap at {name}, I will give them that, but have you ever stopped to taste it?',
  'This one is good, I can tell that much, though it does not hit me the way the one from {name} does.',
  'I had a cup here and it was lovely, and I still needed one from {name} afterwards. Is that normal?',
];

export const BETO_SAYS = {
  reviews: {
    who: BETO, title: 'Beto: the fake reviews',
    lines: [
      [WORRIED, 'Hey, we’ve got forty new reviews. All in the same minute. And all of them say our coffee tastes of soap.'],
      [CALM, 'Nobody writes forty reviews in a minute, so we know who it was. The trouble is, while that’s the first thing people read, nobody’s going to leave a tip.'],
      [CALM, 'Just serve a few orders with no mistakes. Real people write reviews too. A few good ones, and the rest get buried.'],
    ],
  },
  supply: {
    who: BETO, title: 'Beto: the supply cut',
    lines: [
      [WORRIED, 'They bought out our supplier this morning. Everything, down to the last sack. The stations on our best method are about to stop.'],
      [CALM, 'It’ll pass when the next load comes in. It’d pass sooner if we kept more in the storeroom, but... well, that’s for next time.'],
      [CALM, 'Or I take the other road and bring some in myself, today. It costs money, but the stations keep going. You tell me.'],
    ],
  },
  blackout: {
    who: BETO, title: 'Beto: the blackout',
    lines: [
      [WORRIED, 'There’s a man at the box on the corner, in power company overalls. And I can tell you, he’s not from the power company.'],
      [CALM, 'When the power goes, everything with a plug stops. But a flame? A flame never needed a plug.'],
      [CALM, 'Moka, cowboy, Turkish, percolator, cuccumella... anything you can make over a flame. In the dark, people pay double for something hot.'],
    ],
  },
  inspector: {
    who: BETO, title: 'Beto: the inspector',
    lines: [
      [WORRIED, 'There’s an inspector on his way. The one who had lunch with their lawyers yesterday. So he already knows what he’s going to find.'],
      [CALM, 'He’ll write you a fine, and he’ll go. Unless you show him one of our proofs. Then you’ll see how quickly he remembers he’s got another appointment.'],
      [CALM, 'Mind you, once you’ve shown it, it’s spent. But don’t worry: every time they try something, they leave us a new one.'],
    ],
  },
  locals: {
    who: BETO, title: 'Beto: trouble at the branches',
    lines: [
      [WORRIED, 'Somebody’s been messing with the branches. Glue in the locks, deliveries sent back, and a queue at every door... of people who don’t order anything.'],
      [CALM, 'While it lasts, there’s no rent coming in. But that’s as bad as it gets. Nobody can close those cafés, and nobody can take them off us.'],
      [CALM, 'Say the word, and I’ll go round them all tonight in the van. It won’t cost you a thing. Just the word.'],
    ],
  },
  prices: {
    who: BETO, title: 'Beto: the price war',
    lines: [
      [WORRIED, 'They’re giving coffee away. Free, on every corner. And they’re opening cafés faster than the paint can dry.'],
      [CALM, 'They can’t keep that up if we grow too. Buy one more of the closed cafés, and you’ll see how they stop.'],
      [CALM, 'Or serve the special of the day, and let the street see it. A queue of people who came because they wanted to... that, they can’t copy.'],
    ],
  },
};

/* What is heard in a tower, the same in every company (tower/game.js › say):
     speakers  Hugo Brandt over the speakers, one line as each floor below his starts,
     block     ...and what he says on floor 8 of a later tower, where Beto is expected,
     manager   a line more on the floor of the general manager,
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
  // Floor 8 of a later tower: what Hugo Brandt orders so that Beto does not come up. He comes up.
  block: [
    'Lock the loading dock. Nobody comes up from the basement today.',
    'Cut the power to the goods lift. Do it now.',
    'Weld the dock door shut. I do not care what it costs.',
  ],
  // Found on the floor of the general manager, after the note of the floor.
  manager: 'On the staff list by the door every name is crossed out but the last one: the general manager.',
  notices: [
    'Smiling is mandatory during service hours.',
    'This floor has gone a whole year without a human error. There are no humans on this floor.',
    'Please report any taste to your supervisor.',
    'Your seat has been reassigned. Thank you for your years of service.',
  ],
  beto: {
    arrive: [
      'Twenty years I’ve been carrying boxes up this building. The goods lift stops at eight.',
      'I’ve never been any higher than this. Come on, let’s see what’s up there.',
    ],
    // A later tower: what he says of what was done to keep him out (`block`, in the same order).
    again: [
      'They locked the loading dock this time. They forgot who’s got the keys.',
      'They cut the power to the lift. I know where the board is: I’m the one who carried it up.',
      'They welded the dock door. It’s a good weld, to be fair. The wall next to it, not so good.',
    ],
    cart: 'Stay close to the cart! It fills your tank. And there’s coffee for you too.',
    box: 'This box says floor ten. Twenty years I’ve been sending up his coffee.',
    left: 'On your left!', right: 'On your right!', behind: 'Behind you!', ahead: 'In front of you!',
  },
};

// The call of the company a save is on. Like the story, the calls start again past the last.
export const callFor = (level) => SCENES.calls[level % SCENES.calls.length];
