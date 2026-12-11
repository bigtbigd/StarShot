# STARSHOT ✦

A party game. Everyone gets the same prompts ("Name a fruit") and types one answer each.
Obvious answers barely leave the launch pad. Rare answers fly to deep space and score big.

## Start it

Double-click **`start.cmd`**. It finds Node.js and starts the game server.

The window then shows two addresses:

- **On this computer:** `http://localhost:3000`
- **Phones (same Wi-Fi):** an address such as `http://192.168.x.x:3000`

The first time you run it, Windows may ask whether Node.js can use the network. Click **Allow** (private networks), or phones won't be able to connect.

Stop the server by closing that window or pressing `Ctrl+C`.

Running it by hand works too: `node server.js` in this folder.

## Play

1. Open `http://localhost:3000` and click **Create a room**.
2. Choose a mode:
   - **Host screen** works like a game show. This computer (put it on a TV) shows the prompts, the countdown, and everyone's rockets. Players answer on their phones. Choose whether phones also show the prompt.
   - **Everyone plays** has no big screen. Every device shows the prompt, and the host plays too.
3. Players go to the phone address, enter the 4-digit PIN and a name, and appear in the lobby.
4. Click **Launch**. For each prompt:
   - the prompt appears in the middle of the screen while a pill counts down "the clock starts in 3"
   - the prompt slides up, the answer bar slides in, and everyone types one answer
   - your answer flies onto your rocket, which launches the instant you lock in and flies as high as the answer is rare. In Everyone plays mode your result shows right away, and your final score (shared answers, streaks) fills in once the whole crew has answered
   - the sky is one continuous world, and on phones your rocket keeps its height from prompt to prompt. It climbs through levels: launch site, cloud deck, aurora, low orbit, the Moon, Mars, the asteroid belt, Jupiter, Saturn, the ice giants, the Kuiper belt, a nebula and a black hole. The label beside the rocket names the level you're in.
   - on the Host screen, all the rockets launch side by side once everyone has answered
   - the leaderboard follows
   - whoever runs the game presses **ASCEND** (or Enter) to go to the next prompt. Otherwise it moves on by itself after a few seconds
5. After the last prompt you get a podium, a flight chart of your mission, a 📖 answer book for every prompt (all the answers, by altitude, with a search box; long altitudes show their first answers and a **+N more** button), and a **Share result** button (the share sheet on phones, otherwise it copies an emoji summary).

Every game deals a fresh random set of prompts. Each device remembers which prompts it has played (in the browser), and new games pick ones it hasn't seen first. Only after all 142 prompts are used do the oldest ones come back.

The title screen has one big **▲ Begin ascent ▲** button. **Party mode** (the card above it, or Join / Host in the corner) opens a separate screen to join with a PIN or host a room. Under the button: your ascent number and best score on this device.

The **☰** button in the top-left corner is always there. On the title screen it opens the main menu (Begin ascent, Star Party, Daily Challenge, Unlimited, Themed packs, Party mode, Join with PIN, Host a room, My Starshot, Trophies, Settings, Fonts, How to play, Sound). During a game it opens Resume, Sound, How to play and a way out. Players get **Leave game**, solo players **Quit to main menu**, and the host **End game for everyone**, which needs a second tap. The game clock keeps running while the menu is open.

**Begin ascent** starts a fresh set for one player. Solo skips the leaderboard: press **ASCEND** after each result to go straight to the next prompt.

Rare answers (Deep space and Supernova) get the full treatment: the screen closes in around your rocket with a heavy vignette, cinema bars and film grain, a heartbeat thumps as it slows for the final climb, and it lands with a deep boom.

## More ways to play

Each of these lives in its own file (listed in brackets), so any one can be taken out without touching the rest.

- **Star Party** (`public/js/starparty.js`, `game/bots.js`): a live public room anyone can drop into from the title screen. A new round starts every ~40 seconds while someone is there, and CPU pilots fill the room up to 5 so it never feels empty. The standings show a crowd report with everyone's answer.
- **Daily Challenge** (`public/js/modes.js`): the same 7 prompts for everyone today (a new set at midnight UTC). Your day streak is saved.
- **Unlimited** (`public/js/modes.js`): endless prompts, 20 seconds each, on 3 fuel cells. Below Low Orbit (or no answer) burns a cell, Deep Space or Supernova refuels one, and the run ends when the tank is empty.
- **Themed packs** (`public/js/modes.js`, `game/packs.js`): 7 prompts from one topic: Outer Space, Snack Attack, World Atlas, Science Lab, Wild Things, Arts & Culture, Game Night, Everyday Stuff, Sports Arena, Sound Check (music) and Screen Time (movies, TV, books, apps).
- **2× booster** (`public/js/boost.js`): arm it before you launch and that prompt scores double. One per game; in the Star Party and Unlimited it recharges every 5 rounds.
- **Emoji reactions** (`public/js/reactions.js`): in any room with other people, tap the 😀 button to send 🚀🔥😂🤯👏😱💀🌟. Reactions float up on every screen in the room, including the big host screen.
- **My Starshot** (`public/js/profile.js`): the LV chip in the top-right corner. XP and levels with rank titles, lifetime stats, the altitudes you've reached, your last 15 flights (each with its answer book), and 26 trophies. Levels and trophies unlock 9 rocket skins.
- **Settings and the Font lab** (`public/js/prefs.js`, `public/js/settings-ui.js`): 18 font styles (about 50 fonts) or mix your own, calm motion, music, vibration, your rocket's colour and skin, and your pilot name.

