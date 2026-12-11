'use strict';

// Prompt bank.
// Each prompt lists answers from the one everyone blurts out to the one almost nobody thinks of.
// Give 6 lists (Liftoff, Stratosphere, Low orbit, Moonshot, Deep space, Supernova), or 5 lists:
// then the 2nd list is split in half automatically (first half Stratosphere, rest Low orbit).
// Inside a list: comma separated answers. "Name|alias|alias" = extra accepted spellings.
// Answers that aren't listed are rejected, so players have to try something else.
//
// Add your own prompts at the bottom: copy one block and change it.

const PROMPTS = [
  {
    id: 'fruit',
    text: 'Name a fruit',
    tiers: [
      'Apple, Banana, Orange, Strawberry',
      'Grape, Mango, Watermelon, Pineapple, Peach, Cherry, Blueberry, Pear, Kiwi|kiwifruit, Lemon, Raspberry',
      'Lime, Plum, Coconut, Papaya, Cantaloupe, Grapefruit, Pomegranate, Blackberry, Apricot, Nectarine, Honeydew, Avocado, Tomato, Fig, Cranberry, Tangerine, Clementine, Passion fruit|passionfruit, Dragon fruit|dragonfruit|pitaya',
      'Lychee|litchi, Guava, Persimmon, Kumquat, Starfruit|carambola, Date, Mandarin, Gooseberry, Elderberry, Quince, Jackfruit, Durian, Plantain, Boysenberry, Mulberry, Olive, Blood orange, Yuzu, Tamarind, Huckleberry',
      'Rambutan, Mangosteen, Cherimoya|custard apple, Feijoa, Salak|snake fruit, Longan, Loquat, Medlar, Soursop|guanabana, Ackee, Jabuticaba, Pawpaw, Sapodilla, Physalis|ground cherry, Lingonberry, Cloudberry, Miracle fruit|miracle berry, Bilberry, Jujube, Ugli fruit, Cupuacu, Marula, Breadfruit, Pitanga|surinam cherry, Calamansi',
    ],
  },
  {
    id: 'africa',
    text: 'Name a country in Africa',
    tiers: [
      'Egypt, Nigeria, South Africa, Kenya',
      'Ethiopia, Morocco, Ghana, Madagascar, Somalia, Sudan, Algeria, Congo|democratic republic of the congo|drc|republic of the congo|congo brazzaville|congo kinshasa',
      'Libya, Tunisia, Uganda, Tanzania, Zimbabwe, Rwanda, Senegal, Cameroon, Mali, Angola, Zambia, Botswana, Namibia, Ivory Coast|cote divoire|cote d ivoire, Mozambique, Liberia, Sierra Leone, Chad, Niger, South Sudan',
      'Malawi, Burkina Faso, Benin, Togo, Guinea, Gabon, Eritrea, Mauritania, Mauritius, Lesotho, Eswatini|swaziland, Gambia, Burundi, Central African Republic|car, Djibouti',
      'Comoros, Seychelles, Cape Verde|cabo verde, Sao Tome and Principe|sao tome, Equatorial Guinea, Guinea-Bissau|guinea bissau',
    ],
  },
  {
    id: 'dogs',
    text: 'Name a dog breed',
    tiers: [
      'Golden Retriever|golden, Labrador|labrador retriever|lab, German Shepherd, Poodle, Husky|siberian husky',
      'Bulldog|english bulldog, French Bulldog|frenchie, Chihuahua, Beagle, Pug, Dalmatian, Rottweiler, Pit Bull|pitbull|american pit bull terrier, Corgi|welsh corgi|pembroke welsh corgi, Dachshund|wiener dog|sausage dog, Shih Tzu, Great Dane, Border Collie',
      'Boxer, Doberman|dobermann|doberman pinscher, Yorkshire Terrier|yorkie, Pomeranian, Maltese, Australian Shepherd|aussie, Saint Bernard|st bernard, Bernese Mountain Dog, Cocker Spaniel, Greyhound, Collie|rough collie, Shiba Inu, Akita, Samoyed, Malamute|alaskan malamute, Bloodhound, Basset Hound, Jack Russell|jack russell terrier, Schnauzer, Cavalier King Charles Spaniel|cavalier, Boston Terrier, Labradoodle, Goldendoodle, Mastiff, Newfoundland, Chow Chow',
      'Whippet, Weimaraner, Vizsla, Bichon Frise|bichon, Papillon, Shar Pei, Basenji, Afghan Hound, Pointer|german shorthaired pointer, Bull Terrier, Westie|west highland white terrier, Scottish Terrier|scottie, Irish Wolfhound, Great Pyrenees, Cane Corso, Rhodesian Ridgeback, Havanese, Lhasa Apso, Pekingese, Staffordshire Bull Terrier|staffy, Airedale|airedale terrier, Springer Spaniel, Belgian Malinois|malinois, Italian Greyhound, Saluki, Keeshond, Leonberger',
      'Xoloitzcuintli|xolo|mexican hairless, Puli, Komondor, Bergamasco, Lagotto Romagnolo, Otterhound, Norwegian Lundehund|lundehund, Azawakh, Mudi, Sloughi, Kooikerhondje, Catahoula, Borzoi, Bedlington Terrier, Dandie Dinmont Terrier, Chinook, Thai Ridgeback, Peruvian Inca Orchid, Tibetan Mastiff, Schipperke, Affenpinscher, Kuvasz, Briard, Pumi, Stabyhoun, Lowchen',
    ],
  },
  {
    id: 'planets',
    text: 'Name a planet or dwarf planet',
    tiers: [
      'Earth, Mars, Jupiter, Saturn',
      'Venus, Mercury, Neptune, Pluto',
      'Uranus',
      'Ceres, Eris',
      'Haumea, Makemake, Sedna, Quaoar, Gonggong, Orcus',
    ],
  },
  {
    id: 'code',
    text: 'Name a programming language',
    tiers: [
      'Python, JavaScript|js, Java, C++|cpp|c plus plus',
      'C, C#|c sharp|csharp, HTML, Scratch, Ruby, PHP, Swift, SQL, Lua',
      'TypeScript|ts, Go|golang, Rust, Kotlin, R, Bash|shell, Assembly|asm, Visual Basic|vb|vba, Perl, Dart, MATLAB, CSS',
      'Haskell, Scala, Elixir, Julia, Fortran, COBOL, Lisp, Clojure, Pascal, Objective-C|objective c|objc, Groovy, Erlang, F#|f sharp, Zig, Prolog, OCaml, Delphi, PowerShell, Solidity, BASIC, Logo, ActionScript',
      'Smalltalk, Ada, APL, Forth, Nim, Crystal, Racket, Scheme, Elm, Hack, Chapel, Odin, Gleam, ALGOL, Simula, Raku, Idris, Coq, Agda, Malbolge, Whitespace, LOLCODE, Befunge, Carbon, Mojo, Vala, Haxe, Tcl',
    ],
  },
  {
    id: 'instruments',
    text: 'Name a musical instrument',
    tiers: [
      'Piano, Guitar, Drums|drum, Violin|fiddle',
      'Flute, Trumpet, Saxophone|sax, Cello, Bass|bass guitar, Clarinet, Ukulele, Harp, Keyboard',
      'Trombone, Tuba, Harmonica, Banjo, Xylophone, Viola, Double Bass|upright bass|contrabass, Oboe, French Horn|horn, Accordion, Tambourine, Organ, Recorder, Triangle, Bagpipes|bagpipe, Mandolin, Synthesizer|synth, Cymbal',
      'Bassoon, Piccolo, Harpsichord, Sitar, Marimba, Glockenspiel, Bongos|bongo, Djembe, Lute, Didgeridoo, Steel drum|steel pan, Kazoo, Cowbell, Timpani, Castanets, Euphonium, Ocarina, Theremin, Lyre, Cornet, Maracas, Vibraphone, Dulcimer, Bugle, Kalimba, Washboard',
      'Hurdy-gurdy|hurdy gurdy, Erhu, Shamisen, Koto, Oud, Balalaika, Bouzouki, Celesta, Sackbut, Shakuhachi, Tabla, Gamelan, Handpan|hang drum, Duduk, Nyckelharpa, Cajon, Guzheng, Mbira, Kora, Crumhorn, Ondes Martenot, Pipa, Sarangi, Santoor, Zither, Contrabassoon, Flugelhorn, Sousaphone, Melodica, Glass harmonica',
    ],
  },
  {
    id: 'states',
    text: 'Name a US state',
    tiers: [
      'California, Texas, Florida, New York',
      'Ohio, Washington, Alaska, Hawaii, Arizona, Georgia, Nevada, Colorado, Michigan, Illinois',
      'Oregon, Utah, Pennsylvania, New Jersey, Massachusetts, Virginia, North Carolina, Tennessee, Louisiana, Kentucky, Minnesota, Wisconsin, Indiana, Missouri, Oklahoma, Kansas, Alabama, Maine, Montana, Idaho',
      'Iowa, Nebraska, Arkansas, Mississippi, South Carolina, Maryland, Connecticut, Vermont, New Mexico, Wyoming, New Hampshire, West Virginia, South Dakota, North Dakota',
      'Delaware, Rhode Island',
    ],
  },
  {
    id: 'cars',
    text: 'Name a car brand',
    tiers: [
      'Toyota, Ford, BMW, Tesla',
      'Honda, Mercedes|mercedes benz|mercedes-benz, Chevrolet|chevy, Ferrari, Lamborghini, Audi, Nissan, Porsche, Volkswagen|vw',
      'Hyundai, Kia, Jeep, Dodge, Mazda, Subaru, Lexus, Volvo, Bugatti, McLaren, Bentley, Rolls-Royce|rolls royce, Jaguar, Land Rover|range rover, Cadillac, GMC, Mitsubishi, Fiat, Maserati, Aston Martin, Ram, Buick, Chrysler, Mini',
      'Peugeot, Renault, Citroen, Alfa Romeo, Lotus, Koenigsegg, Pagani, Genesis, Infiniti, Acura, Lincoln, Skoda, Seat, Suzuki, Rivian, Lucid, Polestar, BYD, Opel, Vauxhall, Pontiac, Saturn, Hummer, Dacia, Smart, Isuzu',
      'Lada, Tata, Mahindra, Proton, Holden, Geely, Nio, Saab, Spyker, Rimac, Zenvo, De Tomaso, Lancia, Daewoo, Trabant, Plymouth, Oldsmobile, DeLorean, Studebaker, Morgan, TVR, Noble, Hennessey, SsangYong, Chery, Great Wall, Cupra, Alpine, Abarth, Datsun, Packard, AMC, Scion, Mercury',
    ],
  },
  {
    id: 'veg',
    text: 'Name a vegetable',
    tiers: [
      'Carrot, Broccoli, Potato, Lettuce',
      'Tomato, Cucumber, Onion, Spinach, Corn, Celery, Pepper|bell pepper, Peas|pea, Cabbage, Cauliflower, Green beans|green bean',
      'Zucchini|courgette, Eggplant|aubergine, Asparagus, Kale, Sweet potato, Garlic, Mushroom, Radish, Beet|beetroot, Brussels sprouts|brussel sprouts|brussels sprout, Pumpkin, Squash|butternut squash, Artichoke, Leek, Okra, Turnip, Avocado',
      'Bok choy|pak choi, Arugula|rocket, Parsnip, Rutabaga|swede, Kohlrabi, Fennel, Endive, Radicchio, Watercress, Chard|swiss chard, Collard greens|collards, Shallot, Jicama, Daikon, Edamame, Snow peas, Yam, Cassava|yuca, Taro, Celeriac, Scallion|green onion|spring onion, Jalapeno, Bean sprouts',
      'Salsify, Romanesco, Sunchoke|jerusalem artichoke, Fiddlehead|fiddleheads, Gai lan|chinese broccoli|kai lan, Burdock, Lotus root, Samphire, Cardoon, Mizuna, Tatsoi, Chayote, Bitter melon|karela, Celtuce, Ramps|ramp, Water chestnut, Malanga, Purslane, Sorrel, Nopales|nopal, Kabocha, Hearts of palm, Mustard greens, Broccolini, Dandelion greens',
    ],
  },
  {
    id: 'elements',
    text: 'Name an element on the periodic table',
    tiers: [
      'Oxygen, Hydrogen, Carbon, Gold',
      'Nitrogen, Iron, Helium, Silver, Copper, Sodium, Calcium',
      'Aluminum|aluminium, Neon, Chlorine, Lead, Zinc, Uranium, Potassium, Magnesium, Mercury, Lithium, Sulfur|sulphur, Platinum, Phosphorus, Silicon, Plutonium, Tin, Nickel, Titanium, Fluorine, Iodine',
      'Argon, Krypton, Xenon, Radon, Boron, Beryllium, Cobalt, Chromium, Manganese, Tungsten, Cesium|caesium, Radium, Arsenic, Bromine, Barium, Strontium, Palladium, Selenium, Bismuth, Cadmium, Francium, Polonium, Americium, Einsteinium',
      'Scandium, Vanadium, Gallium, Germanium, Rubidium, Yttrium, Zirconium, Niobium, Molybdenum, Technetium, Ruthenium, Rhodium, Indium, Antimony, Tellurium, Lanthanum, Cerium, Praseodymium, Neodymium, Promethium, Samarium, Europium, Gadolinium, Terbium, Dysprosium, Holmium, Erbium, Thulium, Ytterbium, Lutetium, Hafnium, Tantalum, Rhenium, Osmium, Iridium, Thallium, Astatine, Actinium, Thorium, Protactinium, Neptunium, Curium, Berkelium, Californium, Fermium, Mendelevium, Nobelium, Lawrencium, Rutherfordium, Dubnium, Seaborgium, Bohrium, Hassium, Meitnerium, Darmstadtium, Roentgenium, Copernicium, Nihonium, Flerovium, Moscovium, Livermorium, Tennessine, Oganesson',
    ],
  },
  {
    id: 'sports',
    text: 'Name a sport',
    tiers: [
      'Soccer|football, Basketball, Baseball, Tennis',
      'American football|nfl, Hockey|ice hockey, Volleyball, Golf, Swimming, Boxing, Cricket, Rugby, Badminton',
      'Table tennis|ping pong, Track and field|track|athletics, Wrestling, Gymnastics, Skiing, Snowboarding, Surfing, Skateboarding, Lacrosse, Softball, Bowling, Cycling, Formula 1|f1|racing|motorsport, MMA|ufc|mixed martial arts, Karate, Fencing, Archery, Water polo, Dodgeball, Pickleball, Field hockey, Handball, Figure skating, Rowing',
      'Curling, Polo, Squash, Bobsled|bobsleigh, Luge, Biathlon, Triathlon, Judo, Taekwondo, Kickboxing, Darts, Snooker, Billiards|pool, Horse racing|equestrian, Rock climbing|climbing|bouldering, Ultimate frisbee|ultimate, Disc golf, Netball, Kayaking|canoeing, Sailing, Diving, Weightlifting, Powerlifting, Sumo, Croquet, Australian rules football|aussie rules|afl, Gaelic football, Kabaddi',
      'Sepak takraw, Hurling, Jai alai, Bossaball, Korfball, Underwater hockey, Skeleton, Pesapallo, Buzkashi, Hornussen, Shinty, Bandy, Fistball, Teqball, Chess boxing, Roller derby, Quadball|quidditch, Footvolley, Sambo, Kendo, Pelota, Bocce, Petanque, Floorball, Ski jumping, Orienteering, Modern pentathlon|pentathlon, Racquetball, Cornhole',
    ],
  },
  {
    id: 'capitals',
    text: 'Name a capital city in Europe',
    tiers: [
      'Paris, London, Berlin, Rome',
      'Madrid, Moscow, Amsterdam, Athens, Dublin, Lisbon, Vienna',
      'Brussels, Stockholm, Oslo, Copenhagen, Prague, Warsaw, Budapest, Kyiv|kiev, Helsinki, Edinburgh, Bern, Reykjavik',
      'Bucharest, Belgrade, Sofia, Zagreb, Bratislava, Ljubljana, Vilnius, Riga, Tallinn, Minsk, Luxembourg, Monaco, Valletta, Cardiff, Belfast, Sarajevo, Tirana, Skopje, Podgorica, Chisinau, Vatican City|vatican, Andorra la Vella, Nicosia',
      'San Marino, Vaduz, Pristina, Tbilisi, Yerevan, Baku, Torshavn, Ankara',
    ],
  },
  {
    id: 'birds',
    text: 'Name a bird',
    tiers: [
      'Eagle, Parrot, Pigeon, Owl, Penguin',
      'Robin, Crow, Hawk, Flamingo, Duck, Chicken, Seagull|gull, Hummingbird, Blue jay|jay, Swan, Peacock, Cardinal, Sparrow, Ostrich',
      'Falcon, Vulture, Woodpecker, Toucan, Pelican, Goose, Turkey, Raven, Canary, Dove, Kiwi, Emu, Stork, Heron, Crane, Macaw, Cockatoo, Magpie, Finch, Starling, Albatross, Puffin, Kingfisher, Budgie|budgerigar|parakeet',
      'Osprey, Condor, Kookaburra, Hornbill, Roadrunner, Cassowary, Egret, Ibis, Mockingbird, Nightingale, Oriole, Wren, Swallow, Lark, Quail, Pheasant, Grouse, Loon, Cormorant, Kestrel, Warbler, Sandpiper, Bluebird, Grackle, Chickadee, Blue tit|tit|great tit, Lovebird, Cockatiel, Nightjar, Swift, Booby|blue footed booby, Rhea, Spoonbill|roseate spoonbill',
      'Shoebill, Kakapo, Hoatzin, Quetzal, Lyrebird, Bowerbird, Secretary bird, Frigatebird, Potoo, Tui, Takahe, Kea, Hoopoe, Bee-eater|bee eater, Shrike, Dodo, Moa, Godwit, Plover, Curlew, Bittern, Nuthatch, Treecreeper, Dipper, Avocet, Gannet, Skua, Tern, Petrel, Shearwater, Bunting, Junco, Tanager, Grebe, Coot, Moorhen, Turaco, Sunbird, Barbet, Trogon, Jacana, Oilbird, Ptarmigan, Capercaillie, Lammergeier|bearded vulture',
    ],
  },
  {
    id: 'breakfast',
    text: 'Name a breakfast food',
    tiers: [
      'Pancakes|pancake, Eggs|egg, Cereal, Waffles|waffle, Bacon',
      'Toast, Oatmeal|porridge|oats, French toast, Sausage, Bagel, Yogurt|yoghurt, Muffin, Hash browns|hash brown, Omelette|omelet, Croissant',
      'Scrambled eggs, Granola, Smoothie, Fruit, Avocado toast, Donut|doughnut, Breakfast burrito, Biscuits and gravy, Grits, Crepes|crepe, Eggs Benedict, Cinnamon roll, Pop-Tarts|pop tarts|poptart, English muffin',
      'Shakshuka, Chilaquiles, Huevos rancheros, Congee, Muesli, Kippers, Black pudding, Full English|english breakfast|fry up, Corned beef hash, Quiche, Frittata, Danish|danish pastry, Scone, Breakfast sandwich, Acai bowl, Overnight oats, Dutch baby, Chicken and waffles, Pain au chocolat, Lox|bagel and lox',
      'Natto, Tamagoyaki, Idli, Dosa, Poha, Upma, Menemen, Kaya toast, Ful medames, Pan con tomate, Arepa, Gallo pinto, Bubble and squeak, Haggis, Kedgeree, Johnnycake, Scrapple, Loco moco, Spam musubi, Youtiao, Jianbing, Okayu, Simit, Pastel de nata, Rosti, Khachapuri, Paratha',
    ],
  },
  {
    id: 'fastfood',
    text: 'Name a fast food chain',
    tiers: [
      "McDonald's|mcdonalds|mcd, Burger King, Wendy's, Taco Bell, KFC|kentucky fried chicken",
      "Subway, Chick-fil-A|chick fil a|chickfila, Popeyes, Pizza Hut, Domino's, Five Guys, In-N-Out|in n out|in and out, Chipotle, Starbucks, Dunkin|dunkin donuts",
      "Arby's, Sonic, Jack in the Box, Panda Express, Dairy Queen|dq, Carl's Jr, Hardee's, Whataburger, Shake Shack, Wingstop, Little Caesars, Papa John's, Culver's, Raising Cane's|canes, Del Taco, Jimmy John's, Panera|panera bread, Tim Hortons, Firehouse Subs, Zaxby's, Church's|churchs chicken, White Castle, Long John Silver's",
      "Jersey Mike's, Steak n Shake|steak and shake, Checkers|rally's, Krystal, Bojangles, El Pollo Loco, Qdoba, Moe's|moes southwest grill, Wienerschnitzel, A&W|a and w, Smashburger, Freddy's, Cook Out|cookout, Portillo's, Taco John's, Taco Cabana, Baskin-Robbins, Auntie Anne's, Cinnabon, Nando's, Greggs, Pret|pret a manger, Jollibee, Habit Burger|the habit, Fatburger, Dave's Hot Chicken",
      "Hesburger, Max Burgers, Lotteria, MOS Burger, Quick, Red Rooster, Hungry Jack's, Mary Brown's, Harvey's, Bob's, Chowking, Pollo Campero, Telepizza, Wimpy, Chicken Licken, Steers, Nathan's|nathans famous, Runza, Skyline Chili, Gold Star Chili, Lee's Famous Recipe, Burgerville, Yoshinoya, Sukiya, CoCo Ichibanya, Dick's Drive-In|dicks drive in, Pal's|pals sudden service, Biscuitville",
    ],
  },
  {
    id: 'bones',
    text: 'Name a bone in the human body',
    tiers: [
      'Skull, Femur, Rib|ribs, Spine|backbone',
      'Tibia, Humerus, Pelvis|hip bone, Jaw|jawbone, Clavicle|collarbone, Patella|kneecap, Fibula, Radius, Ulna, Sternum|breastbone',
      'Scapula|shoulder blade, Mandible, Vertebra|vertebrae, Coccyx|tailbone, Cranium, Sacrum, Metacarpals|metacarpal, Metatarsals|metatarsal, Phalanges|phalanx, Carpals|carpal, Tarsals|tarsal, Ilium, Maxilla, Hyoid',
      'Stapes|stirrup, Incus|anvil, Malleus|hammer, Calcaneus|heel bone, Talus, Ischium, Pubis, Occipital, Parietal, Frontal|frontal bone, Temporal, Zygomatic|cheekbone, Sphenoid, Ethmoid, Atlas, Axis, Nasal bone, Scaphoid, Navicular, Cuboid',
      'Lacrimal, Vomer, Palatine, Hamate, Pisiform, Trapezium, Trapezoid, Capitate, Lunate, Triquetrum, Cuneiform|cuneiforms, Sesamoid, Nasal concha|inferior nasal concha',
    ],
  },
  {
    id: 'boardgames',
    text: 'Name a board game',
    tiers: [
      'Monopoly, Chess, Checkers|draughts, Scrabble',
      'Clue|cluedo, Sorry, Candy Land|candyland, The Game of Life|life|game of life, Risk, Connect 4|connect four, Battleship, Trouble, Chutes and Ladders|snakes and ladders, Operation',
      'Catan|settlers of catan, Mouse Trap, Guess Who, Jenga, Pictionary, Trivial Pursuit, Backgammon, Go, Stratego, Ticket to Ride, Mancala, Othello|reversi, Yahtzee, Twister, Hungry Hungry Hippos, Boggle, Apples to Apples, Codenames, Pandemic, Ludo|parcheesi',
      'Carcassonne, Azul, Dominion, Splendor, 7 Wonders|seven wonders, Agricola, Gloomhaven, Wingspan, Scythe, Terraforming Mars, Diplomacy, Axis and Allies, Mastermind, Chinese Checkers, Labyrinth, Dixit, Betrayal at House on the Hill|betrayal, Kingdomino, Patchwork, Blokus, Shogi, Xiangqi|chinese chess, Mahjong, Hive, Root, Cascadia',
      "Twilight Imperium, Brass|brass birmingham, Arkham Horror, Puerto Rico, Power Grid, Le Havre, Through the Ages, Spirit Island, Everdell, Concordia, Tigris and Euphrates, El Grande, Tzolkin, Caylus, Hnefatafl|tafl, Senet, Royal Game of Ur|game of ur, Nine Men's Morris, Pachisi, Crokinole, Onitama, Santorini, Quoridor, Tak, Abalone, Kemet, Mysterium, Lords of Waterdeep, Dune Imperium|dune, Viticulture, Twilight Struggle, Robo Rally",
    ],
  },
  {
    id: 'constellations',
    text: 'Name a constellation',
    tiers: [
      'Orion, Big Dipper|ursa major, Little Dipper|ursa minor',
      'Cassiopeia, Leo, Scorpius|scorpio, Gemini, Taurus, Aries, Cancer, Virgo, Libra, Sagittarius, Capricornus|capricorn, Aquarius, Pisces',
      'Draco, Pegasus, Andromeda, Cygnus, Lyra, Perseus, Hercules, Southern Cross|crux, Canis Major, Aquila, Cepheus, Ophiuchus',
      'Centaurus, Bootes, Auriga, Canis Minor, Corona Borealis, Hydra, Lepus, Cetus, Eridanus, Monoceros, Delphinus, Sagitta, Vulpecula, Lupus, Phoenix, Carina, Vela, Puppis, Corvus, Crater, Columba, Ara, Triangulum',
      'Camelopardalis, Lynx, Leo Minor, Canes Venatici, Coma Berenices, Serpens, Scutum, Equuleus, Lacerta, Pyxis, Antlia, Sextans, Fornax, Sculptor, Caelum, Horologium, Reticulum, Dorado, Pictor, Volans, Chamaeleon, Musca, Circinus, Norma, Telescopium, Indus, Grus, Tucana, Hydrus, Mensa, Octans, Pavo, Apus, Microscopium, Piscis Austrinus, Corona Australis, Triangulum Australe',
    ],
  },
  {
    id: 'colors',
    text: 'Name a color',
    tiers: [
      'Red, Blue, Green, Yellow, Purple',
      'Orange, Pink, Black, White, Brown, Gray|grey',
      'Teal, Turquoise, Magenta, Cyan, Maroon, Navy|navy blue, Violet, Indigo, Lavender, Gold, Silver, Beige, Lime, Crimson, Tan, Coral, Burgundy, Mint, Olive, Peach',
      'Aquamarine, Chartreuse, Fuchsia, Vermilion, Cerulean, Periwinkle, Mauve, Taupe, Ochre, Sienna, Scarlet, Amber, Ivory, Khaki, Lilac, Salmon, Plum, Mustard, Charcoal, Emerald, Sapphire, Ruby, Cobalt, Rust, Cream, Sky blue, Hot pink, Sea green, Royal blue, Off white',
      "Puce, Gamboge, Celadon, Viridian, Cinnabar, Smaragdine, Wenge, Falu red, Coquelicot, Glaucous, Heliotrope, Amaranth, Sarcoline, Xanadu, Zaffre, Eburnean, Feldgrau, Bistre, Carmine, Cerise, Ultramarine, Gainsboro, Razzmatazz, Persimmon, Liseran, Mikado, Isabelline, Fulvous, Caput mortuum, Payne's grey, Prussian blue, Alabaster, Thistle, Wisteria, Celeste, Sinopia, Vantablack, Mountbatten pink, International Klein Blue|klein blue",
    ],
  },
  {
    id: 'dinosaurs',
    text: 'Name a dinosaur',
    tiers: [
      'Tyrannosaurus rex|t rex|trex|tyrannosaurus, Velociraptor|raptor, Triceratops, Stegosaurus',
      'Brachiosaurus, Pterodactyl|pteranodon, Spinosaurus, Diplodocus, Brontosaurus, Ankylosaurus',
      'Allosaurus, Parasaurolophus, Iguanodon, Pachycephalosaurus, Dilophosaurus, Apatosaurus, Carnotaurus, Giganotosaurus, Mosasaurus, Gallimimus, Archaeopteryx, Compsognathus, Plesiosaurus, Utahraptor',
      'Baryonyx, Deinonychus, Argentinosaurus, Therizinosaurus, Oviraptor, Microraptor, Protoceratops, Styracosaurus, Edmontosaurus, Corythosaurus, Maiasaura, Megalosaurus, Ceratosaurus, Suchomimus, Troodon, Albertosaurus, Dreadnoughtus, Kentrosaurus, Quetzalcoatlus, Dimetrodon, Pachyrhinosaurus, Carcharodontosaurus, Psittacosaurus',
      'Nigersaurus, Amargasaurus, Mamenchisaurus, Irritator, Masiakasaurus, Mononykus, Yutyrannus, Sinosauropteryx, Borealopelta, Deinocheirus, Zuul, Halszkaraptor, Shuvuuia, Gastonia, Minmi, Leaellynasaura, Concavenator, Majungasaurus, Rugops, Saltasaurus, Patagotitan, Lambeosaurus, Nodosaurus, Einiosaurus, Kosmoceratops, Tsintaosaurus, Heterodontosaurus, Coelophysis, Herrerasaurus, Eoraptor, Plateosaurus, Scelidosaurus, Euoplocephalus, Sauroposeidon, Supersaurus, Stygimoloch, Dracorex',
    ],
  },
  {
    id: 'cheese',
    text: 'Name a cheese',
    tiers: [
      'Cheddar, Mozzarella, Swiss, Parmesan|parmigiano|parmigiano reggiano',
      'American, Brie, Gouda, Feta, Provolone, Pepper Jack|pepperjack, Colby|colby jack, Monterey Jack, Cream cheese, Blue cheese|blue',
      'Camembert, Ricotta, Goat cheese|chevre, Gruyere, Havarti, Muenster|munster, Cottage cheese, Mascarpone, Halloumi, Gorgonzola, Roquefort, Stilton, Manchego, Emmental|emmentaler, Edam, Burrata, Pecorino|pecorino romano, Asiago, String cheese, Velveeta',
      'Paneer, Queso fresco, Cotija, Oaxaca, Raclette, Fontina, Taleggio, Comte, Jarlsberg, Wensleydale, Red Leicester, Limburger, Brunost|gjetost, Boursin, Reblochon, Port Salut, Grana Padano, Leerdammer, Bocconcini, Stracciatella, Labneh, Quark, Mimolette, Double Gloucester, Lancashire, Queso blanco',
      "Casu marzu, Epoisses, Vacherin|vacherin mont d'or, Morbier, Tomme, Beaufort, Abondance, Caciocavallo, Scamorza, Provola, Bleu d'Auvergne, Cabrales, Idiazabal, Mahon, Tetilla, Kashkaval, Sulguni, Cheshire, Caerphilly, Stinking Bishop, Shropshire Blue, Cornish Yarg|yarg, Tete de Moine, Appenzeller, Sbrinz, Gamonedo, Pule, Humboldt Fog, Chihuahua, Cantal, Saint-Nectaire|saint nectaire, Ossau-Iraty|ossau iraty, Valencay, Crottin, Pont-l'Eveque|pont l eveque, Livarot, Langres, Maroilles",
    ],
  },
  {
    id: 'moons',
    text: 'Name a moon in our solar system',
    tiers: [
      'The Moon|moon|luna',
      'Titan, Europa, Io, Ganymede',
      'Callisto, Phobos, Deimos, Enceladus, Triton, Charon',
      'Mimas, Titania, Oberon, Miranda, Iapetus, Rhea, Dione, Tethys, Hyperion, Ariel, Umbriel, Nereid, Proteus',
      "Amalthea, Himalia, Thebe, Metis, Adrastea, Pan, Atlas, Prometheus, Pandora, Epimetheus, Janus, Phoebe, Puck, Cordelia, Ophelia, Bianca, Cressida, Desdemona, Juliet, Portia, Rosalind, Belinda, Caliban, Sycorax, Naiad, Thalassa, Despina, Galatea, Larissa, Halimede, Nix, Hydra, Kerberos, Styx, Dysnomia, Hi'iaka|hiiaka, Namaka, Weywot, Vanth, Leda, Elara, Carme, Pasiphae, Sinope, Ananke, Lysithea",
    ],
  },
  {
    id: 'pasta',
    text: 'Name a pasta shape',
    tiers: [
      'Spaghetti, Penne, Macaroni|mac, Lasagna|lasagne',
      'Fettuccine|fettuccini, Ravioli, Linguine, Rigatoni, Fusilli|rotini, Farfalle|bow tie|bowtie, Tortellini',
      'Shells|conchiglie|pasta shells, Angel hair|capellini, Orzo, Ziti, Gnocchi, Cannelloni, Manicotti, Rotelle|wagon wheels, Elbow|elbow macaroni, Pappardelle, Tagliatelle, Vermicelli, Ditalini, Bucatini',
      'Orecchiette, Cavatappi, Gemelli, Campanelle, Radiatori, Paccheri, Casarecce, Strozzapreti, Tortelloni, Agnolotti, Cavatelli, Mafalda|mafaldine, Fregola, Stelline, Acini di pepe, Anelli, Lumache, Conchiglioni, Ditali, Perciatelli',
      'Trofie, Busiate, Malloreddus, Corzetti, Pici, Strangozzi, Lorighittas, Su filindeu, Garganelli, Cappelletti, Fiori, Gigli, Torchio, Mezzelune, Culurgiones, Scialatielli, Tajarin, Bigoli, Reginette, Spaccatelle, Testaroli, Fileja, Calamarata',
    ],
  },
  // ...plus the larger bank in prompts-more.js
  ...require('./prompts-more').MORE,
  // ...and the newest batch (space, games, food, places) in prompts-extra.js
  ...require('./prompts-extra').EXTRA,
  // Sports pack, Music pack and general batch 4
  ...require('./prompts-sports').SPORTS,
  ...require('./prompts-music').MUSIC,
  ...require('./prompts-world').WORLD,
];

// each prompt's single Supernova answer (see supernova.js); a prompt can also set `supernova: '...'` itself
const { SUPERNOVA } = require('./supernova');
for (const p of PROMPTS) if (!p.supernova && SUPERNOVA[p.id]) p.supernova = SUPERNOVA[p.id];

// the big extra answer lists (game/answers/*.js), merged in as Moonshot and Deep Space cuts
require('./answers-more').addAnswers(PROMPTS);

module.exports = { PROMPTS };
