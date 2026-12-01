import type { ClimateKind } from "./climate.js";
import { currency } from "./currencies.js";
import type { Picture } from "./photos.js";

export type RegionId =
  | "africa"
  | "asia"
  | "caribbean"
  | "europe"
  | "middle-east"
  | "north-america"
  | "oceania"
  | "south-america";

export interface Region {
  readonly id: RegionId;
  readonly name: string;
}

export const regions: readonly Region[] = [
  { id: "africa", name: "Africa" },
  { id: "asia", name: "Asia" },
  { id: "caribbean", name: "Caribbean" },
  { id: "europe", name: "Europe" },
  { id: "middle-east", name: "Middle East" },
  { id: "north-america", name: "North America" },
  { id: "oceania", name: "Oceania" },
  { id: "south-america", name: "South America" },
];

export interface Destination {
  readonly id: string;
  readonly name: string;
  readonly country: string;
  readonly region: RegionId;
  readonly picture: Picture;
  /** More photos for the Photos section, after the main picture. */
  readonly gallery: readonly Picture[];
  readonly climate: ClimateKind;
  readonly currency: string;
  readonly language: string;
  readonly tagline: string;
  readonly overview: string;
  readonly history: string;
  readonly gettingAround: string;
  readonly bestTime: string;
  /** Position used by the stylized map, 0–1 across and down. */
  readonly seed: number;
}

type Entry = Omit<Destination, "seed" | "gallery"> & { gallery?: readonly Picture[] };