All their styles are in `public/css/features.css`. Everything is saved in the browser on this device.

### Typos and odd answers

- **Typos:** if you type `rambuttan`, the game asks *"Did you mean Rambutan?"* Press Launch again to confirm, or edit the answer.
- **Unknown answers:** an answer that isn't in the answer book can't be launched. You'll see "isn't in the answer book", and you can try a different answer while the clock runs.
- **Matching:** capital letters, accents, plurals and "the" don't matter. `Côte d'Ivoire` = `Ivory Coast`, `C++` and `C#` work, and so do `T-Rex` and `McDonald's`.

## Scoring

| Altitude    | Points | Meaning |
|-------------|-------:|---------|
| Supernova    | 100 | Practically nobody says this |
| Deep space   | 85  | Few get this far |
| Moonshot     | 60  | Past the obvious |
| Low orbit    | 30  | Cruising with the crowd |
| Stratosphere | 15  | Common, but off the ground |
| Liftoff      | 10  | The answer everyone blurts out |
| Misfire      | 0   | No answer |

Room bonuses and penalties:

- **Shared answers:** if several people say the same thing, each gets the points ÷ (1 + 0.5 × the number of others who said it).
- **Lone answer:** in rooms of 3+, an answer nobody else gave earns +5.
- **Streak:** Moonshot or higher on consecutive prompts earns +5, +10, +15, up to +20.
- **2× booster:** doubles everything that prompt earned (a misfire is still 0).

The altitude lists are my own estimates of which answers are common and which are rare. They aren't taken from real survey data, so adjust them if the results feel off.

## Add or edit prompts

Edit `game/prompts.js` or any `game/prompts-*.js` file (all of them are loaded). To give an existing prompt more Low Orbit, Moonshot or Deep Space answers, add them to its entry in `game/answers/*.js` (keys `low`, `moon`, `deep`). Answers already listed are skipped. To put a new prompt in a themed pack, add its id to `game/packs.js`. Each prompt looks like this:

```js
{ id: 'fruit', text: 'Name a fruit', tiers: [
  'Apple, Banana, Orange',            // Liftoff (most common)
  'Grape, Strawberry',                // Stratosphere
  'Mango, Pineapple',                 // Low orbit
  'Kiwi, Peach, Cherry|Cherries',     // Moonshot   ( | = also accept this spelling )
  'Lychee, Dragon fruit',             // Deep space
  'Rambutan, Salak, Jabuticaba',      // Supernova (rarest)
] }
```

**Supernova is a single answer per prompt**, the one-in-a-million pick, set in `game/supernova.js` (or `supernova: '...'` on the prompt itself; otherwise the last answer listed). Every other answer in the rarest group counts as Deep Space. So each prompt has a few common answers, a big pile of deep cuts and one top prize.

The built-in prompts list 5 groups. When a prompt has only 5, the 2nd group is split in half automatically: the first half becomes Stratosphere and the rest Low orbit. Give 6 groups to choose for yourself.

Restart the server after editing.

## Files

- `server.js`: game server (rooms, timers, scoring). No packages to install.
- `game/match.js`: answer matching and typo suggestions.
- `game/prompts.js`, `game/prompts-more.js`, `game/prompts-extra.js`, `game/prompts-sports.js`, `game/prompts-music.js`, `game/prompts-world.js`: the prompt lists (142 prompts, about 35,000 answers). `game/supernova.js`: each older prompt's Supernova.
- `game/answers-more.js` and `game/answers/*.js`: the extra deep-cut answer lists, merged into the older prompts at startup.
- `game/packs.js`: the themed packs. `game/bots.js`: the Star Party's CPU pilots.
- `public/`: everything the browser loads (`css/style.css`, `js/app.js` screens, `js/world.js` the sky world and your rocket's flight, `js/scene.js` big-screen launches and art helpers, `js/sfx.js` sound effects, and the feature files listed under *More ways to play*).
