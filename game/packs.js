'use strict';
// Themed packs: a solo run of prompts from one topic. Prompt ids from prompts.js / prompts-more.js / prompts-extra.js.
// A prompt can sit in more than one pack.
const PACKS = {
  space: { name: 'Outer Space', emoji: '🪐', ids: ['planets', 'constellations', 'moons', 'astronaut', 'mission', 'stars', 'spacemovie'] },
  food: { name: 'Snack Attack', emoji: '🍕', ids: ['fruit', 'veg', 'breakfast', 'fastfood', 'cheese', 'pasta', 'topping', 'spice', 'candy', 'bread', 'dessert', 'nut', 'soup', 'sandwich', 'coffee', 'japanfood', 'mexfood', 'icecream', 'cereal'] },
  atlas: { name: 'World Atlas', emoji: '🌍', ids: ['africa', 'states', 'capitals', 'asia', 'samerica', 'seas', 'mountain', 'river', 'island', 'europe', 'currency', 'language', 'desert', 'landmark'] },
  science: { name: 'Science Lab', emoji: '🔭', ids: ['planets', 'elements', 'bones', 'constellations', 'moons', 'organ', 'weather', 'gem', 'scientist', 'unit', 'shape', 'greek'] },
  wild: { name: 'Wild Things', emoji: '🦖', ids: ['dogs', 'birds', 'dinosaurs', 'ocean', 'insect', 'mammal', 'reptile', 'catbreed', 'farm', 'tree', 'flower', 'myth'] },
  arts: { name: 'Arts & Culture', emoji: '🎨', ids: ['instruments', 'hero', 'dance', 'genre', 'painter', 'composer', 'shakespeare', 'greekgod', 'president', 'font', 'code', 'musical', 'superpower'] },
  play: { name: 'Game Night', emoji: '🎲', ids: ['sports', 'boardgames', 'cardgame', 'martial', 'toy', 'console', 'videogame', 'partygame', 'chess', 'playground'] },
  stuff: { name: 'Everyday Stuff', emoji: '🧰', ids: ['cars', 'kitchen', 'colors', 'tool', 'clothing', 'hat', 'shoe', 'boat'] },
};

// add ids to a pack (for prompt files that bring new prompts)
function addToPack(pack, ...ids) {
  if (PACKS[pack]) for (const id of ids) if (!PACKS[pack].ids.includes(id)) PACKS[pack].ids.push(id);
}

module.exports = { PACKS, addToPack };