const entries: readonly Entry[] = [
  {
    id: "lisbon",
    name: "Lisbon",
    country: "Portugal",
    region: "europe",
    picture: { key: "lisbon", focus: "50% 60%" },
    climate: "mediterranean",
    currency: "EUR",
    language: "Portuguese",
    tagline: "Seven hills, one river and a tram for every one of them",
    overview:
      "Lisbon climbs from the wide Tagus estuary in terraces of pastel houses, tiled façades and lookout terraces. Spend mornings in the lanes of Alfama, afternoons in the riverside galleries of Belém and evenings over grilled sardines while a guitar plays somewhere down the street.",
    history:
      "Traders from across the Mediterranean sheltered in this harbor for three thousand years before it became the capital of a seafaring kingdom. After the great earthquake of 1755, the lower town was rebuilt on a tidy grid that still frames the Baixa today.",
    gettingAround:
      "Trams and funiculars take care of the steep streets, and the metro links the center with the airport in about twenty minutes. Ferries cross the river every few minutes, and a rechargeable card covers all of them.",
    bestTime: "April to June and September to October",
  },
  {
    id: "copenhagen",
    name: "Copenhagen",
    country: "Denmark",
    region: "europe",
    picture: { key: "copenhagen", focus: "50% 55%" },
    climate: "nordic",
    currency: "DKK",
    language: "Danish",
    tagline: "Canals, cycle lanes and long summer evenings",
    overview:
      "Copenhagen is a city built for wandering by bicycle. Painted harbor houses line the old canal, new architecture rises over former docks, and the swimming baths in the inner harbor fill up on every warm afternoon.",
    history:
      "A fishing village grew into a fortified trading town under a twelfth-century bishop, and later into the royal capital of a northern kingdom. Fires in the eighteenth century reshaped the center, which is why so much of the old town dates from the same period.",
    gettingAround:
      "Rent a bicycle and follow the dedicated lanes, or use the driverless metro, which runs around the clock. Harbor buses double as inexpensive sightseeing boats.",
    bestTime: "May to September",
  },
  {
    id: "madeira",
    name: "Madeira",
    country: "Portugal",
    region: "europe",
    picture: { key: "madeira", focus: "40% 50%" },
    climate: "atlantic",
    currency: "EUR",
    language: "Portuguese",
    tagline: "A garden island at the edge of the Atlantic",
    overview:
      "Volcanic cliffs drop straight into deep blue water around Madeira, and levada channels carry water along the mountainsides on paths you can walk for days. The capital mixes botanical gardens, fish markets and sunny terraces with views out to sea.",
    history:
      "Sailors claimed the uninhabited island in the fifteenth century and planted sugar cane, then vines. Its fortified wine became famous on long voyages, and the trade shaped the island's grand estates.",
    gettingAround:
      "Rent a car for the mountain roads or join a guided walk along the levadas. Buses connect the main towns, and a cable car climbs from the waterfront to the hills above the capital.",
    bestTime: "All year; April to October for hiking",
  },
  {
    id: "dolomites",
    name: "Dolomites",
    country: "Italy",
    region: "europe",
    picture: { key: "seceda", focus: "50% 50%" },
    climate: "alpine",
    currency: "EUR",
    language: "Italian, German and Ladin",
    tagline: "Jagged ridges above green high pastures",
    overview:
      "Pale limestone peaks rise like a frozen wave above meadows dotted with wooden huts. In summer, lifts carry hikers to ridge trails with sweeping views; in winter, the same valleys link hundreds of kilometers of ski runs.",
    history:
      "Three language communities share these valleys, and each village keeps its own festivals and recipes. The front line of a twentieth-century war ran across the peaks, and its tunnels are now open as outdoor museums.",
    gettingAround:
      "Regional buses connect the valleys in summer, and a mobility card covers lifts and buses. A car gives the most freedom, but the mountain passes are busy at midday.",
    bestTime: "June to September and December to March",
  },
  {
    id: "prague",
    name: "Prague",
    country: "Czech Republic",
    region: "europe",
    picture: { key: "architecture", focus: "50% 40%" },
    climate: "continental",
    currency: "CZK",
    language: "Czech",
    tagline: "A skyline of spires above a winding river",
    overview:
      "Prague's old town is a maze of courtyards, passages and cellar taverns, crowned by a castle district on the hill across the river. Concert halls, puppet theatres and riverside beer gardens keep the evenings busy.",
    history:
      "Merchants settled at a ford on the Vltava more than a thousand years ago. The city became a seat of emperors in the fourteenth century, when its stone bridge and university were founded.",
    gettingAround:
      "The compact center is best on foot. Trams cover the rest of the city, and one ticket works on trams, buses, the metro and the funicular.",
    bestTime: "April to June and September",
  },
  {
    id: "reykjavik",
    name: "Reykjavík",
    country: "Iceland",
    region: "europe",
    picture: { key: "storm", focus: "50% 40%" },
    climate: "subantarctic",
    currency: "ISK",
    language: "Icelandic",
    tagline: "Northern lights, hot springs and endless summer days",
    overview:
      "The world's northernmost capital is small, colorful and close to wild country. Geothermal pools sit in every neighborhood, and day trips reach waterfalls, glaciers and black sand beaches.",
    history:
      "Settlers arrived from Scandinavia in the ninth century, and one of the oldest parliaments in the world met in a rift valley nearby. The town stayed small until a fishing boom in the twentieth century.",
    gettingAround:
      "Walk the center, use city buses for the suburbs, and rent a car or join a tour for the countryside. Winter roads can close at short notice, so check conditions every morning.",
    bestTime: "June to August, or October to March for the aurora",
  },
  {
    id: "kyoto",
    name: "Kyoto",
    country: "Japan",
    region: "asia",
    picture: { key: "kyoto", focus: "50% 50%" },
    climate: "subtropical",
    currency: "JPY",
    language: "Japanese",
    tagline: "Temple gardens, wooden townhouses and bamboo groves",
    overview:
      "Kyoto keeps more than a thousand temples, shrines and gardens within reach of its subway lines. Walk through bamboo groves at dawn, sit by a moss garden at noon and finish in a lantern-lit lane of wooden teahouses.",
    history:
      "Laid out in the eighth century on a grid inspired by older capitals on the mainland, Kyoto was the imperial seat for more than a thousand years. Its crafts, from textiles to lacquer, still thrive in family workshops.",
    gettingAround:
      "Buses reach most sights, and two subway lines cross the city. Rent a bicycle for flat neighborhoods, and buy a rechargeable card that also works on trains.",
    bestTime: "March to May and October to November",
  },
  {
    id: "hong-kong",
    name: "Hong Kong",
    country: "China",
    region: "asia",
    picture: { key: "night", focus: "50% 50%" },
    climate: "subtropical",
    currency: "HKD",
    language: "Cantonese and English",
    tagline: "Harbor lights, night markets and mountain trails",
    overview:
      "Skyscrapers crowd the waterfront while hiking trails climb green hills only minutes away. Ride the old ferry across the harbor, eat your way through a night market and watch the city light up from the peak.",
    history:
      "A cluster of fishing villages grew into one of the world's great trading ports in the nineteenth century. Its mix of cultures shows in its food, its festivals and its signs.",
    gettingAround:
      "The rail network is fast and clean, and a stored-value card works on trains, ferries, buses and even in shops. Double-decker trams rattle along the north shore of the island.",
    bestTime: "October to December",
  },
  {
    id: "singapore",
    name: "Singapore",
    country: "Singapore",
    region: "asia",
    picture: { key: "city", focus: "50% 50%" },
    climate: "tropical",
    currency: "SGD",
    language: "English, Malay, Mandarin and Tamil",
    tagline: "A garden city with a food court on every corner",
    overview:
      "Singapore packs gleaming towers, heritage shophouses and tropical gardens into one compact island. Hawker centers serve some of the best inexpensive food anywhere, and the nature reserves are a short train ride from downtown.",
    history:
      "A trading post founded in the early nineteenth century became a busy free port linking two oceans. Each wave of settlers brought its own neighborhood, temples and cooking.",
    gettingAround:
      "The rapid transit system reaches nearly everywhere, with air-conditioned stations and contactless fares. Taxis are reasonably priced and easy to find.",
    bestTime: "February to April",
  },
  {
    id: "bali",
    name: "Bali",
    country: "Indonesia",
    region: "asia",
    picture: { key: "forest", focus: "50% 50%" },
    climate: "tropical",
    currency: "IDR",
    language: "Indonesian and Balinese",
    tagline: "Rice terraces, temples and surf beaches",
    overview:
      "Bali's green interior is a patchwork of rice terraces, volcanoes and village temples, while its coast offers surf breaks, quiet coves and sunset bars. Daily offerings of flowers line every doorstep.",
    history:
      "The island kept a distinct Hindu culture as neighboring islands changed, and its dance, music and carving traditions are still part of everyday life.",
    gettingAround:
      "Hire a driver for day trips, as public transport is limited. Scooters are common but traffic is heavy around the southern resorts.",
    bestTime: "April to October",
  },
  {
    id: "hanoi",
    name: "Hanoi",
    country: "Vietnam",
    region: "asia",
    picture: { key: "rain", focus: "50% 50%" },
    climate: "monsoon",
    currency: "VND",
    language: "Vietnamese",
    tagline: "Lakes, lanes and street food by the bowlful",
    overview:
      "Hanoi's old quarter is a tangle of streets once named for the goods sold on them, from silk to silver. Mornings start by the lake with tai chi and strong coffee, and evenings end on tiny plastic stools over noodle soup.",
    history:
      "The city has been a capital, on and off, for a thousand years. Pagodas, colonial avenues and modern towers sit side by side.",
    gettingAround:
      "Walk the old quarter, and use ride apps or taxis for longer trips. Crossing the street takes a steady pace; the scooters will flow around you.",
    bestTime: "October to April",
  },
  {
    id: "marrakech",
    name: "Marrakech",
    country: "Morocco",
    region: "africa",
    picture: { key: "desert", focus: "30% 50%" },
    climate: "desert",
    currency: "MAD",
    language: "Arabic, Berber and French",
    tagline: "Souks, riads and the desert at the city gates",
    overview:
      "Behind the red walls of the medina, alleys open onto spice stalls, tile workshops and quiet courtyard houses with orange trees. The great square fills with storytellers and food stalls at dusk, and the desert and mountains are a day trip away.",
    history:
      "Founded in the eleventh century as a capital of a powerful dynasty, the city gave its name to the whole country for centuries.",
    gettingAround:
      "The medina is walkable but confusing, so a local guide helps on the first day. Petit taxis serve the new town; agree on the fare first.",
    bestTime: "March to May and October to November",
  },
  {
    id: "cape-town",
    name: "Cape Town",
    country: "South Africa",
    region: "africa",
    picture: { key: "mountain", focus: "60% 50%" },
    climate: "mediterranean",
    currency: "ZAR",
    language: "English, Afrikaans and Xhosa",
    tagline: "A flat-topped mountain between two oceans",
    overview:
      "Cape Town wraps around a mountain that you can hike or ride up for wide views of the bay. Wine valleys, penguin beaches and the dramatic cape road are all within a short drive.",
    history:
      "A supply station for passing ships became the oldest city in the country, with a long and complex history that its museums tell with care.",
    gettingAround:
      "Ride apps are the easiest way to get around. The hop-on buses cover the main sights, and a car is best for the winelands.",
    bestTime: "November to March",
  },
  {
    id: "zanzibar",
    name: "Zanzibar",
    country: "Tanzania",
    region: "africa",
    picture: { key: "coast", focus: "50% 50%" },
    climate: "tropical",
    currency: "TZS",
    language: "Swahili and English",
    tagline: "Spice gardens, carved doors and turquoise lagoons",
    overview:
      "Zanzibar's old stone town is a warren of carved wooden doors, rooftop cafés and busy markets. Around the island, white sand beaches lead to reefs and lagoons perfect for snorkeling.",
    history:
      "For centuries the island was a hub of the Indian Ocean trade in cloves, cinnamon and ivory, and its architecture blends African, Arab, Indian and European influences.",
    gettingAround:
      "Shared minibuses run between towns, and taxis are easy to book through hotels. Boats take visitors to sandbanks and small islands offshore.",
    bestTime: "June to October and December to February",
  },
  {
    id: "serengeti",
    name: "Serengeti",
    country: "Tanzania",
    region: "africa",
    picture: { key: "sunrise", focus: "50% 60%" },
    climate: "savanna",
    currency: "TZS",
    language: "Swahili and English",
    tagline: "Endless plains and the great migration",
    overview:
      "The plains stretch to the horizon, crossed each year by enormous herds following the rains. Game drives at dawn and dusk bring the best sightings, and nights in a tented camp are full of the sounds of the bush.",
    history:
      "Herders have grazed cattle on these grasslands for centuries. The park was set aside in the twentieth century to protect the migration routes.",
    gettingAround:
      "Most visitors fly into a gateway town and join a guided safari in an open vehicle. Light aircraft link the camps.",
    bestTime: "June to October",
  },
  {
    id: "petra",
    name: "Petra",
    country: "Jordan",
    region: "middle-east",
    picture: { key: "desert", focus: "70% 50%" },
    climate: "desert",
    currency: "JOD",
    language: "Arabic",
    tagline: "A city carved into rose-colored cliffs",
    overview:
      "A narrow canyon opens onto temples and tombs carved straight into the sandstone. Trails climb to high places with views over the valley, and the nearby desert offers camel treks and nights under the stars.",
    history:
      "Desert traders carved their capital here more than two thousand years ago and controlled the caravan routes for incense and spices.",
    gettingAround:
      "Inside the site everything is on foot; the main trail is several kilometers long. Bring water and start early to beat the heat.",
    bestTime: "March to May and September to November",
  },
  {
    id: "dubai",
    name: "Dubai",
    country: "United Arab Emirates",
    region: "middle-east",
    picture: { key: "city", focus: "20% 50%" },
    climate: "desert",
    currency: "AED",
    language: "Arabic and English",
    tagline: "Record-breaking towers and old trading creeks",
    overview:
      "Futuristic towers and vast malls sit alongside the old creek, where wooden boats still carry cargo across the water. Spend a morning in the spice souk and an evening in the dunes.",
    history:
      "A pearling and fishing village became a regional trading hub in the twentieth century and has grown at astonishing speed since.",
    gettingAround:
      "The metro runs along the main road, and water taxis cross the creek. Taxis are plentiful and air-conditioned.",
    bestTime: "November to March",
  },
  {
    id: "istanbul",
    name: "Istanbul",
    country: "Turkey",
    region: "middle-east",
    picture: { key: "architecture", focus: "20% 60%" },
    climate: "mediterranean",
    currency: "TRY",
    language: "Turkish",
    tagline: "Where two continents meet across the water",
    overview:
      "Domes and minarets crown the old peninsula, while ferries zigzag between Europe and Asia across the strait. Covered bazaars, tea gardens and rooftop restaurants make every neighborhood worth a detour.",
    history:
      "Capital of two great empires over sixteen centuries, the city has layers of history visible in its walls, churches, mosques and palaces.",
    gettingAround: "Trams, ferries and the metro share one card. Ferries are the most scenic way to cross the strait.",
    bestTime: "April to May and September to November",
  },
  {
    id: "vancouver",
    name: "Vancouver",
    country: "Canada",
    region: "north-america",
    picture: { key: "forest", focus: "20% 50%" },
    climate: "pacific",
    currency: "CAD",
    language: "English",
    tagline: "Mountains and ocean at the end of every street",
    overview:
      "Vancouver sits between snow-capped peaks and the Pacific, with a huge forested park at the tip of downtown. Cycle the seawall, ski in the morning and eat fresh seafood by evening.",
    history:
      "Coast peoples have lived here for thousands of years. A sawmill town became a port city when the railway reached the coast.",
    gettingAround:
      "Rapid transit links the airport, downtown and suburbs, and small ferries cross the inlet. Cycling paths are excellent.",
    bestTime: "June to September",
  },
  {
    id: "new-york",
    name: "New York",
    country: "United States",
    region: "north-america",
    picture: { key: "night", focus: "20% 40%" },
    climate: "continental",
    currency: "USD",
    language: "English",
    tagline: "Five boroughs and a thousand neighborhoods",
    overview:
      "New York rewards anyone who walks: every few blocks brings a new neighborhood, cuisine or skyline view. Museums, theatres, parks and food halls could fill a month.",
    history:
      "A trading post at the mouth of a great river grew into the largest city in the country, shaped by generations of arrivals from around the world.",
    gettingAround:
      "The subway runs day and night. Tap a card or phone to ride, and use ferries for views of the harbor.",
    bestTime: "April to June and September to November",
  },
  {
    id: "banff",
    name: "Banff",
    country: "Canada",
    region: "north-america",
    picture: { key: "mountain", focus: "30% 40%" },
    climate: "alpine",
    currency: "CAD",
    language: "English",
    tagline: "Glacier lakes in the heart of the Rockies",
    overview:
      "Turquoise lakes, hot springs and high mountain passes surround this small park town. Hike, paddle or drive the parkway lined with glaciers and waterfalls.",
    history:
      "Hot springs found by railway workers led to the creation of the country's first national park in the nineteenth century.",
    gettingAround:
      "A car is useful, but park buses link the town with the busiest lakes in summer and help with parking limits.",
    bestTime: "June to September and December to March",
  },
  {
    id: "oaxaca",
    name: "Oaxaca",
    country: "Mexico",
    region: "north-america",
    picture: { key: "flowers", focus: "50% 50%" },
    climate: "highland",
    currency: "MXN",
    language: "Spanish",
    tagline: "Markets, mole and colonial courtyards",
    overview:
      "Oaxaca is a city of bright façades, busy markets and some of the country's most celebrated cooking. Craft villages, ancient hilltop ruins and mezcal distilleries are all within a day trip.",
    history:
      "Indigenous cities flourished in this valley for centuries before a colonial town was built on the grid that still defines the center.",
    gettingAround: "The center is walkable, and shared taxis and tours reach the surrounding villages.",
    bestTime: "October to April",
  },
  {
    id: "big-sur",
    name: "Big Sur",
    country: "United States",
    region: "north-america",
    picture: { key: "coast", focus: "20% 40%" },
    climate: "pacific",
    currency: "USD",
    language: "English",
    tagline: "Cliffs, redwoods and the open Pacific",
    overview:
      "A winding coast road clings to cliffs above the ocean, with redwood canyons, waterfalls and hidden beaches along the way. Stay in a cabin and listen to the surf.",
    history:
      "This rugged coast stayed remote until the highway opened in the twentieth century, and it remains lightly populated today.",
    gettingAround: "A car is essential. Fill the tank before you set out, as fuel stops are few and far between.",
    bestTime: "April to October",
  },
  {
    id: "sydney",
    name: "Sydney",
    country: "Australia",
    region: "oceania",
    picture: { key: "city", focus: "80% 50%" },
    climate: "southern",
    currency: "AUD",
    language: "English",
    tagline: "Harbor ferries and golden surf beaches",
    overview:
      "Sydney spreads around one of the world's great natural harbors. Ferries link quays, coves and beach suburbs, and coastal walks lead from one surf beach to the next.",
    history:
      "Aboriginal peoples have cared for this land for tens of thousands of years. A colonial settlement grew into the country's largest city.",
    gettingAround:
      "Trains, ferries, light rail and buses share contactless fares, with daily caps that keep costs down.",
    bestTime: "September to November and March to May",
  },
  {
    id: "queenstown",
    name: "Queenstown",
    country: "New Zealand",
    region: "oceania",
    picture: { key: "mountain", focus: "80% 50%" },
    climate: "alpine",
    currency: "NZD",
    language: "English and Māori",
    tagline: "Lakes, peaks and adventure all year",
    overview:
      "Set on a long glacial lake below serrated peaks, Queenstown is a base for skiing, hiking, river rafting and wine tasting. Fiords and lakeside trails are a scenic drive away.",
    history:
      "A gold rush brought prospectors to the river valleys in the nineteenth century, and their stone cottages still stand in nearby towns.",
    gettingAround: "Local buses run around the lake, and a rental car opens up the surrounding valleys and fiords.",
    bestTime: "December to March and June to September",
  },
  {
    id: "great-barrier-reef",
    name: "Great Barrier Reef",
    country: "Australia",
    region: "oceania",
    picture: { key: "ocean", focus: "50% 50%" },
    climate: "tropical",
    currency: "AUD",
    language: "English",
    tagline: "The largest coral reef system on Earth",
    overview:
      "Thousands of reefs and islands stretch along the coast. Snorkel among coral gardens, sail to sand cays and walk through the rainforest that runs down to the sea.",
    history:
      "Traditional owners have fished and navigated these waters for millennia. The reef is now protected as a marine park.",
    gettingAround: "Day boats leave from coastal towns; seaplanes and helicopters offer views over the reefs.",
    bestTime: "June to October",
  },
  {
    id: "fiji",
    name: "Fiji",
    country: "Fiji",
    region: "oceania",
    picture: { key: "sunrise", focus: "30% 50%" },
    climate: "tropical",
    currency: "FJD",
    language: "English, Fijian and Hindi",
    tagline: "Island hopping in warm turquoise water",
    overview:
      "More than three hundred islands offer quiet beaches, reef diving and warm village welcomes. Catamarans connect the island chains, each with its own character.",
    history:
      "Seafarers settled these islands thousands of years ago, and village traditions remain strong across the archipelago.",
    gettingAround: "Ferries and small planes hop between islands. On the main island, buses and taxis link the towns.",
    bestTime: "May to October",
  },
  {
    id: "patagonia",
    name: "Patagonia",
    country: "Chile",
    region: "south-america",
    picture: { key: "mountain", focus: "50% 50%" },
    climate: "subantarctic",
    currency: "CLP",
    language: "Spanish",
    tagline: "Granite towers, glaciers and wild wind",
    overview:
      "Granite spires rise above glacier lakes and windswept grasslands. Multi-day treks link refuges in the national park, and boats sail close to calving glaciers.",
    history:
      "Ranchers and explorers came to this remote region in the nineteenth century; before them, nomadic peoples crossed the steppe and channels.",
    gettingAround:
      "Fly to a gateway town and take buses or tours to the park. Book refuges well ahead in the summer season.",
    bestTime: "November to March",
  },
  {
    id: "rio",
    name: "Rio de Janeiro",
    country: "Brazil",
    region: "south-america",
    picture: { key: "coast", focus: "80% 50%" },
    climate: "tropical",
    currency: "BRL",
    language: "Portuguese",
    tagline: "Beaches, samba and granite peaks",
    overview:
      "Rio's beaches curve between forested granite mountains. Ride a cable car to a summit, join a samba school rehearsal and watch the sunset from the rocks at the end of the beach.",
    history:
      "Founded in the sixteenth century on a great bay, the city was once a royal capital and still has grand avenues and palaces.",
    gettingAround:
      "The metro links the beaches with downtown, and ride apps are inexpensive. Avoid walking alone late at night.",
    bestTime: "December to March",
  },
  {
    id: "valparaiso",
    name: "Valparaíso",
    country: "Chile",
    region: "south-america",
    picture: { key: "architecture", focus: "80% 50%" },
    climate: "mediterranean",
    currency: "CLP",
    language: "Spanish",
    tagline: "Painted hills above a busy port",
    overview:
      "Colorful houses tumble down steep hills toward the harbor, linked by stairways and old funiculars. Street art covers nearly every wall.",
    history:
      "The port boomed in the nineteenth century as ships rounded the southern tip of the continent, and immigrants built the hillside neighborhoods.",
    gettingAround: "Walk the hills and ride the historic funiculars. Buses connect to the beach towns along the coast.",
    bestTime: "October to April",
  },
  {
    id: "cusco",
    name: "Cusco",
    country: "Peru",
    region: "south-america",
    picture: { key: "seceda", focus: "20% 50%" },
    climate: "highland",
    currency: "PEN",
    language: "Spanish and Quechua",
    tagline: "Stone walls and the gateway to the Sacred Valley",
    overview:
      "Cusco's colonial churches stand on precisely fitted stone foundations. Explore markets and plazas, then head into the Sacred Valley for terraces, ruins and mountain trains.",
    history: "The city was the capital of a great Andean empire. Its stonework survived centuries of earthquakes.",
    gettingAround:
      "Walk the center slowly while you adjust to the altitude. Trains and buses run to the valley and the ruins.",
    bestTime: "May to September",
  },
  {
    id: "nassau",
    name: "Nassau",
    country: "Bahamas",
    region: "caribbean",
    picture: { key: "ocean", focus: "20% 50%" },
    climate: "tropical",
    currency: "BSD",
    language: "English",
    tagline: "Pastel streets and clear shallow water",
    overview:
      "Pastel colonial buildings, a lively harbor and nearby out-islands with some of the clearest water anywhere. Sail to sandbanks and swim with gentle marine life.",
    history: "The town grew around a natural harbor and was a haven for privateers before becoming a colonial capital.",
    gettingAround:
      "Jitney buses run along the coast, and water taxis cross to the nearby island. Small planes reach the out-islands.",
    bestTime: "December to April",
  },
  {
    id: "st-lucia",
    name: "St. Lucia",
    country: "St. Lucia",
    region: "caribbean",
    picture: { key: "forest", focus: "80% 50%" },
    climate: "tropical",
    currency: "XCD",
    language: "English and Kwéyòl",
    tagline: "Twin peaks rising from the sea",
    overview:
      "Volcanic peaks, rainforest trails and quiet bays make this one of the most dramatic islands in the region. Soak in mineral springs and dive the reefs below the cliffs.",
    history:
      "The island changed hands between colonial powers many times, leaving a mix of languages, place names and cooking.",
    gettingAround: "Minibuses link the towns; taxis and boat trips reach the beaches and the southern peaks.",
    bestTime: "December to May",
  },
  {
    id: "negril",
    name: "Negril",
    country: "Jamaica",
    region: "caribbean",
    picture: { key: "sunrise", focus: "80% 50%" },
    climate: "tropical",
    currency: "JMD",
    language: "English",
    tagline: "Seven miles of sand and sunsets from the cliffs",
    overview:
      "A long beach of soft sand meets cliffs where swimmers jump into deep, clear water. Days are slow, and evenings bring music and grilled seafood.",
    history: "A quiet fishing village became a laid-back resort town, and it has kept its relaxed pace.",
    gettingAround: "Route taxis run along the beach road, and resorts arrange airport transfers.",
    bestTime: "December to April",
  },
];

