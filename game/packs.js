'use strict';
// Themed packs: a solo run of prompts from one topic. Prompt ids from prompts.js and the prompts-*.js files.
// A prompt can sit in more than one pack.
const PACKS = {
  space: { name: 'Outer Space', emoji: '🪐', ids: ['planets', 'constellations', 'moons', 'astronaut', 'mission', 'stars', 'spacemovie'] },
  food: { name: 'Snack Attack', emoji: '🍕', ids: ['fruit', 'veg', 'breakfast', 'fastfood', 'cheese', 'pasta', 'topping', 'spice', 'candy', 'bread', 'dessert', 'nut', 'soup', 'sandwich', 'coffee', 'japanfood', 'mexfood', 'icecream', 'cereal'] },
  atlas: { name: 'World Atlas', emoji: '🌍', ids: ['africa', 'states', 'capitals', 'uscity', 'worldcity', 'tallthing', 'asia', 'samerica', 'seas', 'mountain', 'river', 'island', 'europe', 'currency', 'language', 'desert', 'landmark'] },
  science: { name: 'Science Lab', emoji: '🔭', ids: ['planets', 'elements', 'bones', 'constellations', 'moons', 'organ', 'weather', 'gem', 'scientist', 'unit', 'shape', 'greek'] },
  wild: { name: 'Wild Things', emoji: '🦖', ids: ['dogs', 'birds', 'dinosaurs', 'ocean', 'insect', 'manylegs', 'mammal', 'reptile', 'catbreed', 'farm', 'tree', 'flower', 'myth'] },
  arts: { name: 'Arts & Culture', emoji: '🎨', ids: ['instruments', 'hero', 'dance', 'genre', 'painter', 'composer', 'shakespeare', 'greekgod', 'president', 'ancient', 'author', 'font', 'code', 'musical', 'superpower'] },
  play: { name: 'Game Night', emoji: '🎲', ids: ['sports', 'boardgames', 'cardgame', 'martial', 'toy', 'console', 'videogame', 'partygame', 'chess', 'playground'] },
  stuff: { name: 'Everyday Stuff', emoji: '🧰', ids: ['cars', 'kitchen', 'colors', 'tool', 'clothing', 'hat', 'shoe', 'boat', 'paint', 'room', 'furniture', 'job', 'drink', 'vehicle', 'app', 'hobby', 'emotion', 'holiday'] },
  sports: { name: 'Sports Arena', emoji: '🏆', ids: ['sports', 'martial', 'nflteam', 'nbateam', 'mlbteam', 'nhlteam', 'soccerclub', 'soccerplayer', 'hoopsplayer', 'footballplayer', 'tennisplayer', 'golfer', 'f1driver', 'fighter', 'sportsgear', 'stadium', 'trophy', 'position'] },
  music: { name: 'Sound Check', emoji: '🎵', ids: ['instruments', 'genre', 'composer', 'musical', 'band', 'singer', 'rapper', 'swiftsong', 'beatlessong', 'album', 'groups', 'xmassong', 'musicterm', 'festival', 'disneysong', 'guitarist', 'drummer', 'countrysinger', 'dj', 'kpop'] },
  screen: { name: 'Screen Time', emoji: '🎬', ids: ['spacemovie', 'animatedmovie', 'tvshow', 'videogame', 'hero', 'superpower', 'author', 'app'] },
};

// add ids to a pack (for prompt files that bring new prompts)
function addToPack(pack, ...ids) {
  if (PACKS[pack]) for (const id of ids) if (!PACKS[pack].ids.includes(id)) PACKS[pack].ids.push(id);
}

module.exports = { PACKS, addToPack };
