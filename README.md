# Black Coffe Brew

A café tycoon you play in the first person, in the browser. You take over a café that has been shut for two years. Orders come to a screen in the kitchen and you brew them by hand: 15 real methods (espresso, pour over, French press, moka pot, cold brew, siphon, phin and more), pouring the water and the coffee yourself with the tools that stand on the counters. A clean cup in good time earns the full tip. With the coins you buy machines and stations that brew on their own, hire people, fix up the room and open the next café, while the chain on every corner starts to notice you. The game has a story, six levels and an ending; the menu does not give it away, and neither does this page.

Everything in the kitchen is a real object: you can pick up any tool, throw it, and break the glass and the china. What breaks stays broken.

It is in English, Spanish and Portuguese. The game is saved in your browser.

Made by Landaaa2777, with help from Claude (Anthropic).

**Play it:** https://landaaa2777.github.io/Black-Coffe-Brew/ opens the game's menu. The website about specialty coffee that this project began as is still there, at [`web-cafeteria/`](https://landaaa2777.github.io/Black-Coffe-Brew/web-cafeteria/).

## Screenshots

![The kitchen: the espresso counter in the first person](docs/screenshots/kitchen-counter.jpg)

| | |
|---|---|
| ![Pick one of 15 brewing methods](docs/screenshots/kitchen-picker.jpg) | ![The espresso machine and the grinder up close](docs/screenshots/kitchen-espresso.jpg) |
| Pick one of 15 brewing methods. | The espresso machine and the grinder. |
| ![A cup in hand, ready to set down or throw](docs/screenshots/kitchen-in-hand.jpg) | ![The coffee site's opening: Brew it black](docs/screenshots/site-hero.jpg) |
| A cup in hand: set it down or throw it. | The coffee site (`web-cafeteria/`): the grinder turns as you scroll. |
| ![Six ways to brew, with ratio, water and time](docs/screenshots/site-brew.jpg) | ![From cherry to cup, in five stages](docs/screenshots/site-journey.jpg) |
| Six brewing methods with their ratio, grind, heat and time. | From cherry to cup. |
| ![Every brewing kit on the counters, the island and beside the fridge](docs/screenshots/kitchen-kits.jpg) | ![Five stovetop methods on the counter under the window](docs/screenshots/kitchen-stovetop.jpg) |
| Every brewing kit is in the kitchen, from the start. | The stovetop methods, under the window. |

<img src="docs/screenshots/site-phone.jpg" alt="The site on a phone" width="260">

## Run it on your computer

You need [Node.js](https://nodejs.org) 18 or newer.

1. Download the project: the green **Code** button on GitHub, then **Download ZIP**, and unzip it. If you use git:

   ```
   git clone https://github.com/Landaaa2777/Black-Coffe-Brew.git
   cd Black-Coffe-Brew
   ```

2. Install it (only the first time):

   ```
   npm install
   ```

3. Start it:

   ```
   npm run dev
   ```

   The game's menu opens in your browser: **Play** goes into the café (`/kitchen.html`). The coffee site is at `/web-cafeteria/`.

To make the version that goes on the web: `npm run build` (the result is in `dist/`), and `npm run preview` to look at it.

## Controls in the kitchen

The menu lists the main ones under **How to play**. Besides the coffee methods there is **Free play**: no recipe and no orders, do what you want with everything in the kitchen.

- **Mouse:** look around. **W A S D:** walk.
- **The café:** **B** opens the shop (so does a click on the cash register), **T** takes another order, **O** opens the options.
- **Click:** use something or pick it up. **Shift + E:** pick up what the step needs.
- **Q:** go to the next tool (you walk there if it is out of reach). **I:** go to the fridge. **Z:** zoom. **1 to 7:** set the grind.
- **Pour:** pick up the kettle (or a jug, a pot, a bottle), aim at any cup, glass or brewer and hold the **right mouse button** (or **R**). It pours into the middle, faster the longer you hold; let go to stop. The line under the crosshair counts what has landed, for example `V60: 126 / 250 g`. Let go at the recipe's amount. What does not fit runs over the rim and down the outside of the vessel, and what misses lies on the counter. Carrying a full cup never spills it, only tipping it does.
- **Water and ice:** the refrigerator's two buttons open the tap or drop five cubes, whatever stands under them: the glass there runs over if you keep going, and it can be picked up like any other. The cubes float, slide out when the glass is tipped or too full, go into another glass, melt, and break if they fall to the floor.
- **Fire:** the small red **torch** by the window lights while you hold the **right mouse button** (or **R**). Held on anything for a second, it leaves a black mark. Then wood catches fire, spreads it and lights the room, glass breaks, and paper is alight at once and burns away; metal, china and stone just stay black. The alcohol lamp of the siphon can be picked up, or thrown, while it burns: if it breaks, the alcohol burns as it spills, runs and drips. The flames lean with the draught. To put a fire out, look at it with the kettle or any water in your hand and hold the right button.
- **Fire extinguisher:** the steel bottle beside the torch. Pick it up, aim at the base of the flames and hold the **right mouse button** (or **R**): it holds six litres of foam and reaches four metres. The foam sticks, settles and dries in about a minute; pour water on it to rinse it off. Restarting fills it again.
- **Outside:** walk through the room and out of its front door to the terrace over the sea. The stairs beside it go up to the lookout on the roof.
- With something in your hand: hold **E** to throw it, the **wheel** brings it closer or moves it away, **F** and the mouse turn it, **X** straightens it.
- **Backspace** (or *Restart* on the card): starts the mode again. What breaks stays broken until then; restarting brings it back whole, and the pieces stay on the floor.
- **Esc:** the pause menu. In a film, **Space** or **P** too; **Enter** skips the shot.

It runs in Chrome, Edge and Firefox on a computer. On a phone the kitchen has a stick to walk and three buttons, and loads the far view later so it starts sooner; a computer is still the better way to play.

## How it is built

- HTML, CSS and JavaScript with no framework, served by [Vite](https://vitejs.dev).
- The kitchen uses [three.js](https://threejs.org) r170 (MIT) for the 3D and [Rapier](https://rapier.rs) 0.21 (Apache-2.0) for the physics. The model and its light were made in Blender and baked into `models/`.
- The numbers of the café (prices, pay, the rival) are in `kitchen/idle/config.js` and its rules in `kitchen/idle/economy.js`, with no 3D in them. `docs/GDD.md` is the design document, in Spanish, with a note for each feature under `docs/features/`.
- The scroll animations on the coffee site use [GSAP](https://gsap.com).

## Tests

- `npm test` checks the rules of the café and its save, and that every text has its Spanish and Portuguese. It needs no browser and takes a few seconds. GitHub runs it on every push and pull request, and builds the site.
- `npm run test:kitchen` plays the game on its own in Chrome with no window: every method, the physics, the café, the story and the tower. Start the server first on port 5180 (`npx vite --port 5180`). It needs Google Chrome and a graphics card, and takes a good while.
- `node tools/idle-sim.mjs` plays a week of the café as numbers alone and prints when each milestone comes, to tune prices before anybody plays them.

## Publishing

`npm run deploy` builds the site and publishes it to the `gh-pages` branch, which GitHub Pages serves. Run it after pushing your changes.

## Credits

- Textures, HDRI and some props: [Poly Haven](https://polyhaven.com), CC0.
- Kitchen sounds: [BigSoundBank](https://bigsoundbank.com) (Joseph Sardin, CC0) and [Pixabay](https://pixabay.com) (Pixabay Content License). The Pixabay sounds may be used in this site, but must not be redistributed as separate files.
- The sounds of the story (the drive, the tower, a door, a bicycle bell, the blow, paper, the news): cut in `tools/story-sfx.py` from five packs by [Kenney](https://kenney.nl), all CC0: Impact Sounds, Sci-Fi Sounds, RPG Audio, Interface Sounds and Music Jingles.
- Footsteps, cloth, chairs and the sounds of the panels: cut in `tools/play-sfx.py` from three of those packs by Kenney (Impact Sounds, RPG Audio, Interface Sounds), CC0. A line with no recording has a few tones made in the page.
- The voices of the story are AI voices, not actors: made up from written descriptions with [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) and recorded with [ZONOS3-Mini](https://github.com/Zyphra/ZONOS3-Mini), both Apache-2.0. No real person’s voice was copied. `tools/voice/` makes them.
- The fire: the flames are a gas simulation that runs on the graphics card, written for this project. The sound of burning wood is two field recordings from Freesound, both CC0: [Campfire 02](https://freesound.org/s/729396/) by HECKFRICKER (the crackle) and [Fire Crackle and Flames 002](https://freesound.org/s/363092/) by TheWoodlandNomad (the flames). The torch, the whoosh and the hiss are synthesised.
- The rest of the site's images and animation frames list their source in the footer of the site.
