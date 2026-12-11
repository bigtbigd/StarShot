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
5. After the last prompt you get a podium, a flight chart of your mission, and a **Copy result** button with an emoji summary to share.

Every game deals a fresh random set of prompts. Each device remembers which prompts it has played (in the browser), and new games pick ones it hasn't seen first. Only after all 78 prompts are used do the oldest ones come back.

The title screen has one big **▲ Begin ascent ▲** button. **Party mode** (the card above it, or Join / Host in the corner) opens a separate screen to join with a PIN or host a room. Under the button: your ascent number and best score on this device.

The **☰** button in the top-left corner is always there. On the title screen it opens the main menu (Daily ascent, Party mode, Join with PIN, Host a room, How to play, Sound, plus your stats). During a game it opens Resume, Sound, How to play and a way out. Players get **Leave game**, solo players **Quit to main menu**, and the host **End game for everyone**, which needs a second tap. The game clock keeps running while the menu is open.

**Begin ascent** starts a fresh set for one player. Solo skips the leaderboard: press **ASCEND** after each result to go straight to the next prompt.

Rare answers (Deep space and Supernova) get the full treatment: the screen closes in around your rocket with a heavy vignette, cinema bars and film grain, a heartbeat thumps as it slows for the final climb, and it lands with a deep boom.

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

The altitude lists are my own estimates of which answers are common and which are rare. They aren't taken from real survey data, so adjust them if the results feel off.

## Add or edit prompts

Edit `game/prompts.js` or `game/prompts-more.js` (both are loaded). Each prompt looks like this:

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
- `game/prompts.js` and `game/prompts-more.js`: the prompt lists (78 prompts).
- `public/`: everything the browser loads (`css/style.css`, `js/app.js` screens, `js/world.js` the sky world and your rocket's flight, `js/scene.js` big-screen launches and art helpers, `js/sfx.js` sound effects).