const galleryPool = [
  "coast",
  "city",
  "forest",
  "mountain",
  "ocean",
  "architecture",
  "night",
  "rain",
  "sunrise",
  "flowers",
  "desert",
  "storm",
] as const;

function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ (char.codePointAt(0) ?? 0), 16777619);
  return value >>> 0;
}

/** Deterministic random numbers for sample content. */
export function seeded(text: string): () => number {
  let state = hash(text) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const focuses = ["50% 50%", "20% 50%", "80% 50%", "50% 30%", "50% 70%", "35% 45%"];

function toDestination(entry: Entry): Destination {
  const random = seeded(entry.id);
  const gallery: Picture[] = [];
  for (let index = 0; index < 11; index++) {
    const key = galleryPool[Math.floor(random() * galleryPool.length)] ?? "coast";
    gallery.push({ key, focus: focuses[index % focuses.length] ?? "50% 50%" });
  }
  return { ...entry, gallery: [entry.picture, ...gallery], seed: hash(entry.id) };
}

export const destinations: readonly Destination[] = entries.map(toDestination);

export const destinationById: ReadonlyMap<string, Destination> = new Map(destinations.map((item) => [item.id, item]));

export function findDestination(id: string): Destination | undefined {
  return destinationById.get(id);
}

export function regionName(id: RegionId): string {
  return regions.find((region) => region.id === id)?.name ?? id;
}

/** Destinations that rotate through the home page's hero. */
export const heroIds: readonly string[] = ["madeira", "kyoto", "copenhagen", "dolomites", "lisbon"];

/** The Featured destinations section on the home page. */
export const featuredIds: readonly string[] = [
  "kyoto",
  "lisbon",
  "cape-town",
  "reykjavik",
  "petra",
  "vancouver",
  "queenstown",
  "rio",
  "zanzibar",
  "prague",
  "patagonia",
];

export const photoCaptions: readonly string[] = [
  "Early light over the rooftops",
  "A quiet corner away from the crowds",
  "The view from the lookout at sunset",
  "Shoreline at low tide",
  "Morning mist in the valley",
  "Old stone steps worn smooth by visitors",
  "City lights after dark",
  "Rain clearing over the water",
  "First sun on the horizon",
  "Spring flowers along the path",
  "Wind-shaped dunes at midday",
  "A storm passing over the hills",
];

export function currencyLabel(code: string): string {
  const item = currency(code);
  return `${item.name} (${item.code})`;
}
