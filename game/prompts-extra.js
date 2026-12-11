'use strict';

// Even more prompts (same format as prompts.js: 5 lists, the 2nd is split into Stratosphere / Low orbit,
// the last is the rarest: its `supernova` is the one-in-a-million answer, the rest count as Deep Space).
// Several are space themed, for the Outer Space pack.

const EXTRA = [
  {
    id: 'astronaut',
    text: 'Name a famous astronaut or cosmonaut',
    supernova: 'Jugderdemidiin Gurragchaa',
    tiers: [
      'Neil Armstrong|armstrong, Buzz Aldrin|aldrin, Yuri Gagarin|gagarin, Sally Ride',
      'John Glenn|glenn, Chris Hadfield|hadfield, Valentina Tereshkova|tereshkova, Mae Jemison|jemison, Alan Shepard|shepard, Michael Collins, Scott Kelly, Jim Lovell|lovell, Christa McAuliffe|mcauliffe, Tim Peake|peake, Peggy Whitson|whitson, Gus Grissom|grissom',
      'Alexei Leonov|leonov, Eileen Collins, Ed White, Gene Cernan|cernan, John Young, Pete Conrad, Alan Bean, Edgar Mitchell, Jack Swigert, Fred Haise, Wally Schirra, Gordon Cooper, Deke Slayton, Scott Carpenter, Mark Kelly, Sunita Williams|suni williams, Christina Koch, Jessica Meir, Kalpana Chawla|chawla, Guion Bluford|bluford, Roger Chaffee, Ellison Onizuka, Ronald McNair, Thomas Pesquet|pesquet, Samantha Cristoforetti|cristoforetti',
      'Harrison Schmitt, Dave Scott|david scott, James Irwin, Charlie Duke|charles duke, Stuart Roosa, Ken Mattingly, Rusty Schweickart, Dick Gordon|richard gordon, Bill Anders|william anders, Frank Borman, Tom Stafford|thomas stafford, Valeri Polyakov|polyakov, Sergei Krikalev|krikalev, Yang Liwei, Rakesh Sharma, Ilan Ramon, Franklin Chang-Diaz, Ulf Merbold, Jean-Loup Chretien, Helen Sharman, Roberta Bondar, Marc Garneau, Koichi Wakata, Gennady Padalka, Oleg Kononenko, Svetlana Savitskaya, Vladimir Komarov|komarov, Gherman Titov|titov, Pavel Belyayev',
      'Arnaldo Tamayo Mendez, Pham Tuan, Abdul Ahad Mohmand, Toktar Aubakirov, Muhammed Faris, Vladimir Remek, Miroslaw Hermaszewski, Sigmund Jahn, Georgi Ivanov, Dumitru Prunariu, Bertalan Farkas, Claudie Haignere, Jugderdemidiin Gurragchaa|gurragchaa',
    ],
  },
  {
    id: 'mission',
    text: 'Name a spacecraft or space mission',
    supernova: 'Polyus',
    tiers: [
      'Apollo 11|apollo, Space Shuttle|shuttle, Hubble|hubble space telescope, International Space Station|iss|space station',
      'Apollo 13, Sputnik|sputnik 1, Voyager|voyager 1|voyager 2, James Webb|jwst|james webb space telescope|webb, Challenger, Columbia, Discovery, Endeavour|endeavor, Atlantis, Falcon 9, Starship, Curiosity, Perseverance, Crew Dragon|dragon',
      'Gemini, Mercury, Vostok|vostok 1, Skylab, Mir, Saturn V|saturn 5, Pathfinder|mars pathfinder, Sojourner, Spirit, Opportunity, Cassini|cassini huygens, New Horizons, Juno, Pioneer 10|pioneer, Viking|viking 1, Galileo, Kepler, Chandrayaan|chandrayaan 3, Artemis|artemis 1|artemis 2, Ingenuity, Orion, Soyuz, Tiangong, Rosetta, Parker Solar Probe|parker',
      'Luna 2|luna, Lunokhod|lunokhod 1, Venera|venera 7, Mariner 4|mariner, Philae, Huygens, Dawn, Stardust, Deep Impact, Hayabusa|hayabusa 2, Ulysses, Magellan, Messenger, Giotto, Vega 1, Buran, Salyut 1|salyut, Spitzer, Gaia, Chandra, Herschel, Planck, OSIRIS-REx|osiris rex, Lucy, DART, Psyche, Europa Clipper, BepiColombo, Akatsuki, Mangalyaan|mars orbiter mission, Tianwen-1|tianwen, Zhurong, Beresheet, Hope|hope probe|al amal',
      'Vanguard 1|vanguard, Explorer 1, Luna 9, Zond 5, Kosmos 482, Phobos 2, Mars 3, Genesis, Sakigake, Hiten, Nozomi, IKAROS, Deep Space 1, LCROSS, Beagle 2, Fobos-Grunt|fobos grunt, Venera 13, Vega 2, Polyus',
    ],
  },
  {
    id: 'stars',
    text: 'Name a star (other than the Sun)',
    supernova: 'Zubeneschamali',
    tiers: [
      'Polaris|north star|pole star, Sirius|dog star, Betelgeuse|beetlejuice',
      'Vega, Rigel, Alpha Centauri|alpha centauri a, Proxima Centauri|proxima, Antares, Aldebaran, Arcturus, Canopus, Spica, Deneb, Altair, Capella, Pollux, Castor, Regulus',
      'Bellatrix, Procyon, Fomalhaut, Achernar, Mira, Algol|demon star, Barnard\'s Star|barnards star, Mintaka, Alnitak, Alnilam, Saiph, Mizar, Alcor, Dubhe, Merak, Thuban, Eta Carinae, Rigil Kentaurus, Tau Ceti, Epsilon Eridani, Wolf 359, Hadar|beta centauri, Acrux, Shaula, Hamal, Mirfak, Elnath, Alphard, Denebola, Polaris Australis|sigma octantis',
      'VY Canis Majoris|vy cma, UY Scuti, Tabby\'s Star|tabbys star|kic 8462852, Przybylski\'s Star|przybylskis star, Kapteyn\'s Star|kapteyns star, Luyten\'s Star|luytens star, Gliese 581, TRAPPIST-1|trappist 1, Kepler-452, Lalande 21185, Ross 128, Groombridge 1618, Zeta Reticuli, 61 Cygni, R Doradus, Stephenson 2-18, Methuselah|hd 140283, Cor Caroli, Albireo, Zubenelgenubi, Sualocin, Rotanev, Alcyone, Electra, Maia, Merope, Taygeta, Pleione, Atlas',
      'Gienah, Sadalsuud, Sadalmelik, Alkaid|benetnasch, Algorab, Kochab, Pherkad, Alderamin, Errai, Schedar, Caph, Ruchbah, Achird, Tarazed, Unukalhai, Rasalhague, Rasalgethi, Kornephoros, Muphrid, Nekkar, Seginus, Izar|pulcherrima, Vindemiatrix, Porrima, Diphda, Ankaa, Avior, Miaplacidus, Zubeneschamali',
    ],
  },
  {
    id: 'spacemovie',
    text: 'Name a movie set in space',
    supernova: 'Ikarie XB-1',
    tiers: [
      'Star Wars, Interstellar, Gravity, The Martian|martian',
      'Apollo 13, Alien|aliens, 2001: A Space Odyssey|2001 a space odyssey|2001, Star Trek, Armageddon, Guardians of the Galaxy, WALL-E|wall e|walle, Avatar, Passengers, Ad Astra, Lightyear, Treasure Planet, Spaceballs, Dune',
      'Prometheus, Event Horizon, Contact, Moon, Sunshine, First Man, Hidden Figures, The Right Stuff|right stuff, Elysium, Life, High Life, Galaxy Quest, Space Jam, Titan A.E.|titan ae, Lost in Space, Space Cowboys, Deep Impact, The Fifth Element|fifth element, Starship Troopers, Serenity, Pandorum, Europa Report, Don\'t Look Up|dont look up, Rogue One, Solo, Flight of the Navigator, Space Chimps',
      'Solaris, Silent Running, Dark Star, Outland, Forbidden Planet, Barbarella, Flash Gordon, Enemy Mine, 2010: The Year We Make Contact|2010, Mission to Mars, Red Planet, Apollo 18, Stowaway, The Black Hole|black hole, Saturn 3, Moonraker, Space Truckers, Jason X, The Ice Pirates|ice pirates, Battle Beyond the Stars, Destination Moon, Marooned, Planet of the Vampires, Lifeforce, The Wandering Earth|wandering earth, Space Sweepers',
      'Aelita, Woman in the Moon|frau im mond, A Trip to the Moon|trip to the moon|le voyage dans la lune, Planeta Bur|planet of storms, Cosmic Voyage, Ikarie XB-1|ikarie xb 1|ikarie',
    ],
  },
  {
    id: 'videogame',
    text: 'Name a video game',
    supernova: 'Desert Bus',
    tiers: [
      'Minecraft, Fortnite, Mario|super mario|super mario bros, Tetris, Pac-Man|pacman|pac man',
      'Call of Duty|cod, Grand Theft Auto|gta, Roblox, Pokemon, Zelda|legend of zelda|the legend of zelda, Halo, Among Us, Sonic|sonic the hedgehog, Animal Crossing, The Sims|sims, FIFA|ea fc, Mario Kart, Overwatch, League of Legends|lol, Candy Crush',
      'Portal, Doom, Skyrim, Fallout, Street Fighter, Mortal Kombat, Elden Ring, Stardew Valley, Rocket League, Terraria, Splatoon, Kirby, Donkey Kong, Space Invaders, Galaga, Asteroids, Frogger, Red Dead Redemption, Uncharted, God of War, The Last of Us|last of us, Final Fantasy, Metroid, Fall Guys',
      'Celeste, Hollow Knight, Undertale, Katamari Damacy|katamari, Okami, Shadow of the Colossus, Braid, Limbo, Journey, Outer Wilds, Hades, Myst, Ico, Psychonauts, Earthbound, Chrono Trigger, Disco Elysium, Return of the Obra Dinn|obra dinn, Baba Is You, Factorio, Kerbal Space Program|kerbal, No Man\'s Sky|no mans sky, Subnautica, Spelunky, Into the Breach, Papers Please',
      'Steel Battalion, Noby Noby Boy, Mr. Mosquito, Tokimeki Memorial, Pepsiman, Cosmic Osmo, Rez, Vib-Ribbon, LSD: Dream Emulator|lsd dream emulator, Gitaroo Man, Mother 3, Seaman, Desert Bus',
    ],
  },
  {
    id: 'partygame',
    text: 'Name a party game',
    supernova: 'Are You There Moriarty',
    tiers: [
      'Charades, Twister, Truth or Dare, Musical chairs',
      'Pin the tail on the donkey|pin the tail, Spin the bottle, Two truths and a lie, Never have I ever, Pictionary, Telephone|chinese whispers, Heads Up, Mafia|werewolf, Hot potato, Would you rather, Hide and seek, Freeze dance, Limbo, Karaoke, Scavenger hunt',
      'Apples to Apples, Cards Against Humanity, Codenames, Taboo, Scattergories, Catchphrase, Mad Libs, Murder mystery, Sardines, Wink murder|murder in the dark, Celebrity|the hat game|fishbowl, Musical statues, Pass the parcel, Bingo, Balderdash, Paranoia, Most likely to, 20 questions|twenty questions, Who am I|headbands, Egg and spoon race|egg and spoon, Sack race, Pinata',
      'Exquisite corpse|consequences, Botticelli, Fictionary, Kim\'s game|kims game, Ghost, Squeak piggy squeak, Sleeping lions, Psychiatrist, Chubby bunny, Bobbing for apples|apple bobbing, Zip zap zop, Ninja, Wax museum, Heads down thumbs up|seven up, Telestrations, Spoons, Signs',
      'Snapdragon, Hunt the slipper, Blind man\'s buff|blind mans buff|blind mans bluff, Postman\'s knock|postmans knock, Up Jenkins, Pass the orange, Forfeits, Are You There Moriarty|are you there moriarty',
    ],
  },
  {
    id: 'chess',
    text: 'Name a chess term',
    supernova: 'Fingerfehler',
    tiers: [
      'Checkmate, Check, King, Queen, Pawn',
      'Rook, Bishop, Knight, Stalemate, Castling|castle, Promotion, Opening, Endgame, Draw, Resign|resignation, Grandmaster',
      'En passant, Fork, Pin, Skewer, Gambit, Blunder, Zugzwang, Fianchetto, Sacrifice|sac, Discovered attack|discovered check, Back rank mate, Scholar\'s mate|scholars mate, Fool\'s mate|fools mate, Sicilian|sicilian defense, Queen\'s Gambit|queens gambit, Elo|elo rating, Blitz, Tempo',
      'Zwischenzug, J\'adoube|jadoube, Luft, Smothered mate, Perpetual check|perpetual, Outpost, Isolani|isolated pawn, Opposition, Prophylaxis, Desperado, Windmill, Underpromotion, Ruy Lopez, Caro-Kann|caro kann, Berlin defense|berlin, Lucena position|lucena, Philidor position|philidor, Bughouse, Swindle, Patzer, Kibitzer|kibitz, Hypermodern',
      'Zeitnot, Epaulette mate, Anastasia\'s mate|anastasias mate, Boden\'s mate|bodens mate, Fortress, Greek gift, Hippopotamus|hippopotamus defence, Bongcloud|bongcloud attack, Grob|grobs attack, Trebuchet, Fingerfehler',
    ],
  },
  {
    id: 'playground',
    text: 'Name a playground game',
    supernova: 'Ringolevio',
    tiers: [
      'Tag|tig, Hide and seek, Hopscotch, Jump rope|skipping|skipping rope',
      'Four square|4 square, Red rover, Dodgeball, Kickball, Tetherball, Marbles, Freeze tag, Capture the flag, Red light green light, Simon says, Duck duck goose, Mother may I, Leapfrog',
      'Cat\'s cradle|cats cradle, Jacks|knucklebones, Hot potato, British bulldog|bulldog, Kiss chase, What\'s the time Mr Wolf|whats the time mr wolf, Stuck in the mud, Conkers, Ring around the rosie|ring a ring o roses, Sharks and minnows, Wall ball, Butts up, Chinese jump rope|elastics, Pat-a-cake|clapping games, Grandmother\'s footsteps|grandmothers footsteps, Statues, Tug of war, Sack race, Shadow tag, Cops and robbers',
      'Kabaddi, Kho kho, Gilli danda, Gaga ball|ga ga, Spud, Mumblety peg|mumbly peg, Kick the can, Pickle, Steal the bacon, Fox and geese, Chain tag|chain tig, Lava monster, Octopus, Blob, Ghost in the graveyard, Sardines, Off ground tag|off ground touch, Piggy in the middle|monkey in the middle, Queenie, Hula hoop',
      'Johnny on the pony|johnny on a pony, Stoop ball|stoopball, Skully|skelly|skellies, Kick the wicket, Ring taw, Peever, Tip-cat|tipcat, Ringolevio',
    ],
  },
  {
    id: 'icecream',
    text: 'Name an ice cream flavor',
    supernova: 'Moon mist',
    tiers: [
      'Vanilla, Chocolate, Strawberry, Cookies and cream|cookies n cream',
      'Mint chocolate chip|mint choc chip|mint chip|mint, Rocky road, Cookie dough, Butter pecan, Neapolitan, Pistachio, Coffee, Salted caramel|caramel, Birthday cake|cake batter, Chocolate chip, Moose tracks, Rum raisin, Cherry Garcia, Chocolate fudge brownie|brownie',
      'Black cherry|cherry, Peach, Mango, Coconut, Banana, Raspberry|raspberry ripple, Lemon, Matcha|green tea, Cheesecake, Tiramisu, Peanut butter, Butterscotch, Cotton candy|candy floss, Bubblegum|bubble gum, Spumoni, French vanilla, Pralines and cream, Chunky Monkey, Phish Food, Half Baked, Superman, Blue moon, Stracciatella, Hazelnut|gianduja, Dulce de leche, Toffee',
      'Ube, Black sesame, Lavender, Honey lavender, Earl grey, Rose, Pumpkin, Eggnog, Maple walnut, Grape-Nuts|grape nuts|grapenut, Tutti frutti, Kulfi, Lucuma, Durian, Taro, Red bean, Sweet corn, Olive oil, Goat cheese, Brown bread, Avocado, Cinnamon, Fig, Ginger, Licorice|liquorice, Horchata, Thai tea, Biscoff|speculoos, Rhubarb, Hokey pokey',
      'Basil, Wasabi, Garlic, Bacon, Squid ink, Charcoal, Ghost pepper, Foie gras, Saffron, Pine needle, Sea urchin|uni, Blue cheese, Cheddar, Cucumber, Jalapeno, Tomato, Moon mist',
    ],
  },
  {
    id: 'cereal',
    text: 'Name a breakfast cereal',
    supernova: 'C-3PO\'s',
    tiers: [
      'Cheerios, Frosted Flakes|frosties, Lucky Charms, Froot Loops|fruit loops',
      'Cinnamon Toast Crunch, Corn Flakes|cornflakes, Rice Krispies|rice bubbles, Cocoa Puffs, Cap\'n Crunch|captain crunch|capn crunch, Raisin Bran, Honey Nut Cheerios, Special K, Trix, Apple Jacks, Fruity Pebbles, Cocoa Pebbles, Golden Grahams, Reese\'s Puffs|reeses puffs, Honey Bunches of Oats',
      'Corn Pops, Kix, Life, Chex, Wheaties, Shredded Wheat|shreddies, Frosted Mini-Wheats|mini wheats|frosted mini wheats, Cocoa Krispies|coco pops, Count Chocula, Honey Smacks|sugar smacks, Crunch Berries, Granola, Muesli, Weetabix, Grape-Nuts|grape nuts, Golden Crisp, Cookie Crisp, Bran Flakes, Alpha-Bits|alpha bits, Oatmeal|porridge, Crispix, Honeycomb, Cinnamon Life',
      'Franken Berry, Boo Berry, Waffle Crisp, Oreo O\'s|oreo os, Mr. T Cereal|mr t cereal, Smurf-Berry Crunch|smurf berry crunch, Kaboom, Corn Bran, Product 19, Total, Basic 4, Cracklin\' Oat Bran|cracklin oat bran, Mueslix, Puffins, Kashi, Golden Nuggets, Krave, Frosted Cheerios, Clusters',
      'Quisp, Quake, Freakies, Fruit Brute, Yummy Mummy, Sir Grapefellow, King Vitaman, Urkel-O\'s|urkelos|urkel os, Nerds Cereal, E.T. Cereal|et cereal, Ice Cream Cones, C-3PO\'s|c3pos|c 3pos|c-3pos',
    ],
  },
  {
    id: 'superpower',
    text: 'Name a superpower',
    supernova: 'Umbrakinesis',
    tiers: [
      'Flying|flight|fly, Invisibility|invisible, Super strength|strength, Teleportation|teleport',
      'Mind reading|telepathy|read minds, Time travel, Super speed|speed, X-ray vision, Telekinesis, Shapeshifting|shape shifting, Healing|healing factor, Laser eyes|heat vision, Freeze time|stop time|time stop, Immortality, Breathing underwater|water breathing',
      'Shrinking, Stretching|elasticity, Fire control|pyrokinesis, Weather control, Force field, Super hearing, Night vision, Mind control, Precognition|see the future, Talking to animals|animal communication, Wall crawling|wall climbing, Phasing|intangibility, Duplication|cloning, Electricity|electrokinesis, Ice powers|cryokinesis, Regeneration, Super jump, Danger sense|spidey sense, Size changing, Magnetism',
      'Technopathy, Probability manipulation, Matter manipulation, Reality warping, Astral projection, Echolocation, Photographic memory, Power absorption|power mimicry, Hydrokinesis|water control, Geokinesis|earth control, Chlorokinesis|plant control, Sonic scream|sound manipulation, Density control, Invulnerability, Gravity control, Portal creation|portals, Illusions|illusion, Empathy, Possession, Clairvoyance, Necromancy, Petrification, Omnilingualism|speak every language',
      'Ferrokinesis, Hemokinesis|blood control, Ergokinesis, Photokinesis|light control, Biokinesis, Aerokinesis|wind control, Mnemokinesis|memory manipulation, Umbrakinesis|shadow control',
    ],
  },
  {
    id: 'musical',
    text: 'Name a musical',
    supernova: 'Via Galactica',
    tiers: [
      'Hamilton, The Lion King|lion king, Wicked, Grease, Cats',
      'Les Miserables|les mis, The Phantom of the Opera|phantom of the opera|phantom, Mamma Mia, Chicago, Annie, The Sound of Music|sound of music, Rent, Hairspray, West Side Story, Matilda, Frozen, Dear Evan Hansen, Mary Poppins, The Greatest Showman|greatest showman, La La Land, High School Musical',
      'The Book of Mormon|book of mormon, Oklahoma, Cabaret, Hadestown, Into the Woods, Jersey Boys, Avenue Q, Fiddler on the Roof, Evita, Jesus Christ Superstar, Joseph and the Amazing Technicolor Dreamcoat|joseph, Little Shop of Horrors, Sweeney Todd, Six, Waitress, Kinky Boots, Aladdin, Beauty and the Beast, Mean Girls, Beetlejuice, Heathers, Spring Awakening, Miss Saigon, A Chorus Line|chorus line, My Fair Lady, Hello Dolly, Guys and Dolls, Singin\' in the Rain|singing in the rain|singin in the rain, Oliver',
      'Starlight Express, Come From Away, Sunday in the Park with George, Pippin, Godspell, Hair, Company, Follies, Assassins, Urinetown, Bat Out of Hell, Blood Brothers, Starmania, Carousel, Brigadoon, Kiss Me Kate, Anything Goes, Show Boat|showboat, The Music Man|music man, Sweet Charity, Bye Bye Birdie, Once, Fun Home, Next to Normal, Natasha Pierre and the Great Comet of 1812|great comet, Ride the Cyclone, Be More Chill, Spamalot, Xanadu',
      'Rockabye Hamlet, Dude, Carrie, Dance of the Vampires|tanz der vampire, Lestat, Kelly, Rags, Got Tu Go Disco, Bring Back Birdie, Via Galactica',
    ],
  },
  {
    id: 'desert',
    text: 'Name a desert',
    supernova: 'Carcross',
    tiers: [
      'Sahara, Mojave',
      'Gobi, Atacama, Kalahari, Arabian|arabian desert, Sonoran, Antarctic|antarctica|antarctic desert, Death Valley, Namib, Great Basin, Chihuahuan, Thar|great indian desert, Arctic',
      'Great Victoria, Taklamakan|taklimakan, Patagonian|patagonia, Syrian, Great Sandy, Simpson, Painted Desert, Negev, Sinai, Karakum, Kyzylkum, Rub\' al Khali|rub al khali|empty quarter, Danakil, Dasht-e Kavir|dasht e kavir, Lut|dasht-e lut|dasht e lut, Black Rock, White Sands, Colorado Desert, Ordos, Judean',
      'Gibson, Tanami, Strzelecki, Little Sandy, Sturt Stony, Nefud|an nafud, Dahna|ad dahna, Ustyurt, Thal, Cholistan, Registan, Kharan, Monte, Sechura, La Guajira, Owyhee, Red Desert, Alvord, Jornada del Muerto, Badain Jaran, Tengger, Kumtag, Gurbantunggut, Lop|lop desert, Tabernas, Bardenas Reales',
      'Accona, Bledow|bledow desert, Oleshky Sands|oleshky, Deliblato Sands|deliblato, Tatacoa, Lencois Maranhenses|maranhenses, Jalapao, Carcross',
    ],
  },
  {
    id: 'landmark',
    text: 'Name a famous landmark',
    supernova: 'Nan Madol',
    tiers: [
      'Eiffel Tower, Statue of Liberty, Great Wall of China|great wall, Big Ben',
      'Taj Mahal, Colosseum|coliseum, Empire State Building, Pyramids|pyramids of giza|great pyramid|great pyramid of giza, Leaning Tower of Pisa|tower of pisa|leaning tower, Golden Gate Bridge, Mount Rushmore, Burj Khalifa, Sydney Opera House|opera house, White House, Stonehenge, Machu Picchu, Christ the Redeemer',
      'Parthenon, Sagrada Familia, Notre Dame, Kremlin, Petra, Angkor Wat, Tower Bridge, Buckingham Palace, Space Needle, CN Tower, Arc de Triomphe, Louvre, Neuschwanstein, Alhambra, Chichen Itza, Forbidden City, Gateway Arch, Hollywood Sign, Brandenburg Gate, Sphinx|great sphinx, Pentagon, Times Square, Tower of London, Westminster Abbey, St Basil\'s Cathedral|st basils, Hagia Sophia, Acropolis, Easter Island|moai',
      'Atomium, Hallgrimskirkja, Fallingwater, Chrysler Building, Flatiron Building, Petronas Towers, The Shard|shard, The Gherkin|gherkin, Lotus Temple, Potala Palace, Borobudur, Shwedagon Pagoda, Terracotta Army, Mont Saint-Michel|mont st michel, Meteora, Rila Monastery, Kinkaku-ji|golden pavilion, Himeji Castle, Fushimi Inari, Sydney Harbour Bridge, Golden Temple, Blue Mosque, Bran Castle, Charles Bridge, Stari Most, Skellig Michael, Lalibela, Great Mosque of Djenne|djenne, Sanchi Stupa',
      'Bibliotheca Alexandrina, Kunta Kinteh Island, Derinkuyu, Gobekli Tepe, Sigiriya, Paro Taktsang|tigers nest, Ponte Vecchio, Kizhi Pogost, Hang Son Doong, Nan Madol',
    ],
  },
];

module.exports = { EXTRA };
