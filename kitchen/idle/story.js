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
      'A customer claims that MegaBrew coffee is making her ill, and that makes three complaints so far this week.',
      'Hugo Brandt, the head of MegaBrew, said on the radio that nobody is forced to drink his coffee, and that people come back on their own.',
      'The shareholders of MegaBrew want to sell before the audit begins, while Brandt and his board have locked themselves in the tower.',
    ],
    // What it says on the radio between the news, by how much of the market it has lost (config.js › RADIO).
    ads: [
      'MegaBrew is the taste the whole city comes back for. Find us on every corner and get your second cup at half price.',
      'At MegaBrew your second cup is free today, and so is your third. It has been tested, it has been approved and there is nothing to worry about.',
      'This week every cup at MegaBrew is free. Please come back, because you always used to come back.',
    ],
    intro: 'The shareholders have sold, but Hugo Brandt and his board will not let the auditors in because they would find the additive. No people work in the tower any more, there are only ten floors of robots in suits, with Brandt at the very top. Your coffee is fresh and very hot, so throw it at them.',
    memos: [
      'In reception there is a note asking staff to walk any visitor who asks about the additive to the exit.',
      'In sales, the goal written on the wall is to sell more cups, whatever is in them.',
      'In marketing they are reviewing a new slogan, which says that one cup will never feel like enough.',
      'In accounting, the bribes are written down as if they were coffee tastings.',
      'In the legal department there is a folder of complaints from customers who could not give up the coffee, and all of them were settled quietly.',
      'In purchasing they order the cheapest beans on the market, because with the additive people come back anyway.',
      'Floor seven is the laboratory, and the report is very clear: the additive does not improve the taste, what it does is make people need the next cup. On top there is a stamp that forbids sharing it.',
      'In compliance they used to pay the inspectors, and they still keep the receipts.',
      'In the boardroom are the minutes in which everybody signed that they had to keep selling.',
      'At the very top is the office of the chief executive. Hugo Brandt has not slept for years, and he has had far too much coffee.',
    ],
    boss: 'You have thrown coffee at my staff. They are robots because they cost less than a barista, and that was always the idea.',
    won: 'The additive has been taken off the shelves, and now the MegaBrew cafés serve honest coffee. Brandt got away down the same goods lift that Beto came up in, and where he stood there is a dark stain that smells of burnt coffee. Your income is ×{x} for good.',
  },
  // Kolossal Kaffee AG: coffee with no coffee in it.
  {
    news: [
      'A customer took a cup from Kolossal Kaffee to a neighbourhood café to ask what it was, and they did not know either.',
      'Kolossal Kaffee has presented its new chief executive, who looks a lot like Hugo Brandt, but with a moustache.',
      'A laboratory tested a bag of Kolossal Kaffee and found no coffee in it. The shareholders are already selling, and the board has locked itself in the tower.',
    ],
    // What it says on the radio between the news, by how much of the market it has lost (config.js › RADIO).
    ads: [
      'With Kolossal Kaffee you get more cup for your money. It is bigger, it is darker and it is ready before you finish ordering it.',
      'Kolossal Kaffee now comes with real coffee flavour, and our new director drinks it in front of the cameras every morning.',
      'Bring us an empty cup from any small café and at Kolossal Kaffee we will fill it twice. Just do not ask us what is in it.',
    ],
    intro: 'Kolossal Kaffee sells husks, barley and brown dye as if they were pure arabica, and its new chief executive is Hugo Brandt with a moustache. Another ten floors of robots are waiting for you, and he has had even more coffee than last time.',
    memos: [
      'In reception there is a sign that says pure arabica, and underneath, in very small print, it explains that it is pure in spirit.',
      'In sales there is a script for complaints, and it tells them to explain to the customer that this is what real coffee tastes like.',
      'In marketing they keep the photo of the farm that is on the posters. They bought that photo, and where the farm should be there is a car park.',
      'In accounting there is not one single invoice for coffee beans in the whole year.',
      'In the legal department they are registering the word coffee as a trademark, so that it no longer has to be a plant.',
      'In purchasing, the latest orders are for barley, husks and brown dye.',
      'On the laboratory board there is a recipe with no coffee in it, and at the end somebody has written that they still need to add the smell.',
      'In compliance there is the seal of quality, which they print themselves in the basement.',
      'The minutes of the board state that nobody in this building drinks what they sell.',
      'Hugo Brandt is waiting upstairs with his new moustache, and in his cup is the only real coffee in the whole building.',
    ],
    boss: 'You and I have never met, because I am new here. And stop looking at my moustache.',
    won: 'The Kolossal Kaffee cafés now serve coffee made from coffee. The moustache stayed on the floor, but Brandt did not, and he left the same dark stain with its smell of burnt coffee. Your income is ×{x} for good.',
  },
  // Grupo Tueste Negro: the growers.
  {
    news: [
      'A coffee grower says that Grupo Tueste Negro took her whole harvest and that, according to the company, she is the one who still owes them money.',
      'Grupo Tueste Negro has presented its founder, Don Hugo, a man in a hat who looks far too much like Hugo Brandt.',
      'Coffee growers are marching against Grupo Tueste Negro. While its shareholders sell, Don Hugo has locked himself in the tower.',
    ],
    // What it says on the radio between the news, by how much of the market it has lost (config.js › RADIO).
    ads: [
      'The coffee of Grupo Tueste Negro goes from our farms to your cup, and every grower is part of the family.',
      'If you saw coffee growers protesting in the street, do not believe them, because they are actors. Ours at Grupo Tueste Negro are happy, and today you get two bags for the price of one.',
      'Grupo Tueste Negro gives you three bags for the price of one while the harvest lasts, and Don Hugo asks you personally not to listen to the protesters.',
    ],
    intro: 'Grupo Tueste Negro keeps the harvests and pays for them with debts, and then it roasts the beans until they are black so that nobody notices. Don Hugo is Brandt in a hat, and he is waiting above another ten floors of robots, faster than ever.',
    memos: [
      'In reception there are photos of coffee growers smiling, and none of them was ever asked for permission.',
      'In sales, the labels say fair trade, but Fair is only the name of the brand.',
      'In marketing they are preparing a campaign that says every bean has a story, and the stories are made up right here.',
      'In accounting you can see that every grower ends the year owing the company more than they are paid for their harvest.',
      'In the legal department, the contracts are forty pages long and the growers are given one day to sign them.',
      'In purchasing, the price they pay for each sack has not changed in twenty years.',
      'Mouldy beans go into the roaster, but since everything comes out black, nobody can tell.',
      'In compliance is the office of the farm inspector, who never once left this floor.',
      'In the boardroom there is a map with pins in it, marking the next farms they plan to take.',
      'Hugo Brandt is waiting upstairs, in a hat this time, and he is drinking the best of the harvest himself.',
    ],
    boss: 'Don Hugo does not run, he just walks very fast.',
    won: 'The farms belong to their growers again, and Grupo Tueste Negro finally pays them for what it roasts. The hat is yours, but Brandt has gone again, and he left the same stain and a cup that he never touched. Your income is ×{x} for good.',
  },
  // Bean Empire Ltd.: the owner of the other three.
  {
    news: [
      'The papers that came out of the three towers carry the same seal, that of a company called Bean Empire.',
      'Hugo Brandt appeared on every screen to say that Bean Empire is coffee, and that without him we will all end up drinking tea.',
      'The shareholders of Bean Empire are selling everything, and Brandt has no other company left to run to, only his tower.',
    ],
    // What it says on the radio between the news, by how much of the market it has lost (config.js › RADIO).
    ads: [
      'You have always drunk Bean Empire coffee, whatever it says on your cup.',
      'Bean Empire is one company with one cup and one price. There is no other coffee, and the idea was always that there should not be.',
      'Without Bean Empire everybody will end up drinking tea, so come back. This message will repeat. Come back. This message will repeat.',
    ],
    intro: 'Bean Empire always owned the other three companies, and its chief executive is Hugo Brandt, this time with no disguise. He has nowhere left to run and he still has not stopped drinking coffee. These are the last ten floors.',
    memos: [
      'In the bin in reception there are three torn logos, those of MegaBrew, Kolossal Kaffee and Tueste Negro.',
      'In sales they used one price list for all three companies, and the same hand signed all of it.',
      'In marketing there are sketches of the next brands, and behind all of them is the same company.',
      'In accounting you can see that the fines of all three companies were paid from one account.',
      'In the legal department there is a folder for each company you bought, and a much thicker one about you.',
      'In purchasing they cancelled an order of your beans, because they cost what coffee really costs.',
      'In the laboratory they tried to copy your coffee, and the last note says that there is no way to make it cheaply.',
      'In compliance there is a list of inspectors, with what it costs to buy each one.',
      'In the boardroom there are only empty chairs, because everybody resigned by letter.',
      'Hugo Brandt is waiting upstairs with no disguise, and he has not slept since the first tower.',
    ],
    boss: 'I have no towers left, and no names. There is only me, and I have had forty cups today.',
    won: 'Bean Empire is yours, but there is nobody to take to court, because Hugo Brandt died eight years ago and the machine in his chair went on signing for him. The ones who will have to answer are the shareholders, who are real people. The plant is dark, the sea is clearing and every café in the city serves honest coffee. Your income is ×{x} for good.',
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
      [CALM, 'So you’re the one who’s buying the café. I’m Anselmo, and I’m sorry about the mess, but nobody’s opened this door in two years.'],
      [CALM, 'For thirty years I opened it myself every morning, and the people who came in for a coffee always ended up staying for the sea.'],
      [WORRIED, 'It all changed when the chain came and put a kiosk on every corner, at half the price and with nobody serving. That’s when my tables started to empty.'],
      [WORRIED, 'I held on as long as I could, until my suppliers stopped answering the phone and never told me why. And without coffee, no café can hold on.'],
      [NOTE, 'He takes an envelope with the seal of MegaBrew Corp. out of his pocket, never opened, and turns it over in his hands as he talks.'],
      [CALM, 'I never opened it because I know what they want, and it’s to buy my café so they can close it. That’s why I’d rather sell it to somebody who lost their job to one of those machines.'],
      [CALM, 'I won’t lie to you, it needs a lot of work. The power went out the winter I closed, and the fuse box is at the back, in the logistics room, so I’d start there.'],
      [NOTE, 'He hands you a dented red toolbox that weighs a good deal more than it looks.'],
      [CALM, 'I kept this place standing with those tools for thirty years, so they’ll serve you well. Once you’ve got light, take the boards off the window and give it all a good clean, and you’ll see that the neighbourhood notices.'],
      [CALM, 'The people who worked with me had to make a living somewhere else, and I don’t blame them. But I know them, and when they see the lights on, more than one will want to come back.'],
      [CALM, 'Well, that’s everything. The key is in the door and the café is yours now, so take good care of it for me.'],
    ],
  },
  // The third café: Hugo Brandt sends somebody to sit down in it.
  // The café's people come back one by one, as it comes back to life (idle/world.js › FILMS.arrive).
  tomas: {
    who: TOMAS, title: 'A bicycle stops at the door',
    lines: [
      [NOTE, 'A delivery rider stops his bicycle at the door and looks at the lights for a good while before he makes up his mind to come in.'],
      [CALM, 'So it was true that somebody had opened it again! I waited on these tables for six years, until the morning Don Anselmo closed, and I still slow down every time I ride past.'],
      [WORRIED, 'Now I deliver the chain’s cups, about forty a day, and I’ve never dared to try one. If you saw how people’s hands shake when they open the door to me, you wouldn’t try it either.'],
      [CALM, 'If you need somebody, I still remember where everything goes. I can leave the bike outside and start today, what do you say?'],
    ],
  },
  betoBack: {
    who: BETO, title: 'Somebody at the door',
    lines: [
      [NOTE, 'A man in a worn cap comes in, walks straight past the bar and goes to the storeroom door, like somebody who has just got home.'],
      [CALM, 'I used to look after Don Anselmo’s storeroom, and I can see from here that the sacks are in the wrong place. Don’t worry, I’ll sort that out in no time. They call me Beto.'],
      [NOTE, 'He asks for nothing in return, and on his way to the storeroom he only stops to straighten a chair.'],
    ],
  },
  rosa: {
    who: ROSA, title: 'A barista asks for work',
    lines: [
      [CALM, 'I heard that coffee’s still made by hand here, so show me yours. Yes, those are steam burns, and nobody gets them from touching a screen.'],
      [WORRIED, 'I worked for three years at a MegaBrew bar, until one day they brought in a machine and asked me to teach it everything I knew. When it had finished learning, they let me go.'],
      [WORRIED, 'What I never understood is that it put two pumps of something clear into every cup, after the coffee. I asked for three years what it was, and nobody would answer me.'],
      [CALM, 'If you don’t have anybody behind the bar yet, I’d like it to be me. It’s been so long since I made a real espresso that I even miss getting burnt.'],
    ],
  },
  // Eight cafés: the tower sends for the player. Nobody in the lobby; a screen in the meeting room.
  summons: {
    who: BRANDT, screen: true, title: 'The meeting room, floor 10',
    lines: [
      [NOTE, 'The screen comes on and shows a man in a grey suit, sitting very straight, who does not blink even once while he waits for you to sit down.'],
      [CALM, 'Good evening, and thank you for coming. Please take the seat in front of the screen, which we have reserved for you. Thank you for coming.'],
      [CALM, 'You already have eight cafés, and nobody in this city had managed that since we arrived. I can say so with complete certainty, because we have measured it.'],
      [CALM, 'Mr. Vidal told you that his offer was the last one, but Mr. Vidal is often mistaken. That is why it is not he who is speaking to you tonight.'],
      [CALM, 'I am proposing an alliance in which your name stays on the door, just as it is, and we provide the coffee, the machines and the hours.'],
      [CALM, 'Your income doubles from the first day, as you can read in the second paragraph. It is a good contract, and it is also the only one we will offer you.'],
      [NOTE, 'A sheet of paper comes out of a slot in the table, and beside it there is already a pen waiting for you.'],
    ],
    replies: ['Sign. It cannot be undone', 'Refuse'], quiet: 2,
    after: [
      [[CALM, 'You have done the right thing. A contract with us cannot be broken, although in time you will see that there is never any need to.'], [NOTE, 'The screen goes dark before you have finished putting down the pen.']],
      [[CALM, 'I see. That is not the answer we had expected.'],
        [CALM, 'When you came into this city you passed several cafés with their shutters down. Every one of their owners sat in the same chair you are sitting in now.'],
        [CALM, 'I know your suppliers, I know your landlord and I know the name of every person who inspects a kitchen in this city. Good night.'],
        [NOTE, 'When you turn round, the lift is already open.']],
    ],
  },
  // The contract, signed: what it takes away, one thing at a time (cafe.js › pactStep).
  pact: [
    { who: TOMAS, sfx: DOOR, title: 'A crate at the door', lines: [
      [WORRIED, 'The money doubled, just as they promised, but this morning a machine turned up too, one that carries the cups to the tables.'],
      [WORRIED, 'It doesn’t say hello to anybody, but it hasn’t dropped a single thing all day. In the same box there was a letter with my name on it, and you can imagine what it says.'],
      [CALM, 'I left my apron on its hook and my bike’s still outside, so I’m going back to deliveries today. All I ask is that you don’t call me.'],
    ] },
    { who: ROSA, sfx: DOOR, title: 'Two more crates', lines: [
      [WORRIED, 'In the first box there was a machine for the bar, and I stood there watching it work. It pulls the espresso and then adds two pumps of something clear, just like the other one.'],
      [CALM, 'I’m leaving my keys here on the bar. I’ve already taught my job to one of those machines and I won’t do it again, not for you and not for anybody.'],
      [NOTE, 'The other crate was for the storeroom, and it is already empty. The sacks are in perfect order, but Beto is gone.'],
    ] },
    { who: CARMEN, title: 'An empty stool', lines: [
      [WORRIED, 'Lucho doesn’t come any more, I’m sure you’ve noticed his empty stool. And yesterday Anselmo stood at the door for a while, but he didn’t want to come in either.'],
      [WORRIED, 'Now people are queuing before you even open. Look at their hands while they wait for the first cup, because I taught half of them to read.'],
      [CALM, 'From today, when I come past here, I’ll be crossing to the other side. And you, when you have a moment, go and look in through your own window.'],
    ] },
  ],
  replaced: {
    title: 'Every screen in the café', sfx: SCREEN,
    lines: [
      [NOTE, 'Every screen in the café shows the same message: “You have an appointment with Mr. Brandt at the tower, right now”.'],
      [NOTE, 'Outside, a car is waiting for you with its door open, and there is nobody at the wheel.'],
    ],
  },
  // Floor 7 of the first tower was a laboratory: what the additive is (idle/world.js › FILMS.lab).
  lab: {
    who: ROSA, title: 'Rosa, at the bar',
    lines: [
      [WORRIED, 'So that’s what it was. I stood next to that machine for three years, watching two pumps go into every cup, and nobody would tell me what they were for.'],
      [CALM, 'Their own notes say that it passes in twelve days, although they also say that not one of those twelve is easy.'],
      [CALM, 'So on day thirteen all those people are going to go out looking for a real coffee, and somebody has to be open. I say it should be us.'],
    ],
  },
  // The contract refused: the file begins (cafe.js), and its parts come one by one.
  // The last company is bought, and there is another: why there always will be.
  endless: {
    who: BETO, title: 'Beto, with a new invoice',
    lines: [
      [WORRIED, 'Today a company I’d never heard of turned up on the invoices, and it’s already got more kiosks than the last one had the day we bought it.'],
      [CALM, 'Rosa read its adverts and says they’re written exactly the way he used to write. There’s nobody in that chair any more, but the program’s still running, and it keeps founding companies on its own.'],
      [CALM, 'So there’ll always be another one, until somebody switches it off. At least we already know the way up.'],
      [NOTE, 'The next company is already in the shop, next to the rival.'],
    ],
  },
  file: {
    who: BETO, title: 'Beto, at the kitchen door', sfx: PIN,
    lines: [
      [CALM, 'I heard that you told him no up there, and I think you did right. But be careful, because he’s been polite until now, and from today he’s got no reason to be.'],
      [CALM, 'Everything they do to us is going to leave some proof, whether it’s a fake review, the invoice for a delivery that never came or an inspector’s card. Keep all of it.'],
      [CALM, 'I’ve put up a cork board by the storeroom so you can pin them there. When it’s full, I know somebody who can publish it.'],
      [NOTE, 'The file is in the shop, next to the rival.'],
    ],
  },
  carmenList: {
    who: CARMEN, title: 'Doña Carmen, at her table', sfx: PAPER,
    lines: [
      [CALM, 'I heard that you’re collecting proof against those people. If that’s true, this belongs there and not in my handbag.'],
      [NOTE, 'It is a school notebook with forty-one names in a teacher’s handwriting. Beside each one she has noted who cannot sleep, who cannot stop and since when.'],
      [WORRIED, 'I taught half the people on that list to read, so the least I can do for them is ask you to put it where everybody can see it.'],
    ],
  },
  betoCount: {
    who: BETO, title: 'Beto, in the storeroom', sfx: PIN,
    lines: [
      [CALM, 'I count sacks because it’s my job, and lately I’ve been counting theirs as well, since you can see them from the road that runs above their plant.'],
      [CALM, 'A chain that size roasts a certain amount of coffee a week, and I’ve seen three times that go in. I don’t know what the rest is, but it comes by the tonne and it doesn’t come from any farm.'],
      [NOTE, 'He pins a sheet to the board, full of figures in pencil, and every column adds up.'],
    ],
  },
  vidalBack: {
    who: ENVOY, title: 'Mr. Vidal, without his briefcase', sfx: PAPER,
    lines: [
      [WORRIED, 'Please don’t get up, and don’t say my name. If anybody from the tower asks you, I wasn’t here this afternoon.'],
      [WORRIED, 'My wife queues every morning at one of our kiosks, before it opens. Years ago I asked her to give it up, and now I just watch her hands until she’s had the first one.'],
      [WORRIED, 'I’ve worked for Mr. Brandt for nine years and I’ve never been in the same room as him. I asked around, and nobody has seen him in person, because there’s always a screen in between.'],
      [WORRIED, 'It’s all here: the purchase orders for what goes into the cups besides coffee, and the complaints we paid to make disappear. You’ll find my signature on half of them.'],
      [NOTE, 'He leaves an envelope under the saucer and goes without finishing his cup.'],
    ],
  },
  scandal: {
    who: ROSA, title: 'The television in the room', sfx: STING,
    lines: [
      [NOTE, 'The match on the television cuts out, and a journalist appears, holding a school notebook up to the camera.'],
      [NOTE, '“We have forty-one names from a single street, purchase orders for a compound that is not coffee, and a count of sacks that does not add up.”'],
      [WORRIED, 'And even so, tomorrow morning they’ll all be back in the MegaBrew queue, because finding out the truth doesn’t stop your hands from shaking.'],
      [CALM, 'But the owners watch the news too, and they can be taken to court. You’ll see, this very night they’ll start looking for the way out.'],
      [CALM, 'No serious investor is going to want that company now, but we do. We’re everybody they threw out, and if each of us puts in what we have and you lead the way, we can afford it.'],
      [NOTE, 'You can buy the company from the shop now.'],
    ],
  },
  // The shutters of the room are opened for the first time (idle/world.js › the window).
  // Nobody speaks in it: the player may open them before anybody has come back.
  window: {
    title: 'The window on the cliff',
    lines: [
      [NOTE, 'The shutters had been nailed up for years. Behind them is the whole cliff and, in the distance, something that did not exist when this café first opened.'],
      [NOTE, 'It is a plant the size of a neighbourhood, alone on its own headland, with two chimneys, a tower with two white letters on it and a pipe that runs down the rock to the sea.'],
      [NOTE, 'Where the pipe ends the water turns brown, and the stain is moving this way.'],
      [NOTE, 'Nobody told you about this when you bought the café. Whoever nailed the shutters did it so as not to have to look at the plant every time they served a cup.'],
    ],
  },
  envoy: {
    who: ENVOY,
    title: 'A visit from the tower',
    lines: [
      [NOTE, 'A man in a dark suit sits down without looking at the menu and asks for the owner of the café.'],
      [CALM, 'I see you’ve got three cafés now. Mr. Brandt notices everything that happens in this city, and he sent me in person to congratulate you.'],
      [CALM, 'He’s also sending you an offer for all three. It’s generous and I think you’ll like it, although he asked me to make it clear that it’s the last one he’ll make.'],
      [ANGRY, 'Before you answer me, think about how fragile a café is. One week a supplier forgets about you, the next week an inspector remembers you, and one night, out of nowhere, somebody breaks your window.'],
      [CALM, 'Take your time and think it over. No, thank you, I don’t want a coffee. I gave it up years ago, and ours I’ve never even tried.'],
    ],
    replies: ['This café is not for sale', 'I will think about it'], quiet: 2,
    after: [
      [[ANGRY, 'He’s going to love that. He keeps a list of the people who’ve told him no, and he likes watching it get shorter.'], [NOTE, 'The two tables by the wall heard every word, and by tonight the whole street will know.']],
      [[CALM, 'Of course, take all the time you want. He’s a patient man, although if I were you I wouldn’t try to find out how patient.'], [NOTE, 'On his way out he leaves a card under the sugar bowl, and for a while nobody bothers you again.']],
    ],
  },
  // The cheap beans (config.js › BEANS): the offer, and the day somebody notices.
  beans: {
    who: BETO, title: 'Beto, with an invoice', sfx: PAPER,
    lines: [
      [WORRIED, 'There’s a lorry outside that I don’t know, with forty sacks at half of what we pay. I’ve checked the labels already, and none of them says which farm they’re from.'],
      [CALM, 'The driver says it’s a present because we’re growing. Maybe it is, but in all my years I’ve never seen a present that came with an invoice.'],
      [WORRIED, 'I won’t deny that we’d earn more. But it’s your café, so you tell me if I bring them in or send them back, because I only carry the sacks.'],
    ],
    replies: ['Take them in: stations earn a quarter more', 'Send them back'], quiet: 2,
    after: [
      [[WORRIED, 'Whatever you say. I’ll put them at the back so they’re out of the way, but I’m telling you now that I’m not going to count these.']],
      [[CALM, 'It’s better that way. I’d already told the driver to keep the engine running, just in case.'], [NOTE, 'Word gets around the neighbourhood that you sent them back.']],
    ],
  },
  beansNoticed: {
    who: CARMEN, title: 'Doña Carmen, without her cup', sfx: DOOR,
    lines: [
      [WORRIED, 'I left my cup half full because it doesn’t taste of anything. The strange thing is that I hadn’t even finished it and I was already thinking of asking you for another.'],
      [WORRIED, 'I know that feeling, although until today I’d only seen it in other people. I’ve got a notebook full of them.'],
      [CALM, 'I’m not going to ask what you keep in the storeroom, because that’s your business. What I want to know is whether you know.'],
    ],
    replies: ['Throw every sack away', 'Say it is only this month'], quiet: 2,
    after: [
      [[CALM, 'Then I’ll sit down again, and now I will have that coffee. But make it the kind you used to make.'], [NOTE, 'Beto takes all forty sacks out by himself, and he whistles the whole way.']],
      [[WORRIED, 'That’s just what they said at the beginning, that it was only for that month. And nearly all of us believed them.'], [NOTE, 'You can still throw them away from the shop.']],
    ],
  },
  // The blind tasting: it is asked for in the shop, with the rival.
  duel: {
    who: BRANDT, dark: true, title: 'A tasting, live',
    lines: [
      [CALM, 'You are proposing a blind tasting, with your cup next to mine on every screen in the city. That is very generous of you, because we are always glad to be compared.'],
      [CALM, 'There will be three cups, one after another. Mine always come out the same, in any café and at any hour. Can you say the same of yours?'],
      [NOTE, 'To win you need three perfect orders in a row, with no mistakes and the full tip.'],
    ],
  },
  // Don Anselmo, one line the first time each kind of thing is bought (cafe.js › advice). Until he
  // is back at his table it is read from a card of his, found in the toolbox: `card` says so.
  card: 'Under the tray of the red toolbox there is a card in the handwriting of Don Anselmo.',
  advice: {
    rig: { who: ANSELMO, title: 'Don Anselmo: the rig', lines: [[CALM, 'What takes you six steps, a pro machine does in one, and there’s no shame in using it, because that way you can look after whoever’s waiting. Besides, no station works without one.']] },
    station: { who: ANSELMO, title: 'Don Anselmo: the stations', lines: [[CALM, 'A station works on its own all day and keeps working while you sleep. I had two, and they paid for the roof, so buy more of those first and leave the pretty things for later.']] },
    hire: { who: ANSELMO, title: 'Don Anselmo: the people', lines: [[CALM, 'Everybody you hire adds a little to everything the café earns. Look for the ones who lost their job to a machine, because they know what it’s worth and they won’t let you down.']] },
    tech: { who: ANSELMO, title: 'Don Anselmo: the upgrades', lines: [[CALM, 'You buy an upgrade once and it lasts as long as the café does. I started with the grinder, and I’d tell you to do the same, because everything else depends on it.']] },
    machine: { who: ANSELMO, title: 'Don Anselmo: the machine', lines: [[CALM, 'My lever machine teaches you patience, but a better one gives you more time before the tip starts to drop. Just make sure you spend that time on the cup and not on watching the clock.']] },
    freight: { who: ANSELMO, title: 'Don Anselmo: Beto', lines: [[CALM, 'Money you put into Beto is never lost, because with his routes every station earns more. And what he builds belongs to the whole chain, so it goes with you to every café you open.']] },
    branch: { who: ANSELMO, title: 'Don Anselmo: the closed cafés', lines: [[CALM, 'Every closed café you buy opens again with your name on it and multiplies everything you earn. I never dared to do it myself, but I warn you that each one needs more people, so hire first and sign afterwards.']] },
    cafe: { who: ANSELMO, title: 'Don Anselmo: the next branch', lines: [[CALM, 'When you go off to open the next one, this one stays open under the same name and pays you rent. You take the coffee machine with you, although every new place has an upstairs that will need a better one.']] },
  },
  // A regular gives a face to what each company does, one scene for each company, when the player
  // holds a share of its market (config.js › RIVAL.face). Past the last they start again, like the calls.
  faces: [
    // MegaBrew Corp.: the additive.
    {
      who: LUCHO, title: 'Don Lucho and his daughter',
      lines: [
        [NOTE, 'Don Lucho leaves his stool and comes round the bar to stand beside you, something he had not done once since you opened.'],
        [WORRIED, 'It’s about my daughter. She has four of those cups before midday, and she goes out for the first one while it’s still dark, before the baby wakes up.'],
        [WORRIED, 'The worst part is that she doesn’t even like it. She told me it’s the only thing that steadies her hands, and she laughed as if she were telling me a joke.'],
        [CALM, 'I’m going to bring her on Sunday and sit her down here, in front of you. Make her one of yours, and please don’t tell her why she came.'],
      ],
    },
    // Kolossal Kaffee AG: coffee with no coffee in it.
    {
      who: ANSELMO, title: 'Don Anselmo tastes a cup',
      lines: [
        [NOTE, 'Don Anselmo puts a cup from Kolossal Kaffee on the bar, still full, and pushes it towards you with one finger.'],
        [CALM, 'I bought it on my way here out of pure curiosity. I spent thirty years behind this bar and I couldn’t tell you what country this coffee’s from, or even what year.'],
        [WORRIED, 'Then I remembered that when I was a boy and there was no money, my mother used to toast barley in a pan and call it coffee. It tasted exactly like this.'],
        [ANGRY, 'The difference is that she never charged anybody for that barley, and she never wrote “arabica” on the tin either.'],
      ],
    },
    // Grupo Tueste Negro: the growers.
    {
      who: CARMEN, title: 'Doña Carmen and a letter',
      lines: [
        [NOTE, 'Doña Carmen opens a letter on the table and smooths it out with both hands, as she must have smoothed a thousand notebooks.'],
        [CALM, 'It’s from a pupil of mine who grows coffee up the valley, on her grandfather’s land. She writes to me every harvest, and her letters used to go on for pages.'],
        [WORRIED, 'This one only has four lines. She says Grupo Tueste Negro took her whole harvest and, instead of paying her, gave her a piece of paper with what she owes them for the sacks.'],
        [ANGRY, 'She also says that they roast everything until it’s black, the good along with the bad, so nobody can recognise their own. And I taught that girl to write her name.'],
      ],
    },
    // Bean Empire Ltd.: one signature.
    {
      who: LUCHO, title: 'Don Lucho and three letters',
      lines: [
        [NOTE, 'Don Lucho takes three letters out of his jacket, worn from so much folding, and holds them one on top of another against the light of the window.'],
        [CALM, 'In ten years they’ve sold the port three times, to three different companies. And all three wrote to tell me that my mooring was going up.'],
        [WORRIED, 'Now look at the signatures through the paper and you’ll see that they’re the same one. It’s not that they’re alike, it’s that there isn’t one stroke of difference.'],
        [WORRIED, 'I signed the harbour office book every morning for forty years, and it never came out the same twice. No hand signs like that, so you tell me whose it is.'],
      ],
    },
  ],
  calls: [
    // MegaBrew Corp.: a kind offer.
    {
      who: BRANDT, dark: true,
      title: 'A call from MegaBrew',
      lines: [
        [CALM, 'This is Hugo Brandt, of MegaBrew. They tell me the old man has finally sold the café, which is a pity, because I was just about to be generous with him.'],
        [CALM, 'So I will be generous with you instead. Put a price on the bar and we will not have to speak again. You may even keep the apron.'],
      ],
      replies: ['Tell him no', 'Say nothing', 'Say yes'], quiet: 2, yes: 3,
      after: [
        [[ANGRY, 'People only tell me no once, because I have noticed that they never find a second occasion.'], [NOTE, 'He hangs up without saying goodbye.']],
        [[CALM, 'I see that you have nothing to say. The old man taught you that, and it only worked for him for a while.'], [NOTE, 'He hangs up without saying goodbye.']],
        [[CALM, 'You are saying yes, and I hear that less often than you would think. I confess that I had nothing prepared. A car will come for the keys early tomorrow.'], [NOTE, 'He hangs up, and for the first time his voice sounded happy.']],
      ],
    },
    // Kolossal Kaffee AG: somebody else, with the same voice.
    {
      who: BRANDT, dark: true, guise: MOUSTACHE,
      title: 'A call from Kolossal Kaffee',
      lines: [
        [CALM, 'Good evening. I am the new chief executive of Kolossal Kaffee, and I want to make it very clear that you and I have never spoken.'],
        [CALM, 'I admire small businesses like yours so much that I have started to collect them. Shall we agree on a price while the evening is still pleasant?'],
      ],
      replies: ['Tell him no', 'Say nothing', 'Say yes'], quiet: 2, yes: 3,
      after: [
        [[ANGRY, 'That refusal sounds familiar. Or rather, they tell me it ought to sound familiar, because I, of course, was not on the previous call.'], [NOTE, 'He hangs up without saying goodbye.']],
        [[CALM, 'That silence sounds familiar. Or rather, they tell me it ought to sound familiar, because I, of course, was not there last time.'], [NOTE, 'He hangs up without saying goodbye.']],
        [[CALM, 'You have said yes the first time. The previous owner kept my predecessor waiting for a whole season, or so I have been told. The papers will reach you this very night.'], [NOTE, 'He hangs up, and for the first time his voice sounded happy.']],
      ],
    },
    // Grupo Tueste Negro: no offer, only what he knows.
    {
      who: BRANDT, dark: true, guise: HAT,
      title: 'A call from Grupo Tueste Negro',
      lines: [
        [CALM, 'This is Don Hugo. You can put down the pen, because this time I am not calling to offer you anything.'],
        [CALM, 'You open at dawn and you grind by hand. Your supplier comes in by the north road, and the drawer of your till sticks unless you push it from the left.'],
        [ANGRY, 'Tonight I do not want anything from you. I only want you to know how much I know, and to wonder who told me.'],
      ],
      replies: ['Tell him you know about him too', 'Say nothing'], quiet: 2,
      after: [
        [[ANGRY, 'Then you and I understand each other, and that is rare. Sleep well tonight, since I never sleep.'], [NOTE, 'He hangs up without saying goodbye.']],
        [[CALM, 'You are right to say nothing and keep listening, because I would do the same. Sleep well tonight, since I never sleep.'], [NOTE, 'He hangs up without saying goodbye.']],
      ],
    },
    // Bean Empire Ltd.: he does not speak.
    {
      who: BRANDT, dark: true,
      title: 'A call from Bean Empire',
      lines: [
        [NOTE, 'Nobody speaks at the other end, but you can hear somebody drinking slowly, very close to the phone.'],
        [NOTE, 'He puts the cup down on something hard and pours himself another one straight away.'],
      ],
      replies: ['Say his name', 'Hang up'], quiet: 2,
      after: [
        [[ANGRY, 'There are ten floors between your mouth and my chair. Climb all of them and come and say it to my face.'], [NOTE, 'He hangs up without saying goodbye.']],
        [[NOTE, 'The phone rings once more when you hang up, and then it goes completely quiet.']],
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
      [WORRIED, 'Come here a moment, I’ve got something to tell you. They’re sending their machines to queue here, dressed like anybody else, to watch how you make the coffee and report back.'],
      [CALM, 'If you look closely you can tell, because they don’t blink, they order their coffee in millilitres and they’ve got the exact coins in their hand before you tell them how much it is.'],
      [CALM, 'Anybody can have one odd habit, so one on its own doesn’t count. If you see two, that’s not a person. Look at them with V, throw them out with N and I’ll keep the proof.'],
      [WORRIED, 'If you serve one, the rival gets ahead of us for a while. But if you get it wrong and throw out a real customer, the whole street will know before tonight.'],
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
    'Another night when I can’t sleep, and I’ve already lost count of them.',
    'I’ve worked in cafés all my life, and I stayed eight years in the last one, until I knew every customer’s coffee by heart.',
    'Everything was going well until MegaBrew bought the place and put a machine in to do my job.',
    'They gave me an envelope with my severance, told me it was nothing personal and sent me home.',
    'Since that day I’ve been knocking on doors and nobody hires me, because everywhere there’s already a machine in my place.',
    'I never touched that money, and today I’m putting all of it into a café of my own.',
    'I just hope it goes well, because it’s everything I have.',
  ],
  drive: [
    'I’ve been out of work for two years now, ever since they swapped people for machines.',
    'I worked in half of these cafés, and today they all stand closed.',
    'And they’re replacing them with some generic franchise coffee.',
    'There’s still one real café left, by the sea. It’s old, but it works.',
  ],
  cliff: 'A café on the cliff, above the sea, that has seen better years.',
  door: 'Somebody is at the door.',
  outside: 'Somebody has stopped outside.',
  closing: 'It’s time to close up for today.',
  night: 'The night shift begins.',
  // The tower: the first time, and the last.
  car: 'Outside, a car from MegaBrew was waiting, and nobody was driving it.',
  lobby: 'The lobby of the tower is empty, with nobody at the desk or anywhere else.',
  table: 'On the tenth floor there is a long table, with every chair pushed in to the exact same place.',
  lobbyAgain: 'It is the same lobby, but this time the gates open before you reach them.',
  tableAgain: 'It is the same room, but now the screen is off.',
  behind: 'A door opens behind you.',
  // The café that goes on without the player.
  after: [
    'The café opens at six, and by then there are people queuing already.',
    'Nobody waits and nobody talks, and every cup comes out the same.',
    'Behind the bar there is somebody who looks a lot like you.',
    'But it is not you.',
  ],
  lab: [
    'On the seventh floor of their tower there was a laboratory, and its notes were about this place.',
    '"Compound 7 does not change the taste, but the subjects ask for the next cup sooner each time."',
    '"When they stop, they cannot sleep, their hands shake and they get a headache that only the product takes away. Internally, we call it loyalty."',
    '"It is made by the tonne, and the residue goes into the sea. No action is needed."',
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
      [CALM, 'Hello, I didn’t hear you come in. I’m Beto, although I think I’d already told you that. If there’s anything heavy to carry, let me know.'],
      [CALM, 'I bring in the sacks and I count them, and some days I count them twice. It’s not that I got it wrong, it’s that I like to be sure.'],
      [WORRIED, 'If something you ordered doesn’t turn up, tell me first, because I know people on that road. Well, the truth is that I know their lorries better.'],
    ],
  },
  again: [
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'I’m still here, counting the sacks as usual.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'The sacks are fine, I’ve already asked them.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[WORRIED, 'Somebody moved my stool last night and I was going to tell you, but then I remembered that it was me.']] },
    { who: BETO, title: 'Beto, in the storeroom', lines: [[CALM, 'If you need a sack, let me know, because I’ve got quite a few here.']] },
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
        [CALM, 'A black coffee with no sugar for me. Anselmo served it to me like that for thirty years without asking, and you’ll see, by Friday you’ll know it too.'],
        [CALM, 'I worked forty years on my boat, down here, at the foot of the cliff. I caught sole, corvina and the odd octopus, and I’d nearly always sold half of it before I got to the top of the stairs.'],
        [WORRIED, 'Then they built that plant on the headland, and every year the nets came up lighter. Now nearly everything I catch is plastic, and I’ve even got good at it.'],
        [CALM, 'I still come up for the view, out of habit I suppose. So do me a favour, and don’t tell me that it’s changed.'],
      ],
    },
    dirty: [
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'This morning the brown water came right up to the rocks again. Now that I think about it, it’s the same colour as the coffee they sell.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'I took the boat out at dawn and came back at midday, and the only thing I brought back was the boat.'),
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'When a pelican gets tired of a place, it goes to another beach. I count the ones we’ve got left, and every time I finish sooner.'),
    ],
    mid: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'Today you could see the bottom near the rocks, with the sand and the stones! It’s been so many years that I’d forgotten what it looked like.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'There’s less smoke coming from the headland this week, or else my eyes are going. At my age it could be either one.'),
      one(LUCHO, 'Don Lucho, at the bar', WORRIED, 'A boy on the beach asked me if there were ever any fish here, and all I could do was show him a photo that I carry in my wallet.'),
    ],
    clean: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'I caught two corvinas in one hour this morning! I put one of them back in the sea, just to be polite.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'The pelicans are back on the rocks, as noisy and as greedy as ever. I don’t think I’ve ever seen anything so lovely.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'You keep on selling your coffee and don’t let anybody rush you. The way I see it, every cup you sell is one that they don’t.'),
    ],
    won: [
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'The newspaper says the chimneys on the headland are cold now, but you never know with newspapers, so this morning I rowed out to see for myself.'),
      one(LUCHO, 'Don Lucho, at the bar', CALM, 'My grandson wants to learn to fish with nets. I told him to ask the sea for permission first, as I did, and I think this time it’s going to say yes.'),
    ],
  },
  anselmo: {
    first: {
      who: ANSELMO, title: 'Don Anselmo, at his old table',
      lines: [
        [CALM, 'Don’t get up, I’m the customer now. I spent thirty years on the other side of that bar and I always wanted to know what it looked like from here.'],
        [CALM, 'You’ve even cleaned the corner by the television! I’ll confess something, in thirty years I never got as far as that corner.'],
        [WORRIED, 'I nailed up that window myself, the year they built the plant. I couldn’t serve a coffee in peace with that thing right in front of me.'],
        [CALM, 'Whatever you do, there’ll always be somebody telling you it can’t be done. They told me so for thirty years, and every morning I opened the door anyway.'],
      ],
    },
    talks: [
      { who: ANSELMO, title: 'Don Anselmo and the cups', lines: [
        [CALM, 'I knew people by their cup before I knew their name: the cortado by the wall, the two black coffees at the bar. Learn the cups first, and the names will come on their own.'],
        [CALM, 'And when somebody stops coming, don’t just think that they’ve moved away, go and ask after them. I started losing customers the day I stopped asking.'],
      ] },
      { who: ANSELMO, title: 'Don Anselmo and the year he closed', lines: [
        [WORRIED, 'People on this street say I closed because of the money, but that wasn’t it. It’s true that things were bad, although they’d been bad before and I’d kept on opening.'],
        [WORRIED, 'What happened is that one morning my oldest customer walked past that door with one of their cups and didn’t even look. He wasn’t being rude, he just didn’t see us any more, and that was the day I closed.'],
      ] },
      { who: ANSELMO, title: 'Don Anselmo and an old customer', lines: [
        [CALM, 'The customer I told you about came in yesterday. He sat where he always used to, asked for a black coffee, and his hand shook a little as he lifted it.'],
        [CALM, 'I didn’t say a word about all those years, and neither did he. I think that’s what a café is for.'],
      ] },
    ],
    dirty: [
      one(ANSELMO, 'Don Anselmo, at his old table', WORRIED, 'They called me too, at the beginning. It was a very polite voice and it never changed, so much so that I remember thinking nobody can talk like that for a whole call.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'When they offer you good money for this place, don’t think about whether it’s enough. Think about what it is they’re really buying.'),
    ],
    mid: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Listen to the cups, and the chairs, and that person laughing at the back. I’d forgotten that half of a café is the noise it makes.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Tomás tells me that you balance the till every night before you close. You’re quite right to, and that’s coming from somebody who never did.'),
    ],
    clean: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'Today I walked the whole cliff, out to the headland and back. I hadn’t felt like doing that in years.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'You’ve got more cafés now than I had chairs, and I still don’t know if that makes me proud or makes me feel old.'),
    ],
    won: [
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'They say the plant has been switched off, and I want to see it with my own eyes. If you’ve got a minute, come out to the terrace with me.'),
      one(ANSELMO, 'Don Anselmo, at his old table', CALM, 'I looked after that door for thirty years, and there were mornings when I couldn’t have told you why. Now I know that it was worth it.'),
    ],
  },
  carmen: {
    first: {
      who: CARMEN, title: 'Doña Carmen, by the wall',
      lines: [
        [CALM, 'I’m so glad there’s a light on here again! I live on the other side of the park, and there isn’t much I miss from my kitchen window.'],
        [CALM, 'I taught for thirty years at the school on the hill, and half the district learned to read with me. I still remember their names, and how terrible the handwriting was for some of them.'],
        [WORRIED, 'Lately half of my street can’t get through the morning without that cup from the corner, and their hands shake until they’ve had it. Since nobody’s writing it down, I am.'],
        [CALM, 'A cortado for me, whenever you can. I’m not in any hurry, and to tell you the truth I never have been.'],
      ],
    },
    dirty: [
      one(CARMEN, 'Doña Carmen, by the wall', WORRIED, 'There are three more people on my street this week who can’t sleep, and I’ve added them to my list.'),
      one(CARMEN, 'Doña Carmen, by the wall', ANGRY, 'They’ve painted the plant white, as if the problem were the colour.'),
      one(CARMEN, 'Doña Carmen, by the wall', WORRIED, 'I wrote to the council again about the water, three pages in my best handwriting, and they answered with a leaflet about recycling.'),
    ],
    mid: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'On Sunday we had the best air of the whole year. I opened every window in the house and didn’t close them until it got dark.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'They’re talking about your coffee at the market now. I don’t say anything, I just stand there with my basket, smiling.'),
    ],
    clean: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'I saw the island from my kitchen today, so clear that it looked like a drawing! I’m ashamed to say that I’d forgotten it was there.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'My list is shorter this month. People come to me with all sorts of numbers, but that’s the only one I care about.'),
    ],
    won: [
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'The plant has finally gone quiet. Last night I slept with the window open, and what woke me up was the sea.'),
      one(CARMEN, 'Doña Carmen, by the wall', CALM, 'My list was on television, handwriting and all! It was about time somebody else read it.'),
    ],
  },
  // Rosa, behind the bar of the room from the day she is hired (idle/customers.js › staff).
  rosa: {
    first: {
      who: ROSA, title: 'Rosa, behind the bar',
      lines: [
        [CALM, 'The grinder was set too fine, so I moved it one notch. I hope you don’t mind, because by tomorrow you’ll think it was your idea.'],
        [CALM, 'At my old bar I made a hundred cups an hour and never tasted one of them. Here I taste them all, and even though I’m slower, nobody’s complained.'],
      ],
    },
    talks: [
      { who: ROSA, title: 'Rosa and the machine she trained', lines: [
        [WORRIED, 'Yesterday I walked past my old bar and saw the machine I trained at work. It wipes the steam wand twice after every cup, which is a habit of mine and does no good at all.'],
        [CALM, 'It didn’t recognise me, and of course, why would it? But I stood there for a while anyway, just in case.'],
      ] },
      { who: ROSA, title: 'Rosa and four letters', lines: [
        [CALM, 'Four girls from MegaBrew who used to work with me have written to me. They’ve heard there’s a bar where a person still makes the espresso.'],
        [CALM, 'I promised them that I’d ask you, but you don’t have to answer me today. Just remember them when you open another café.'],
      ] },
      { who: ROSA, title: 'Rosa and the two pumps', lines: [
        [WORRIED, 'A lady asked me today to put the two pumps in hers. She didn’t know what they were either, she just said that the coffee on the corner has them and yours doesn’t.'],
        [CALM, 'I made her a cortado and she sat with it for an hour. On her way out she told me it was the first one in a year that she’d finished without wanting another.'],
      ] },
    ],
    dirty: [one(ROSA, 'Rosa, behind the bar', WORRIED, 'The queue for the kiosk on the corner was out into the road again. I count it on my way here, I can’t help it.')],
    mid: [one(ROSA, 'Rosa, behind the bar', CALM, 'Somebody asked for me by name today! I was at the other bar for three years and nobody ever found out that I had one.')],
    clean: [one(ROSA, 'Rosa, behind the bar', CALM, 'I burnt my hand on the steam wand again this morning, and believe it or not, I was glad.')],
    won: [one(ROSA, 'Rosa, behind the bar', CALM, 'They’ve switched off the machine I trained. I thought I’d feel something when it happened, and the truth is that I didn’t feel anything.')],
  },
  // Inés, a nurse on nights: she comes in only on the night shift (config.js › NIGHT).
  ines: {
    first: {
      who: INES, title: 'Inés, on her break',
      lines: [
        [CALM, 'A strong black coffee, please. I work nights at the hospital on the hill, and between there and my bus yours is the only door with a light on.'],
        [CALM, 'I’ve been on the night shift for twelve years, and you end up knowing the city by the people who come in before dawn. For eleven of those years they came in with the same things as anywhere else.'],
        [WORRIED, 'This last year they’ve been coming in with their hands shaking and nothing else wrong. They tell me they’re not ill, it’s only that the kiosk had already closed.'],
        [CALM, 'I write it down in everybody’s notes all the same. Nobody’s asked me for those notes, but I haven’t thrown any of them away either.'],
      ],
    },
    talks: [
      { who: INES, title: 'Inés and a man who could not sleep', lines: [
        [WORRIED, 'On Tuesday a man came in who hadn’t slept since Saturday. He didn’t want to see a doctor, all he asked for was the cup from the corner.'],
        [CALM, 'I gave him water and sat with him until it passed, and it took us all night. In the morning he thanked me very kindly and went straight to the kiosk.'],
      ] },
      { who: INES, title: 'Inés counts the beds', lines: [
        [CALM, 'I always count the beds before I leave, and tonight there were only two people with the shakes. A month ago I had nowhere left to put them.'],
        [CALM, 'One patient asked me where the night nurse has her coffee, and I wrote the name of your street on her hand so she wouldn’t lose it.'],
      ] },
      { who: INES, title: 'Inés and a quiet ward', lines: [
        [CALM, 'The hospital was so quiet today that you could hear the lift. I’d forgotten that it makes a noise.'],
        [WORRIED, 'I’ve still got a year of notes in my locker with the same line written in them. If anybody ever wants to read them, tell them to ask for Inés, from the night shift.'],
      ] },
    ],
    dirty: [one(INES, 'Inés, on her break', WORRIED, 'Four of them came in before midnight, and it’s only Tuesday. Make me a good strong one, please.')],
    mid: [one(INES, 'Inés, on her break', CALM, 'It’s been a quiet night at the hospital, and I’d forgotten how much I like those.')],
    clean: [one(INES, 'Inés, on her break', CALM, 'Today I read a whole chapter of my book in the middle of my shift, and it’s the first time that’s happened in twelve years.')],
    won: [one(INES, 'Inés, on her break', CALM, 'They’ve closed the kiosk that was at the hospital door. I stood looking at it for a while, and then I came here.')],
  },
  // Ofelia, who grows the lot that Beto brings (cafe.js › bringLot): she comes down with it and stays the day.
  ofelia: {
    first: {
      who: OFELIA, title: 'Ofelia, down from the valley',
      lines: [
        [NOTE, 'A woman with a canvas bag at her feet is sitting very straight at the table. She holds the cup in both hands and smells it for a good while before she tries it.'],
        [CALM, 'So this is where my coffee ends up. I’m Ofelia, and I grow it up in the valley, on the slope that was my grandfather’s. Beto’s been bringing my sacks down since long before you came.'],
        [CALM, 'I bring the best lot down myself, because I like to see who’s going to drink it. You wouldn’t believe how few people have ever asked me to come.'],
        [WORRIED, 'The buyers who come up by lorry pay by the kilo and don’t even open the sack. I could fill it with stones and they’d sign for it just the same.'],
      ],
    },
    talks: [
      { who: OFELIA, title: 'Ofelia and the price', lines: [
        [CALM, 'This year they paid me less for a kilo than you charge for a cup. I don’t mean that against you, I think your price is fair.'],
        [WORRIED, 'What seems strange to me is that they don’t haggle, when a person always haggles. They send a sheet of paper with the price already on it, and every farm gets the same one.'],
      ] },
      { who: OFELIA, title: 'Ofelia and her neighbours', lines: [
        [WORRIED, 'Three farms above mine were sold, and nobody lives there any more. The plants are still there, but now they’re picked by a machine that can’t tell a ripe bean from a green one.'],
        [CALM, 'I told my neighbours about you, and two of them are going to keep a lot back this year, just like me. It isn’t much, but it’s the best we’ve got.'],
      ] },
      { who: OFELIA, title: 'Ofelia plants a row', lines: [
        [CALM, 'This month I planted a new row on the top terrace. Coffee takes four years to give fruit, so you can tell your people that somebody up there believes you’re going to last.'],
        [CALM, 'And when it does, the first sack will be yours, and I’ll bring it down to you myself.'],
      ] },
    ],
    dirty: [one(OFELIA, 'Ofelia, down from the valley', WORRIED, 'On my way down here I saw that the river by my farm was brown again, and that river ends in the same sea that you look at.')],
    mid: [one(OFELIA, 'Ofelia, down from the valley', CALM, 'At the market somebody asked for my coffee by name, and I didn’t even know it had one!')],
    clean: [one(OFELIA, 'Ofelia, down from the valley', CALM, 'The lorries didn’t come up this week, and the valley was so quiet that you could hear people picking.')],
    won: [one(OFELIA, 'Ofelia, down from the valley', CALM, 'They didn’t send any paper this harvest. We set the price ourselves, at my kitchen table, and even though it took us all night, we set it.')],
  },
};
// What a customer says of a room that opened with the dirt of the day before (cafe.js › grumble).
export const DIRT_SAYS = [
  'Did nobody clean this place last night?',
  'My shoes are sticking to the floor.',
  'I would drink it here, if the tables were clean.',
  'If the room looks like this, I don’t even want to imagine the kitchen.',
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
      [WORRIED, 'We’ve had forty reviews come in at the very same minute, and all of them say our coffee tastes of soap.'],
      [CALM, 'Nobody writes forty reviews in one minute, so we know who it was. The problem is that, while that’s the first thing people read, nobody’s going to leave a tip.'],
      [CALM, 'Make a few orders without any mistakes, because real people write too, and a few good reviews will bury the others.'],
    ],
  },
  supply: {
    who: BETO, title: 'Beto: the supply cut',
    lines: [
      [WORRIED, 'This morning they bought every last sack from our supplier, and the stations for our best method are about to stop.'],
      [CALM, 'It’ll be fixed when the next load arrives. If we’d had more sacks in the storeroom we’d have got through it better, so that’s something to keep in mind.'],
      [CALM, 'I can also take the other road and bring the sacks myself today. It costs money, but the stations won’t stop. It’s up to you.'],
    ],
  },
  blackout: {
    who: BETO, title: 'Beto: the blackout',
    lines: [
      [WORRIED, 'There’s a man in overalls with his head in the power box on the corner, and I can promise you he’s not from the electric company.'],
      [CALM, 'When the power goes, everything with a plug is going to stop, but a flame never needed one.'],
      [CALM, 'You can carry on with the moka, the cowboy, the Turkish, the percolator or the cuccumella, because they all work on a flame. And in the dark people pay double for something hot.'],
    ],
  },
  inspector: {
    who: BETO, title: 'Beto: the inspector',
    lines: [
      [WORRIED, 'There’s an inspector coming, and he’s the same one who had lunch with their lawyers yesterday, so he already knows what he’s going to find.'],
      [CALM, 'He’ll give you the fine and leave, unless you show him one of our pieces of proof. Then you’ll see how fast he remembers that he’s got another appointment.'],
      [CALM, 'Each one only works once, because when you’ve shown it, it’s used up. But don’t worry, every time they do something to us they leave us a new one.'],
    ],
  },
  locals: {
    who: BETO, title: 'Beto: trouble at the branches',
    lines: [
      [WORRIED, 'Somebody’s messing with the branches. They’re putting glue in the locks, sending orders back and getting people to queue without buying anything.'],
      [CALM, 'While this lasts there won’t be any rent coming in, but it won’t go further than that. Those cafés are ours, and nobody can close them on us.'],
      [CALM, 'If you say yes, I’ll go round all of them in the van tonight, and it won’t cost you anything.'],
    ],
  },
  prices: {
    who: BETO, title: 'Beto: the price war',
    lines: [
      [WORRIED, 'They’re giving coffee away on every corner, and they’re opening places so fast that the paint hasn’t even dried.'],
      [CALM, 'They won’t be able to keep that up if we grow as well. Buy one more closed café and you’ll see how they stop.'],
      [CALM, 'You can also serve the special of the day, so the whole street sees it. A queue of people who came because they wanted to is something they can’t copy.'],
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
    up: ['MegaBrew. The taste that never changes.', 'Hugo Brandt signed his last paper eight years ago, and since then I have signed all the others.', 'Thank you for coming. Thank you for coming.'],
    down: ['A cup. Please. One cup.', 'The taste that never'],
  },
  speakers: [
    'Reception, we have a visitor with no appointment. See them to the exit.',
    'Units on floor two, get up, because that is not a customer.',
    'To whoever is throwing coffee around my building, I would like you to know that the carpet is new.',
    'Switch to the generator, because only the visitor needs the lights.',
    'Manager, you have one job left in this company, so do it well.',
    'I am not worried, I am only awake, and it is not the same thing.',
    'Do not read what is in the laboratory, because all of it is out of context.',
    'That is enough. Turn off the lights and wake every unit on floor eight.',
    'The board signed all of it. You may go and ask them, although there is nobody left.',
  ],
  // Floor 8 of a later tower: what Hugo Brandt orders so that Beto does not come up. He comes up.
  block: [
    'Shut the loading dock, because nobody is coming up from the basement today.',
    'Cut the power to the goods lift right now.',
    'Weld the dock door shut, and I do not care what it costs.',
  ],
  // Found on the floor of the general manager, after the note of the floor.
  manager: 'On the staff list by the door every name has been crossed out except the last one, the general manager’s.',
  notices: [
    'Smiling is mandatory during service hours.',
    'This floor has gone a whole year without a human error. There are no humans on this floor.',
    'Please report any taste to your supervisor.',
    'Your seat has been reassigned. Thank you for your years of service.',
  ],
  beto: {
    arrive: [
      'I’ve been bringing boxes up this building for twenty years, and the goods lift only goes as far as eight.',
      'I’ve never been any higher than this, so let’s go and see what there is.',
    ],
    // A later tower: what he says of what was done to keep him out (`block`, in the same order).
    again: [
      'This time they shut the loading dock, but they forgot that I’ve got the keys.',
      'They cut the power to the goods lift, but I know where the fuse box is, because I carried it up here.',
      'They welded the dock door, and to be honest they did it well, but the wall next to it isn’t as good.',
    ],
    cart: 'Stay close to the cart, it fills your tank and there’s coffee for you too!',
    box: 'This box is for the tenth floor. So I’ve been bringing him his coffee for twenty years.',
    left: 'On your left!', right: 'On your right!', behind: 'Behind you!', ahead: 'In front of you!',
  },
};

// The call of the company a save is on. Like the story, the calls start again past the last.
export const callFor = (level) => SCENES.calls[level % SCENES.calls.length];
