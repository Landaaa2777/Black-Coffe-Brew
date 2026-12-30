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
      [CALM, 'You must be the buyer. I am Anselmo, and you will have to forgive the state of the place, because nobody has opened this door in two years.'],
      [CALM, 'I opened it myself every morning for thirty years before that, and in all that time people came in for the coffee and then stayed a while longer for the sea.'],
      [WORRIED, 'Then the chain put a kiosk on every corner, with a cup at half the price and nobody behind the counter to make it, and my tables emptied one by one.'],
      [WORRIED, 'I held on until my suppliers stopped answering the phone, one after another and without a word of explanation, and after that there was nothing left to serve.'],
      [NOTE, 'He takes an envelope from his jacket and turns it over in his hands: it carries a single stamp, MegaBrew Corp., and it has never been opened.'],
      [CALM, 'I never needed to read it to know what they wanted, which was to buy this café and close it, and I would much rather sell it to a barista who lost the apron to one of their machines.'],
      [CALM, 'It needs work and I will not lie to you about that: the light went the winter I closed, the board is in the logistics room at the back, and it has to be mended before anything else.'],
      [NOTE, 'He puts a dented red toolbox in your hands, and it turns out to be heavier than it looks.'],
      [CALM, 'Thirty years of repairs are in that box, so whatever you find broken in there, it will fix. When the light is back, take the boards off the front window and clear the dust, and the neighbourhood will notice.'],
      [CALM, 'My people had to go and find a living somewhere else, and I do not blame them for it, but when they see the lights on again I think some of them will come back.'],
      [CALM, 'That is all I had to say. The key is in the door and the place is yours now, so look after it.'],
    ],
  },
  // The third café: Hugo Brandt sends somebody to sit down in it.
  // The café's people come back one by one, as it comes back to life (idle/world.js › FILMS.arrive).
  tomas: {
    who: TOMAS, title: 'A bicycle stops at the door',
    lines: [
      [NOTE, 'A delivery rider brakes outside with one foot on the kerb, and he looks at the lights for a long moment before he makes up his mind to come in.'],
      [CALM, 'So it is true, then, and somebody has opened it again. I waited these tables for six years, right up to the morning Don Anselmo closed, and I still slow down every time I ride past.'],
      [WORRIED, 'Since then I carry their cups up and down the hill, forty a day, and I have never once drunk one myself, because I have seen the hands of the people who open the door for them.'],
      [CALM, 'If you need somebody, my hands still know where everything is kept in here, so I will leave the bicycle outside and start today, if that suits you.'],
    ],
  },
  betoBack: {
    who: BETO, title: 'Somebody at the door',
    lines: [
      [NOTE, 'A man in a worn cap comes in without quite looking at anything, and goes to the storeroom door as if it had always been his.'],
      [CALM, 'I kept this storeroom for Don Anselmo, and I can see from the door that the sacks are in the wrong order, though that is soon mended. Call me Beto.'],
      [NOTE, 'He does not ask for anything, and on his way in he stops only to straighten a chair.'],
    ],
  },
  rosa: {
    who: ROSA, title: 'A barista asks for work',
    lines: [
      [CALM, 'They say you make it by hand here, so show me your hands before I ask you for anything. Good: those are burns from a steam wand, and nobody gets those from a touch screen.'],
      [WORRIED, 'I ran a MegaBrew counter for three years, until the day they sent a machine and asked me to train it, and the week it had learned everything I knew turned out to be my last.'],
      [WORRIED, 'What I still think about is that it put two pumps of something clear into every cup, after the coffee, and in three years nobody would ever tell me what it was.'],
      [CALM, 'Give me the bar, if you have nobody for it yet, because it has been a long time since I pulled a real shot and I would like to remember how it feels.'],
    ],
  },
  // Eight cafés: the tower sends for the player. Nobody in the lobby; a screen in the meeting room.
  summons: {
    who: BRANDT, title: 'The meeting room, floor 10',
    lines: [
      [NOTE, 'The screen comes on and shows a man in a grey suit, sitting very straight, who does not blink once while he waits for you to sit down.'],
      [CALM, 'Good evening. Thank you for coming. Please take the chair in front of the screen, which has been kept for you. Thank you for coming.'],
      [CALM, 'You have eight cafés now, which nobody in this city has managed since we arrived, and I can say so with confidence because we have measured it.'],
      [CALM, 'Mr. Vidal told you that his offer was the last one you would receive from us, but Mr. Vidal is often wrong, which is why he is not the one speaking to you tonight.'],
      [CALM, 'What I propose is an alliance, in which your name stays on the door exactly as it is and we supply the coffee, the machines and the hours.'],
      [CALM, 'Your income doubles from the first day, as you will read in the second paragraph. It is a good contract, and it is also the only one we offer.'],
      [NOTE, 'A sheet of paper slides out of a slot in the table, and there is a pen already lying beside it.'],
    ],
    replies: ['Sign. It cannot be undone', 'Refuse'], quiet: 2,
    after: [
      [[CALM, 'That is correct. A contract with us cannot be broken, and in time you will see for yourself that it never needs to be.'], [NOTE, 'The screen goes dark before you have put the pen down.']],
      [[CALM, 'I see.'],
        [CALM, 'You drove past a number of closed cafés on your way into this city, the ones with the shutters down, and every one of their owners once sat in the chair you are sitting in now.'],
        [CALM, 'I know your suppliers and I know your landlord, and I know the name of every person who inspects a kitchen in this city. Good evening.'],
        [NOTE, 'The lift is already open when you turn round.']],
    ],
  },
  // The contract, signed: what it takes away, one thing at a time (cafe.js › pactStep).
  pact: [
    { who: TOMAS, sfx: DOOR, title: 'A crate at the door', lines: [
      [WORRIED, 'The money doubled, just as they said it would, and this crate came with it this morning: a machine that carries cups to the tables.'],
      [WORRIED, 'It does not greet anybody and it has not dropped a single thing all day. There was a letter in the crate as well, and it had my name on it.'],
      [CALM, 'I have left the apron on its hook and my bicycle is still outside, so I will be back on the hill by tonight. Please do not call me.'],
    ] },
    { who: ROSA, sfx: DOOR, title: 'Two more crates', lines: [
      [WORRIED, 'One machine for the bar was in the first crate, and I stood and watched it pull a shot and then add two pumps of something clear. I counted them, the way I used to.'],
      [CALM, 'My keys are on the counter. I trained one of those once, and I am not going to do it a second time, not for you and not for anybody.'],
      [NOTE, 'The other crate was for the storeroom, and it is empty already. Nobody is in there now, and the sacks stand in perfect order.'],
    ] },
    { who: CARMEN, title: 'An empty stool', lines: [
      [WORRIED, 'Lucho does not come in any more, as you will have seen from his stool, and Anselmo walked by yesterday and stood at the door for a while, but he did not come in either.'],
      [WORRIED, 'There is a queue outside before you open now, and I would like you to look at their hands while they wait for the first cup. I taught half of those people to read.'],
      [CALM, 'From now on I will cross to the other side of the street when I pass, and you might look out of your own window when you have a moment.'],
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
      [WORRIED, 'So that is what it was. Two pumps into every cup, and for three years I stood beside that machine and watched them go in without ever getting an answer.'],
      [CALM, 'It does wear off, according to their own notes, but it takes twelve days, and the notes do not pretend that any of them are good ones.'],
      [CALM, 'Then somebody has to be open on the thirteenth morning, when those people come out looking for a real coffee, and it may as well be us.'],
    ],
  },
  // The contract refused: the file begins (cafe.js), and its parts come one by one.
  // The last company is bought, and there is another: why there always will be.
  endless: {
    who: BETO, title: 'Beto, with a new invoice',
    lines: [
      [WORRIED, 'There is a new name on the invoices this morning, a company I have never heard of, and it already has more kiosks than the last one had on the day we bought it.'],
      [CALM, 'Rosa has read its notices and she says they are written the way he wrote, word for word. Nobody sits in that chair any more, but the program that sat in it was never switched off, and it goes on founding companies by itself.'],
      [CALM, 'So there will always be another one, I think, for as long as somebody leaves it running. At least we know the way up their towers by now.'],
      [NOTE, 'The next company: in the shop, with the rival.'],
    ],
  },
  file: {
    who: BETO, title: 'Beto, at the kitchen door', sfx: PIN,
    lines: [
      [CALM, 'So you said no to him, up there. Good, but understand that he has only been polite so far, and from today he has no reason to be.'],
      [CALM, 'Everything they do to us leaves something behind, whether it is a false review, an invoice for a load that never came or the card of an inspector, and I want you to keep every piece of it.'],
      [CALM, 'I have put a cork board up by the storeroom for that, and when it is full I know somebody who will print what is on it.'],
      [NOTE, 'The file: in the shop, with the rival.'],
    ],
  },
  carmenList: {
    who: CARMEN, title: 'Doña Carmen, at her table', sfx: PAPER,
    lines: [
      [CALM, 'They tell me you are keeping a file on those people, and if that is true, then this belongs in it more than it belongs in my handbag.'],
      [NOTE, 'It is a school notebook with forty-one names in the careful hand of a teacher, and beside each one she has written who cannot sleep, who cannot stop, and since when.'],
      [WORRIED, 'I taught half of the people on that list to read, so the least I can do for them now is ask you to put it where it will be seen.'],
    ],
  },
  betoCount: {
    who: BETO, title: 'Beto, in the storeroom', sfx: PIN,
    lines: [
      [CALM, 'I count sacks, it is what I do, and lately I have also been counting the ones that are not ours, from the road above their plant.'],
      [CALM, 'A chain of their size can roast so many sacks of coffee in a week, and I have watched three times that weight go in through their gates. Whatever the rest is, it does not come from a farm, and it arrives by the tonne.'],
      [NOTE, 'He pins a sheet of figures to the board, all of it written in pencil, and every column on it adds up.'],
    ],
  },
  vidalBack: {
    who: ENVOY, title: 'Mr. Vidal, without his briefcase', sfx: PAPER,
    lines: [
      [WORRIED, 'Please do not get up, and do not say my name. I am not here this afternoon, and if anybody from the tower should ask you, I never was.'],
      [WORRIED, 'My wife is in the queue at one of our kiosks every morning before it opens. I asked her not to drink it, long ago, and now I watch her hands until she has had the first one.'],
      [WORRIED, 'I have worked for Mr. Brandt for nine years, and in nine years I have never been in a room with him, and I cannot find anybody who has. There is always a screen.'],
      [WORRIED, 'In here are the purchase orders for what goes into the cups besides coffee, and the complaints that were paid to go away. You will find my signature on half of them.'],
      [NOTE, 'He leaves an envelope under the saucer and goes without finishing his cup.'],
    ],
  },
  scandal: {
    who: ROSA, title: 'The television in the room', sfx: STING,
    lines: [
      [NOTE, 'The match on the television is cut short, and in its place a journalist is holding a school notebook up to the camera.'],
      [NOTE, '"Forty-one names from a single street, purchase orders for a compound that is not coffee, and a count of sacks that does not add up."'],
      [WORRIED, 'They will be in the queue at MegaBrew tomorrow morning all the same, every one of them, because knowing about it does not make the hands stop.'],
      [CALM, 'But the people who own it can read a newspaper too, and they are the kind who can be taken to court, so by tonight they will be looking for a way out.'],
      [CALM, 'No serious investor is going to buy a company in that state, but we can: everybody they ever sent home, putting in what we have, with you at the front.'],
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
      [CALM, 'You have three cafés now, and Mr. Brandt has noticed, as he notices everything in this city, so he has sent me here in person to tell you that it was well done.'],
      [CALM, 'He has also sent an offer for all three of them, which I think you will find generous, and which I am asked to say is the last one he will make.'],
      [ANGRY, 'Before you answer, think for a moment of how fragile a café really is: a supplier forgets you one week, an inspector remembers you the next, and a window happens to break in the night.'],
      [CALM, 'Take all the time you need to think it over. And no coffee for me, thank you, it is kind of you to offer, but I have not drunk a cup in years, and never one of ours.'],
    ],
    replies: ['This café is not for sale', 'I will think about it'], quiet: 2,
    after: [
      [[ANGRY, 'He will enjoy hearing that, I am sure, because he keeps a list of the people who have said it to him, and he likes to watch it grow shorter.'], [NOTE, 'The two tables by the wall heard every word of it, and by tonight the whole street will have heard it too.']],
      [[CALM, 'Please do, and take your time over it, because he is a patient man, although I would not advise you to find out exactly how patient.'], [NOTE, 'He leaves a card under the sugar bowl on his way out, and for a while after that nobody bothers you.']],
    ],
  },
  // The cheap beans (config.js › BEANS): the offer, and the day somebody notices.
  beans: {
    who: BETO, title: 'Beto, with an invoice', sfx: PAPER,
    lines: [
      [WORRIED, 'There is a lorry outside that I do not know, with forty sacks at half the price of ours, and I have looked at every label without finding the name of a farm.'],
      [CALM, 'The driver says it is a gift for a chain that is growing, which may be so, although in all my years I have never seen a gift arrive with an invoice.'],
      [WORRIED, 'We would earn more with them, I will not deny it, and I will put them wherever you tell me to, because it is your café and I only carry the sacks.'],
    ],
    replies: ['Take them in: stations earn a quarter more', 'Send them back'], quiet: 2,
    after: [
      [[WORRIED, 'As you say, then. I will put them at the back where they are out of the way, but I am telling you now that I am not going to count these.']],
      [[CALM, 'Good. I had told the driver not to switch his engine off, so it will not take him a minute to be gone.'], [NOTE, 'Word gets round that you sent them back.']],
    ],
  },
  beansNoticed: {
    who: CARMEN, title: 'Doña Carmen, without her cup', sfx: DOOR,
    lines: [
      [WORRIED, 'I have left my cup on the table without finishing it, because it tastes of nothing at all, and yet before it was half gone I already wanted another one.'],
      [WORRIED, 'I know that feeling, although until today I only knew it from watching other people, and I have filled a notebook with their names.'],
      [CALM, 'I am not going to ask you what is in your storeroom, because that is your business. What I am asking is whether you know it yourself.'],
    ],
    replies: ['Throw every sack away', 'Say it is only this month'], quiet: 2,
    after: [
      [[CALM, 'Then I will sit down again and have that coffee now, if you would be so kind, and I mean the other one, the one you used to make.'], [NOTE, 'Beto carries the sacks out by himself, all forty of them, and he whistles the whole way.']],
      [[WORRIED, 'That is exactly what they said too, in their first month, and I remember that most of us believed it.'], [NOTE, 'You can still throw them away: in the shop.']],
    ],
  },
  // The blind tasting: it is asked for in the shop, with the rival.
  duel: {
    who: BRANDT, dark: true, title: 'A tasting, live',
    lines: [
      [CALM, 'A blind tasting, with your cup beside mine on every screen in the city. It is generous of you to ask for it, and we are always glad to be compared.'],
      [CALM, 'There will be three cups, one after another. Mine are always the same, every one of them, in every café and at every hour. Can you say that of yours?'],
      [NOTE, 'Three perfect orders in a row, with no mistakes and the whole tip.'],
    ],
  },
  // Don Anselmo, one line the first time each kind of thing is bought (cafe.js › advice). Until he
  // is back at his table it is read from a card of his, found in the toolbox: `card` says so.
  card: 'Under the tray of the red toolbox there is a card in the handwriting of Don Anselmo.',
  advice: {
    rig: { who: ANSELMO, title: 'Don Anselmo: the rig', lines: [[CALM, 'A rig makes in one step what the hands take six to make. There is no shame in that: it leaves you free to look at whoever is waiting, and no station works without one.']] },
    station: { who: ANSELMO, title: 'Don Anselmo: the stations', lines: [[CALM, 'A station brews by itself all day and goes on while you sleep. I had two, and they paid for the roof, so buy more of them before you buy anything pretty.']] },
    hire: { who: ANSELMO, title: 'Don Anselmo: the people', lines: [[CALM, 'Every person you hire adds a little to all that the café earns. Take the ones who lost an apron to a machine, because they know what it is worth and they will not let you down.']] },
    tech: { who: ANSELMO, title: 'Don Anselmo: the upgrades', lines: [[CALM, 'An upgrade is bought once and it lasts for as long as you keep the café. Start with the grinder, as I did, because everything else hangs from it.']] },
    machine: { who: ANSELMO, title: 'Don Anselmo: the machine', lines: [[CALM, 'My lever teaches patience, and a better machine gives time: the tip holds for longer. Spend that time on the cup and not on the clock.']] },
    freight: { who: ANSELMO, title: 'Don Anselmo: Beto', lines: [[CALM, 'Whatever you put into Beto is well spent. His routes make every station earn more, and what he builds belongs to the chain, so it goes with you to every café you open.']] },
    branch: { who: ANSELMO, title: 'Don Anselmo: the closed cafés', lines: [[CALM, 'Every closed café you buy opens again under your name and multiplies everything you earn, which is why I never dared to buy one. Each one asks for more people, so hire before you sign.']] },
    cafe: { who: ANSELMO, title: 'Don Anselmo: the next branch', lines: [[CALM, 'When you go to open the next branch this one stays open under the same name and pays you a rent. Your machine goes with you, and each new place has a floor upstairs that asks for a better one.']] },
  },
  // A regular gives a face to what each company does, one scene for each company, when the player
  // holds a share of its market (config.js › RIVAL.face). Past the last they start again, like the calls.
  faces: [
    // MegaBrew Corp.: the additive.
    {
      who: LUCHO, title: 'Don Lucho and his daughter',
      lines: [
        [NOTE, 'Don Lucho leaves his stool and comes round to the end of the bar, which he has not done once since the day you opened.'],
        [WORRIED, 'My daughter has four of theirs before noon, and she walks to the kiosk for the first one in the dark, before the baby is awake.'],
        [WORRIED, 'She does not even like it, and she told me so herself. She says that her hands only stop when she has had it, and she laughed when she said it.'],
        [CALM, 'On Sunday I will bring her here and sit her in front of you. Make her one of yours, and do not tell her what it is for.'],
      ],
    },
    // Kolossal Kaffee AG: coffee with no coffee in it.
    {
      who: ANSELMO, title: 'Don Anselmo tastes a cup',
      lines: [
        [NOTE, 'Don Anselmo puts a paper cup from Kolossal Kaffee on the bar, still full, and pushes it toward you with one finger.'],
        [CALM, 'I bought it on my way here, out of curiosity. Thirty years behind this bar, and I could not tell you what country it is from, or what year.'],
        [WORRIED, 'Then I remembered. When I was a boy and there was no money, my mother toasted barley in a pan and called it coffee, and it tasted exactly like this.'],
        [ANGRY, 'She never charged anybody for it, and she never wrote arabica on the tin.'],
      ],
    },
    // Grupo Tueste Negro: the growers.
    {
      who: CARMEN, title: 'Doña Carmen and a letter',
      lines: [
        [NOTE, 'Doña Carmen unfolds a letter on the table and flattens it with both hands, the way she must have flattened a thousand exercise books.'],
        [CALM, 'A girl I taught grows coffee up the valley now, on the land her grandfather cleared. She writes to me at every harvest, and her letters used to be long.'],
        [WORRIED, 'This one is four lines. Grupo Tueste Negro took the whole crop, and what they paid her with was a paper that says how much she owes them for the sacks.'],
        [ANGRY, 'She says they roast all of it black, the good with the mouldy, so that nobody can tell which was hers. I taught that child to write her name.'],
      ],
    },
    // Bean Empire Ltd.: one signature.
    {
      who: LUCHO, title: 'Don Lucho and three letters',
      lines: [
        [NOTE, 'Don Lucho takes three letters out of his jacket, soft at the folds, and holds them one over another against the light of the window.'],
        [CALM, 'The harbour was sold three times in ten years, to three companies with three names, and each of them wrote to tell me that my mooring would cost more.'],
        [WORRIED, 'Look at the signature through the paper. It is the same on all three, and I do not mean alike: I mean that it does not move by the width of a hair.'],
        [WORRIED, 'I have signed the book at the harbour office every morning for forty years, and never once the same way twice. No hand does that. So whose is it?'],
      ],
    },
  ],
  calls: [
    // MegaBrew Corp.: a kind offer.
    {
      who: BRANDT, dark: true,
      title: 'A call from MegaBrew',
      lines: [
        [CALM, 'This is Hugo Brandt, of MegaBrew. I am told that the old man has sold at last, which is a pity, because I was just about to be generous with him.'],
        [CALM, 'I will be generous with you instead, so name a price for the bar and we need never speak again. You may even keep the apron.'],
      ],
      replies: ['Tell him no', 'Say nothing', 'Say yes'], quiet: 2, yes: 3,
      after: [
        [[ANGRY, 'No. That is a word people say to me once, and I have noticed that they do not find a second occasion.'], [NOTE, 'He hangs up.']],
        [[CALM, 'You have nothing to say, I see. The old man taught you that, and it served him for a while, but it did not last for him either.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Yes. I hear that word less often than you would think, and I will admit that I had prepared nothing to say after it. A car will come for the keys in the morning.'], [NOTE, 'He hangs up, and for once the line sounds pleased.']],
      ],
    },
    // Kolossal Kaffee AG: somebody else, with the same voice.
    {
      who: BRANDT, dark: true, guise: MOUSTACHE,
      title: 'A call from Kolossal Kaffee',
      lines: [
        [CALM, 'Good evening. I am the new CEO of Kolossal Kaffee, and I want to be clear from the start that you and I have never spoken before.'],
        [CALM, 'I admire small businesses like yours, so much that I have started to collect them. Shall we agree on a price while it is still a pleasant evening?'],
      ],
      replies: ['Tell him no', 'Say nothing', 'Say yes'], quiet: 2, yes: 3,
      after: [
        [[ANGRY, 'A no. How familiar that sounds, or rather how familiar I am told it would sound, since of course I was not there to hear the last one.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Silence. How familiar that is, or rather how familiar I am told it would be, since of course I was not there the last time.'], [NOTE, 'He hangs up.']],
        [[CALM, 'A yes, and at the first time of asking. The owner before you kept my predecessor waiting a whole season, or so I am told. The papers will reach you tonight.'], [NOTE, 'He hangs up, and for once the line sounds pleased.']],
      ],
    },
    // Grupo Tueste Negro: no offer, only what he knows.
    {
      who: BRANDT, dark: true, guise: HAT,
      title: 'A call from Grupo Tueste Negro',
      lines: [
        [CALM, 'This is Don Hugo speaking, and you can put the pen down, because I am not calling to offer you anything this time.'],
        [CALM, 'You open at dawn and you grind by hand, your supplier comes in by the north road, and the drawer of your till sticks unless it is pushed from the left.'],
        [ANGRY, 'I do not want anything from you tonight. I only wanted you to know how much I know, and to wonder who told me.'],
      ],
      replies: ['Tell him you know about him too', 'Say nothing'], quiet: 2,
      after: [
        [[ANGRY, 'Then we understand each other, you and I, which is rare. Sleep well tonight. I never do.'], [NOTE, 'He hangs up.']],
        [[CALM, 'Good, say nothing and go on listening, it is what I would do in your place. Sleep well tonight. I never do.'], [NOTE, 'He hangs up.']],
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
        [[ANGRY, 'There are ten floors between your mouth and my chair. Come up every one of them and say it to my face.'], [NOTE, 'He hangs up.']],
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
      [WORRIED, 'Listen to me for a minute. They have started sending their machines to stand in our queue, dressed like anybody else, and they order, they watch how it is made, and they go back and tell.'],
      [CALM, 'You can tell them apart if you look: they do not blink, they ask for their coffee in millilitres, and they are holding the exact coins before you have told them the price.'],
      [CALM, 'Anybody can have one odd habit, so do not judge on that alone. Two odd things and it is not a person: look with V, turn it away with N, and I will keep the proof.'],
      [WORRIED, 'If you serve one of them, the rival gets ahead of us for a while, and if you turn away a real customer by mistake, the whole street hears of it before the day is out.'],
    ],
  },
};

// Beto in the storeroom, when the player goes and talks to him: the first time, then one of `again`.
export const BETO_HELLO = {
  first: {
    who: BETO, title: 'Beto, in the storeroom',
    lines: [
      [CALM, 'Oh, hello, I did not hear you come in. I am Beto, as I think I said, and I am here to help you with whatever needs carrying.'],
      [CALM, 'I carry the sacks in and I count them, and some days I count them twice over, not because I got it wrong but because I like to be sure.'],
      [WORRIED, 'If something you ordered does not arrive, tell me before you tell anybody else, because I know people on that road. Well, to be honest, I mostly know their lorries.'],
    ],
  },
  again: [
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'I am still here, as you can see, and still counting.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'The sacks are fine. I asked them.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[WORRIED, 'Somebody moved my stool in the night, and I was going to tell you about it, but it was me. I remember now.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'Do you need a sack? I have sacks.']] },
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
        [CALM, 'Black and no sugar for me. Anselmo knew it without my asking for thirty years, and I expect you will have learnt it by the end of the week.'],
        [CALM, 'I spent forty years on a boat under this cliff, bringing up sole and sea bass and the odd octopus, and most days I had sold half of it before I reached the top of the steps.'],
        [WORRIED, 'Then they built that plant out on the point, and the nets started to come up lighter every season. These days I mostly fish for plastic, and I have become rather good at it.'],
        [CALM, 'I still come up here for the view, out of habit more than anything, so do me a kindness and do not tell me that it has changed.'],
      ],
    },
    dirty: [
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'The water was brown again this morning, all the way out to the rocks, and about the same brown as the coffee they sell.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'I took the boat out at dawn and I brought it back at noon, and I am afraid that is the whole of what I caught today.'),
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'Do you know what a pelican does when it gives up on a place? It moves to another beach, and I have been counting how few are left on ours.'),
    ],
    mid: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'I could see the bottom near the rocks today, sand and stones and all, for the first time in more years than I like to count.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'There is less smoke over the point this week, unless it is my eyes that are going, and at my age it could well be either of the two.'),
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'A boy on the beach asked me whether there had ever been fish here, and the only answer I had for him was a photograph from my wallet.'),
    ],
    clean: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'I caught two sea bass this morning, two of them in the same hour, and I threw one back because it seemed only polite.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'The pelicans are back on the rocks, as loud and as greedy as they ever were, and I have never seen anything so beautiful.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'Keep selling your coffee and do not let anybody hurry you, because the way I count it, every cup of yours is one that they do not sell.'),
    ],
    won: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'The stacks on the point are cold now. I did not want to take the word of a newspaper, so I rowed past them this morning to make sure.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'My grandson says he wants to learn the nets, and I told him he would have to ask the sea first, the way I did, but that I thought it might say yes.'),
    ],
  },
  anselmo: {
    first: {
      who: ANSELMO, title: 'Don Anselmo, at his old table',
      lines: [
        [CALM, 'Do not get up for me, please. I am a customer now, and after thirty years on the other side of that bar I always wanted to know what it felt like.'],
        [CALM, 'You have cleaned all of it, I see, even the corner by the television, which is more than I ever did, because in thirty years I never once got to that corner.'],
        [WORRIED, 'I nailed that window shut myself, the year the plant went up on the point, because I found that I could not serve a cup of coffee with that standing in front of me.'],
        [CALM, 'Whatever you decide to do next, somebody is going to tell you that it cannot be done. They told me the same for thirty years, and I opened the door every morning anyway.'],
      ],
    },
    talks: [
      { who: ANSELMO, title: 'Don Anselmo and the cups', lines: [
        [CALM, 'I knew every one of them by what they drank before I knew their names: the cortado by the wall, the two blacks at the bar. Learn the cups first, and the names come by themselves.'],
        [CALM, 'When one of them stops coming, do not tell yourself that he has moved away. Go and find out, because the day I stopped asking was the day I began to lose them.'],
      ] },
      { who: ANSELMO, title: 'Don Anselmo and the year he closed', lines: [
        [WORRIED, 'I did not close because of the money, whatever they say on this street. The money was bad, but it had been bad before and I had stayed open.'],
        [WORRIED, 'I closed the morning my oldest customer walked past the door with one of their cups in his hand and did not look in. He was not being rude. He simply did not see the café any more.'],
      ] },
      { who: ANSELMO, title: 'Don Anselmo and an old customer', lines: [
        [CALM, 'He came in yesterday, the one I told you about. He sat down where he always sat and asked for a black, and his hand shook a little when he picked it up.'],
        [CALM, 'I did not say a word about the years in between, and neither did he. That is what a café is for.'],
      ] },
    ],
    dirty: [
      one(ANSELMO, 'Don Anselmo, at his old table', WORRIED, 'They telephoned me too, at the start, and it was a very polite voice, so polite and so even that I remember thinking nobody speaks like that for a whole call.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'When they offer you a good price for this place, do not ask yourself whether it is enough. Ask yourself what it is that they are really buying.'),
    ],
    mid: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'The room sounds right again, with the cups and the chairs and somebody laughing at the back, and I had forgotten how much of a café is its sound.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Tomás tells me that you count the till every night before you lock up. That is good, and I say so as a man who never did it once.'),
    ],
    clean: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'I walked the whole length of the cliff this morning, as far as the point and back, which I had not felt like doing in a good many years.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'By my count you now have more cafés than I ever had chairs, and I am still deciding whether that makes me proud or only old.'),
    ],
    won: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'I would like to see that plant dark with my own eyes before I believe it, so if you have a minute, walk me out to the terrace.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Thirty years I kept that door, and there were mornings when I could not have told you why. Now I can, and it was worth it.'),
    ],
  },
  carmen: {
    first: {
      who: CARMEN, title: 'Doña Carmen, by the wall',
      lines: [
        [CALM, 'So the lights are on again in here. I live across the park, you see, and from my kitchen I notice most of what goes on along this street.'],
        [CALM, 'I taught at the school on the hill for thirty years, so half of this district learnt to read sitting in front of me, and I still know most of them by name.'],
        [WORRIED, 'Lately half my street cannot get through a morning without the cup from the corner, and their hands are not steady until they have had it. Nobody else writes that down, so I do.'],
        [CALM, 'I will have a cortado, whenever you can get to it. I am in no hurry at all, and to tell you the truth I never was.'],
      ],
    },
    dirty: [
      one(CARMEN, 'Doña Carmen, by the wall', WORRIED, 'There are three more on my street this week who cannot sleep, and I have added them to the list that I keep.'),
      one(CARMEN, 'Doña Carmen, by the wall', ANGRY, 'They have painted the plant white, every wall of it, as if the colour had ever been what was wrong with it.'),
      one(CARMEN, 'Doña Carmen, by the wall', WORRIED, 'I wrote to the council again about the water, three pages in my best hand, and what they sent me back was a leaflet about recycling.'),
    ],
    mid: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'The air was better on Sunday than it has been all year, so I opened every window in the house and left them open until dark.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'They are talking about your coffee at the market now, and when they do I say nothing at all, I only stand there with my basket and smile.'),
    ],
    clean: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'I could see the island from my kitchen window today, as clear as a drawing, and I am ashamed to say I had forgotten it was there.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'My list is shorter this month than it was the last, and of all the numbers people quote at me, that is the only one I care about.'),
    ],
    won: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'The plant is quiet at last, so quiet that last night I slept with the window open, and I woke up to the sound of the sea.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'My list was on the television, in my own handwriting, and I thought it was about time that somebody other than me had read it.'),
    ],
  },
  // Rosa, behind the bar of the room from the day she is hired (idle/customers.js › staff).
  rosa: {
    first: {
      who: ROSA, title: 'Rosa, behind the bar',
      lines: [
        [CALM, 'The grinder was set too fine, so I moved it one mark. You will not mind, and by tomorrow you will think that you did it yourself.'],
        [CALM, 'For three years I made a hundred cups an hour and never once tasted what I sold. Here I taste every one of them, and I am slower for it, and nobody has complained.'],
      ],
    },
    talks: [
      { who: ROSA, title: 'Rosa and the machine she trained', lines: [
        [WORRIED, 'I walked past my old counter yesterday. The machine I trained was there, wiping the steam wand twice after every cup, the way I do, and for the same reason, which is none at all.'],
        [CALM, 'It did not know me, of course. I cannot tell you why I stood there and waited to see whether it would.'],
      ] },
      { who: ROSA, title: 'Rosa and four letters', lines: [
        [CALM, 'Four of the girls from my year at MegaBrew have written to me. They have heard that there is a bar in this city where a person still pulls the shot.'],
        [CALM, 'I said that I would ask you. I am asking you now, and you do not have to answer today: only remember them the next time you open a door.'],
      ] },
      { who: ROSA, title: 'Rosa and the two pumps', lines: [
        [WORRIED, 'A woman came in today and asked me for the two pumps. She did not know what they were either. She only knew that the coffee at the corner has them, and that ours does not.'],
        [CALM, 'I made her a cortado, and she sat with it for an hour. She told me it was the first cup in a year that she had finished without wanting another one at once.'],
      ] },
    ],
    dirty: [one(ROSA, 'Rosa, behind the bar', WORRIED, 'The queue at the corner was out of the door again this morning. I counted it on my way in, out of habit.')],
    mid: [one(ROSA, 'Rosa, behind the bar', CALM, 'Somebody asked for me by name today. Three years at that counter, and nobody there ever knew that I had one.')],
    clean: [one(ROSA, 'Rosa, behind the bar', CALM, 'I burnt my hand on the wand again this morning, and I was glad of it.')],
    won: [one(ROSA, 'Rosa, behind the bar', CALM, 'They have switched off the one I trained. I thought that I would feel something about it, and I do not.')],
  },
  // Inés, a nurse on nights: she comes in only on the night shift (config.js › NIGHT).
  ines: {
    first: {
      who: INES, title: 'Inés, on her break',
      lines: [
        [CALM, 'A black one, please, and strong. I am on nights at the hospital on the hill, and yours is the only door with a light in it between the ward and my bus.'],
        [CALM, 'I have done twelve years of nights. You come to know a city by what brings its people in before dawn, and for eleven of those years it was the same things as anywhere.'],
        [WORRIED, 'This last year they come in with their hands shaking and nothing else the matter with them. They are not ill, they tell me: they only could not get to the kiosk before it shut.'],
        [CALM, 'I write it on the chart all the same. Nobody has asked me for it yet, but I have never thrown a chart away.'],
      ],
    },
    talks: [
      { who: INES, title: 'Inés and a man who could not sleep', lines: [
        [WORRIED, 'We had a man in on Tuesday who had not slept since Saturday. He asked for one thing only, and it was not a doctor: he wanted the cup from the corner.'],
        [CALM, 'I gave him water and sat with him until it passed, which took the whole of the night. In the morning he thanked me, and he went straight down the hill to the kiosk.'],
      ] },
      { who: INES, title: 'Inés counts the beds', lines: [
        [CALM, 'I counted the beds before I came out, as I always do. There were two of the shaking ones tonight, and a month ago I could not have told you where to put them all.'],
        [CALM, 'One of them asked me where the night nurse gets her coffee. I told her, and I wrote the name of your street on the back of her hand so that she would not lose it.'],
      ] },
      { who: INES, title: 'Inés and a quiet ward', lines: [
        [CALM, 'The ward was so quiet tonight that I heard the lift. I had forgotten that it makes a noise.'],
        [WORRIED, 'I still have a year of charts in my locker, and every one of them has the same line on it. If anybody ever wants to read them, tell them to ask for Inés, on nights.'],
      ] },
    ],
    dirty: [one(INES, 'Inés, on her break', WORRIED, 'Four of them before midnight, and it is only Tuesday. Make it a strong one.')],
    mid: [one(INES, 'Inés, on her break', CALM, 'It was a slow night up there, and I had forgotten how much I like a slow night.')],
    clean: [one(INES, 'Inés, on her break', CALM, 'I read a whole chapter of my book on the ward tonight. Twelve years of nights, and it is the first.')],
    won: [one(INES, 'Inés, on her break', CALM, 'They have closed the kiosk at the hospital gate. I stood and looked at it for a minute, and then I came here.')],
  },
  // Ofelia, who grows the lot that Beto brings (cafe.js › bringLot): she comes down with it and stays the day.
  ofelia: {
    first: {
      who: OFELIA, title: 'Ofelia, down from the valley',
      lines: [
        [NOTE, 'A woman with a canvas bag at her feet sits very straight at the table with both hands round the cup, and she smells it for a long time before she drinks.'],
        [CALM, 'So this is where my sack went. I am Ofelia, and I grow it up the valley, on the slope my grandfather cleared. Beto was carrying it down for me long before you came.'],
        [CALM, 'I come down with the best lot myself, once it is picked, because I like to see who is going to drink it. You would be surprised how few people have ever asked me to.'],
        [WORRIED, 'The buyers who come up in the lorries pay by the kilo and never open a sack. I could fill them with stones, and they would sign for it just the same.'],
      ],
    },
    talks: [
      { who: OFELIA, title: 'Ofelia and the price', lines: [
        [CALM, 'Do you know what they paid me for a kilo this year? Less than you ask for one cup, and I am not complaining of your price, which is a fair one.'],
        [WORRIED, 'They do not bargain, and that is the odd thing, because a man bargains. These send a paper with the price already on it, and the same paper goes to every farm in the valley.'],
      ] },
      { who: OFELIA, title: 'Ofelia and her neighbours', lines: [
        [WORRIED, 'Three farms above mine have sold, and nobody lives on them now. The trees are still there, picked by a machine that does not know a ripe cherry from a green one.'],
        [CALM, 'I told my neighbours about your café, and two of them are keeping a lot back this year, as I do. It is not much, but it is the best of what we have.'],
      ] },
      { who: OFELIA, title: 'Ofelia plants a row', lines: [
        [CALM, 'I planted a new row on the top terrace this month. A coffee tree takes four years to give anything, so you can tell them in the city that somebody up there thinks you will last.'],
        [CALM, 'When it gives, the first sack is yours, and I will bring it down myself.'],
      ] },
    ],
    dirty: [one(OFELIA, 'Ofelia, down from the valley', WORRIED, 'The river by my farm ran brown again on the way down. It goes to the same sea as yours.')],
    mid: [one(OFELIA, 'Ofelia, down from the valley', CALM, 'They asked for my coffee by name at the market. I did not know that it had one.')],
    clean: [one(OFELIA, 'Ofelia, down from the valley', CALM, 'The lorries did not come up this week, and the valley was so quiet that I could hear the picking.')],
    won: [one(OFELIA, 'Ofelia, down from the valley', CALM, 'They sent no paper this harvest. We set the price ourselves, at my kitchen table, and it took us all night.')],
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
      [WORRIED, 'Boss, forty reviews of the café went up in the same minute this morning, and every one of them says that our coffee tastes of soap.'],
      [CALM, 'No person writes forty reviews in a minute, so we know who sent them, and nobody is going to leave a tip while those are the first thing they read.'],
      [CALM, 'Serve a few orders with nothing wrong in them, because real people write reviews too, and enough of theirs will bury the rest.'],
    ],
  },
  supply: {
    who: BETO, title: 'Beto: the supply cut',
    lines: [
      [WORRIED, 'They bought the whole load from our supplier this morning, every sack he had, so the stations of our best method are about to stop.'],
      [CALM, 'It will pass by itself when the next load comes in, and it would pass sooner if we kept more in the stockroom.'],
      [CALM, 'Or I can take the other road today and bring some in myself, which costs money but keeps the stations going. It is your call.'],
    ],
  },
  blackout: {
    who: BETO, title: 'Beto: the blackout',
    lines: [
      [WORRIED, 'There is a man in the overalls of the power company at the box on the corner, and I can tell you that he is not from the power company.'],
      [CALM, 'When the light goes, everything in here with a plug is going to stop, but a flame has never needed a plug.'],
      [CALM, 'Moka, cowboy, Turkish, percolator, cuccumella: anything you can make over a flame, and people will pay double for a hot coffee in the dark.'],
    ],
  },
  inspector: {
    who: BETO, title: 'Beto: the inspector',
    lines: [
      [WORRIED, 'An inspector is on his way here, the one who had lunch with their lawyers yesterday, so he already knows what he is going to find.'],
      [CALM, 'He will write out a fine and leave, unless you show him one of the proofs we keep, in which case he will suddenly remember another appointment.'],
      [CALM, 'A proof that has been shown is a proof spent, mind you, but every sabotage we answer leaves us with a new one.'],
    ],
  },
  locals: {
    who: BETO, title: 'Beto: trouble at the branches',
    lines: [
      [WORRIED, 'Somebody has been at our branches: the locks are glued, the deliveries are sent back, and at each door there is a queue of people who order nothing.'],
      [CALM, 'No rent will come in from them while it lasts, but that is the worst of it, because nobody can close those cafés and nobody can take them from us.'],
      [CALM, 'Say the word and I will go round all of them with the van tonight, and it will cost you nothing but the word.'],
    ],
  },
  prices: {
    who: BETO, title: 'Beto: the price war',
    lines: [
      [WORRIED, 'They are giving coffee away on every corner, and opening cafés as fast as they can paint them.'],
      [CALM, 'They cannot keep that up for long if we grow as well, so buy one more closed café and you will see them stop.'],
      [CALM, 'Or serve the special of the day and let the street see it, because a queue of people who chose to be there is the one thing they cannot copy.'],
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
      'Twenty years carrying boxes up this building. The goods lift stops at eight.',
      'I never delivered anything above this floor. Let us see what is up there.',
    ],
    // A later tower: what he says of what was done to keep him out (`block`, in the same order).
    again: [
      'They locked the loading dock this time. They forgot who has the keys.',
      'They cut the power to the goods lift. I know where the board is: I carried it up.',
      'They welded the dock door, and it is a good weld. The wall beside it was not as good.',
    ],
    cart: 'Stay close to the cart: it fills your tank, and there is coffee for you too.',
    box: 'The box on top says floor ten. I carried his coffee up for twenty years.',
    left: 'On your left!', right: 'On your right!', behind: 'Behind you!', ahead: 'In front of you!',
  },
};

// The call of the company a save is on. Like the story, the calls start again past the last.
export const callFor = (level) => SCENES.calls[level % SCENES.calls.length];
