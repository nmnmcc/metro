import type { photo } from "@metro-demo/photos";

export type PhotoKey = Parameters<typeof photo>[0];

export type Genre =
  | "Alternative"
  | "Electronic"
  | "Jazz"
  | "Ambient"
  | "Rock"
  | "R&B / Soul"
  | "Folk"
  | "Classical"
  | "Pop"
  | "Hip-Hop";

export const genres: readonly Genre[] = [
  "Pop",
  "Rock",
  "Alternative",
  "Electronic",
  "Hip-Hop",
  "R&B / Soul",
  "Jazz",
  "Folk",
  "Ambient",
  "Classical",
];

export type ArtKind = "rings" | "bands" | "grid" | "sun" | "waves" | "photo" | "split" | "dots";

export interface ArtStyle {
  readonly kind: ArtKind;
  readonly hue: number;
  readonly second: number;
  readonly light: boolean;
  readonly photo?: PhotoKey;
}

export interface Artist {
  readonly id: string;
  readonly name: string;
  readonly genre: Genre;
  readonly origin: string;
  readonly active: string;
  readonly bio: readonly string[];
  readonly photos: readonly PhotoKey[];
}

export interface Track {
  readonly id: string;
  readonly albumId: string;
  readonly artistId: string;
  readonly number: number;
  readonly title: string;
  readonly seconds: number;
  readonly tempo: number;
  readonly root: number;
  readonly pattern: "pulse" | "haze" | "drift";
}

export interface Album {
  readonly id: string;
  readonly title: string;
  readonly artistId: string;
  readonly year: number;
  readonly genre: Genre;
  readonly label: string;
  /** Date the album joined the collection on first run (ISO date). Store-only albums have none. */
  readonly added: string | undefined;
  /** Store chart position; lower is more popular. */
  readonly rank: number;
  readonly art: ArtStyle;
  readonly tracks: readonly Track[];
}

const artistList: readonly Artist[] = [
  {
    id: "contour-lines",
    name: "Contour Lines",
    genre: "Ambient",
    origin: "Tromsø",
    active: "2009–present",
    bio: [
      "Contour Lines is the long-running project of cartographer-turned-composer Signe Aaland, who began recording the hum of survey instruments during winter field trips above the Arctic Circle.",
      "Her records move slowly and patiently: layered organs, tape loops and low synthesizers that rise and fall like weather fronts. Live, she performs in near darkness with the projected contours of the valleys she recorded in.",
    ],
    photos: ["mountain", "storm", "sunrise"],
  },
  {
    id: "saltglass-radio",
    name: "Saltglass Radio",
    genre: "Alternative",
    origin: "Portsmouth",
    active: "2011–present",
    bio: [
      "Four friends from a seaside town who met repairing old radios in a shared workshop. Saltglass Radio write wiry, melodic guitar songs about ferries, night shifts and the strange glow of the coast after midnight.",
      "Their third record brought in strings and a borrowed church organ, and the band has toured it relentlessly ever since, playing piers, ballrooms and at least one lighthouse.",
    ],
    photos: ["coast", "night", "concert"],
  },
  {
    id: "ondine-marlowe",
    name: "Ondine Marlowe",
    genre: "Pop",
    origin: "Montréal",
    active: "2013–present",
    bio: [
      "Ondine Marlowe writes bright, bittersweet pop with a classically trained ear. She arranged her debut single on a borrowed upright piano and recorded the vocal in a stairwell for the echo.",
      "Known for her hand-painted stage sets and choruses that refuse to leave, she has become a fixture of summer festivals and late-night radio alike.",
    ],
    photos: ["flowers", "city", "studio"],
  },
  {
    id: "tin-meridian",
    name: "The Tin Meridian",
    genre: "Rock",
    origin: "Detroit",
    active: "2004–present",
    bio: [
      "A loud, generous rock band built around twin guitars and a drummer who hits like a freight train. The Tin Meridian earned their following playing three-hour sets in converted factories.",
      "Their records are cut live to tape with the whole band in one room, and every album ends with a song that sounds like a parade falling down a staircase.",
    ],
    photos: ["concert", "architecture", "night"],
  },
  {
    id: "halcyon-drift-club",
    name: "Halcyon Drift Club",
    genre: "Electronic",
    origin: "Rotterdam",
    active: "2014–present",
    bio: [
      "Halcyon Drift Club is a duo of former harbor crane operators who make warm, propulsive dance music from field recordings of container ships, rain and passing trains.",
      "Their sets run long and build slowly. Fans call the final hour 'the drift', when the tempo falls away and the room keeps dancing anyway.",
    ],
    photos: ["city", "rain", "night"],
  },
  {
    id: "juniper-okafor-quartet",
    name: "Juniper Okafor Quartet",
    genre: "Jazz",
    origin: "Lagos & London",
    active: "2010–present",
    bio: [
      "Saxophonist Juniper Okafor leads a quartet that moves easily between hard swing, highlife rhythms and long, hushed ballads.",
      "The group records in a single afternoon whenever it can, and the liner notes always list what everyone ate for lunch.",
    ],
    photos: ["interior", "studio", "record"],
  },
  {
    id: "low-tide-choir",
    name: "Low Tide Choir",
    genre: "Folk",
    origin: "Galway",
    active: "2008–present",
    bio: [
      "A loose collective of singers and fiddlers that gathers each winter in a seaside hall to write and record together.",
      "Their harmonies are close and unpolished, and their songs borrow the shapes of old sea shanties while telling thoroughly modern stories.",
    ],
    photos: ["ocean", "coast", "forest"],
  },
  {
    id: "sundial-society",
    name: "Sundial Society",
    genre: "R&B / Soul",
    origin: "Memphis",
    active: "2012–present",
    bio: [
      "Sundial Society is a nine-piece soul band with a horn section, two singers and an unshakeable belief in the power of a good bass line.",
      "They recorded their debut in a former barber shop and still use the old chairs as studio seating.",
    ],
    photos: ["sunrise", "concert", "interior"],
  },
  {
    id: "mirelle-atlas",
    name: "Mirelle Atlas",
    genre: "Electronic",
    origin: "Lisbon",
    active: "2016–present",
    bio: [
      "Producer Mirelle Atlas builds glittering electronic music from a handful of vintage drum machines and her own voice, chopped into tiny pieces.",
      "Her albums are designed to be heard on night buses, and each one is sequenced to last exactly as long as her commute.",
    ],
    photos: ["night", "city", "studio"],
  },
  {
    id: "nightjar-assembly",
    name: "Nightjar Assembly",
    genre: "Alternative",
    origin: "Melbourne",
    active: "2007–present",
    bio: [
      "Nightjar Assembly make sprawling, cinematic rock that swings between whispered verses and enormous choruses.",
      "The band famously recorded their second album in a disused observatory, and the telescope motor can be heard on three of its songs.",
    ],
    photos: ["desert", "storm", "night"],
  },
  {
    id: "paper-comet",
    name: "Paper Comet",
    genre: "Pop",
    origin: "Seoul",
    active: "2015–present",
    bio: [
      "Paper Comet is a synth-pop trio with a love of handclaps, key changes and songs that run on pure optimism.",
      "Their music videos are made entirely from folded paper, and their fans fold thousands of comets for every tour.",
    ],
    photos: ["city", "flowers", "concert"],
  },
  {
    id: "wren-halloway",
    name: "Wren Halloway",
    genre: "Folk",
    origin: "Asheville",
    active: "2010–present",
    bio: [
      "Wren Halloway writes plainspoken songs on a twelve-string guitar she found in a church jumble sale.",
      "Her records are full of small, precise details: kitchen radios, the sound of a screen door, the way snow quiets a valley.",
    ],
    photos: ["forest", "mountain", "rain"],
  },
  {
    id: "neon-orchard",
    name: "Neon Orchard",
    genre: "Pop",
    origin: "Los Angeles",
    active: "2017–present",
    bio: [
      "Neon Orchard pairs glossy production with lyrics about growing up in sprawling suburbs.",
      "The duo met at a summer job in a citrus packing plant, which explains the album titles and the matching orange jumpsuits.",
    ],
    photos: ["sunrise", "desert", "city"],
  },
  {
    id: "quiet-machines",
    name: "Quiet Machines",
    genre: "Ambient",
    origin: "Kyoto",
    active: "2012–present",
    bio: [
      "Quiet Machines is the pseudonym of an engineer who composes on the restored mainframes of a university basement.",
      "The music is minimal and warm: slow arpeggios, soft clicks and long pauses that let the room breathe.",
    ],
    photos: ["architecture", "interior", "rain"],
  },
  {
    id: "juno-vale",
    name: "Juno Vale",
    genre: "Hip-Hop",
    origin: "Atlanta",
    active: "2014–present",
    bio: [
      "Rapper and producer Juno Vale makes dense, funny, generous records built from crate-dug samples and live bass.",
      "Her verses read like short stories, and she has a habit of sneaking her grandmother's voice mails into the outros.",
    ],
    photos: ["city", "record", "night"],
  },
  {
    id: "harbor-lights-ensemble",
    name: "Harbor Lights Ensemble",
    genre: "Classical",
    origin: "Copenhagen",
    active: "1998–present",
    bio: [
      "A chamber orchestra of twenty-two players devoted to new music written for unusual spaces: ferry terminals, greenhouses and empty swimming pools.",
      "The ensemble commissions a dozen works each year and records them where they were first performed.",
    ],
    photos: ["ocean", "architecture", "sunrise"],
  },
];

export const artists: ReadonlyMap<string, Artist> = new Map(artistList.map((artist) => [artist.id, artist]));
export const artistOrder: readonly Artist[] = artistList.toSorted((a, b) =>
  sortName(a.name).localeCompare(sortName(b.name)),
);

interface AlbumSeed {
  id: string;
  title: string;
  artist: string;
  year: number;
  label: string;
  added?: string;
  rank: number;
  art: ArtStyle;
  tracks: readonly string[];
}

const seeds: readonly AlbumSeed[] = [
  {
    id: "distance-in-stereo",
    title: "Distance in Stereo",
    artist: "contour-lines",
    year: 2012,
    label: "Fjellet Records",
    added: "2012-11-02",
    rank: 14,
    art: { kind: "photo", hue: 220, second: 30, light: false, photo: "mountain" },
    tracks: [
      "First Light",
      "Ridge Frequency",
      "Weather's End",
      "Survey Lines",
      "A Map of Snow",
      "Polar Hymn",
      "Low Pressure",
      "Distance in Stereo",
    ],
  },
  {
    id: "isobar",
    title: "Isobar",
    artist: "contour-lines",
    year: 2010,
    label: "Fjellet Records",
    added: "2012-10-12",
    rank: 31,
    art: { kind: "waves", hue: 200, second: 180, light: true },
    tracks: ["Isobar", "Fieldwork", "The Long Dusk", "Glacier Radio", "Theodolite", "Aurora Count", "Return Leg"],
  },
  {
    id: "ferry-lights",
    title: "Ferry Lights",
    artist: "saltglass-radio",
    year: 2012,
    label: "Pierhead",
    added: "2012-10-28",
    rank: 3,
    art: { kind: "photo", hue: 15, second: 200, light: false, photo: "coast" },
    tracks: [
      "Ferry Lights",
      "Night Shift",
      "Salt in the Valves",
      "Promenade",
      "Coastguard",
      "The Last Crossing",
      "Tidal Clock",
      "Pebbles & Static",
      "Harbour Wall",
      "Goodnight, Lighthouse",
    ],
  },
  {
    id: "valve-hearts",
    title: "Valve Hearts",
    artist: "saltglass-radio",
    year: 2009,
    label: "Pierhead",
    added: "2012-09-14",
    rank: 40,
    art: { kind: "bands", hue: 25, second: 190, light: true },
    tracks: [
      "Valve Hearts",
      "Workshop Song",
      "Shortwave",
      "Copper Wire",
      "Dial Tone Romance",
      "Seaside Static",
      "Soldering Iron",
      "Long Range",
    ],
  },
  {
    id: "painted-staircase",
    title: "Painted Staircase",
    artist: "ondine-marlowe",
    year: 2012,
    label: "Lumière Pop",
    added: "2012-11-10",
    rank: 1,
    art: { kind: "split", hue: 340, second: 50, light: true },
    tracks: [
      "Painted Staircase",
      "Ribbon",
      "Second Floor",
      "All My Paper Moons",
      "Chorus Girl",
      "Stairwell Echo",
      "Tangerine Avenue",
      "Up and Up",
      "Window Seat",
      "Last Step",
      "Painted Staircase (Reprise)",
    ],
  },
  {
    id: "upright",
    title: "Upright",
    artist: "ondine-marlowe",
    year: 2011,
    label: "Lumière Pop",
    added: "2012-08-30",
    rank: 18,
    art: { kind: "dots", hue: 350, second: 200, light: true },
    tracks: [
      "Upright",
      "Borrowed Piano",
      "Hallways",
      "Little Bright Thing",
      "Montréal in June",
      "Pedal Down",
      "Encore",
    ],
  },
  {
    id: "factory-hours",
    title: "Factory Hours",
    artist: "tin-meridian",
    year: 2012,
    label: "Steel Belt",
    added: "2012-10-05",
    rank: 9,
    art: { kind: "photo", hue: 30, second: 0, light: false, photo: "concert" },
    tracks: [
      "Factory Hours",
      "Freight Train Heart",
      "Overtime",
      "Rivets",
      "Michigan Thunder",
      "Grease & Gold",
      "Punch Clock",
      "The Parade Falls Down the Stairs",
    ],
  },
  {
    id: "loud-weather",
    title: "Loud Weather",
    artist: "tin-meridian",
    year: 2008,
    label: "Steel Belt",
    added: "2012-07-21",
    rank: 33,
    art: { kind: "grid", hue: 10, second: 45, light: false },
    tracks: ["Loud Weather", "Engine Room", "Twin Guitars", "Brick by Brick", "Neon Diner", "Wrecking Ball Waltz"],
  },
  {
    id: "container-songs",
    title: "Container Songs",
    artist: "halcyon-drift-club",
    year: 2012,
    label: "Kade Audio",
    added: "2012-11-14",
    rank: 5,
    art: { kind: "rings", hue: 190, second: 320, light: false },
    tracks: [
      "Container Songs",
      "Crane Operator",
      "Night Harbor",
      "Rain on Steel",
      "Passing Trains",
      "Ballast",
      "The Drift",
      "Sodium Lights",
      "Morning Tide",
    ],
  },
  {
    id: "maasvlakte",
    title: "Maasvlakte",
    artist: "halcyon-drift-club",
    year: 2011,
    label: "Kade Audio",
    added: "2012-06-03",
    rank: 27,
    art: { kind: "photo", hue: 200, second: 280, light: false, photo: "rain" },
    tracks: ["Maasvlakte", "Pilot Boat", "Fog Signal", "Quay 7", "Low Bridge", "After Hours", "Riverlight"],
  },
  {
    id: "highlife-in-blue",
    title: "Highlife in Blue",
    artist: "juniper-okafor-quartet",
    year: 2012,
    label: "Lantern House",
    added: "2012-10-19",
    rank: 22,
    art: { kind: "sun", hue: 220, second: 45, light: false },
    tracks: [
      "Highlife in Blue",
      "Lunch at Four",
      "Ballad for Adaeze",
      "Lagos Swing",
      "Rain on Brixton",
      "Hush",
      "Second Line Home",
    ],
  },
  {
    id: "one-afternoon",
    title: "One Afternoon",
    artist: "juniper-okafor-quartet",
    year: 2010,
    label: "Lantern House",
    added: "2012-05-11",
    rank: 44,
    art: { kind: "photo", hue: 40, second: 220, light: false, photo: "interior" },
    tracks: ["One Afternoon", "First Take", "Brushes", "Slow Tea", "Upstairs Room", "Last Take"],
  },
  {
    id: "winter-hall",
    title: "Winter Hall",
    artist: "low-tide-choir",
    year: 2012,
    label: "Strand Folk",
    added: "2012-11-01",
    rank: 16,
    art: { kind: "photo", hue: 200, second: 30, light: false, photo: "ocean" },
    tracks: [
      "Winter Hall",
      "Haul Away the Light",
      "Kelp & Candle",
      "Fiddler's Wake",
      "The Quiet Pier",
      "Gull Song",
      "Low Tide Waltz",
      "Lantern on the Strand",
    ],
  },
  {
    id: "barber-shop-sessions",
    title: "Barber Shop Sessions",
    artist: "sundial-society",
    year: 2012,
    label: "Old Chair",
    added: "2012-10-22",
    rank: 7,
    art: { kind: "sun", hue: 35, second: 0, light: true },
    tracks: [
      "Barber Shop Sessions",
      "Hold the Horns",
      "Sunday Best",
      "Bass Line Prayer",
      "Clippers & Combs",
      "Golden Hour",
      "Nine of Us",
      "Last Customer",
    ],
  },
  {
    id: "golden-hour-revue",
    title: "Golden Hour Revue",
    artist: "sundial-society",
    year: 2010,
    label: "Old Chair",
    added: "2012-04-02",
    rank: 36,
    art: { kind: "bands", hue: 45, second: 15, light: true },
    tracks: ["Golden Hour Revue", "Brass Parade", "Porch Light", "Two Singers", "Slow Burner", "Curtain Call"],
  },
  {
    id: "night-bus",
    title: "Night Bus",
    artist: "mirelle-atlas",
    year: 2012,
    label: "Eléctrica",
    added: "2012-11-12",
    rank: 4,
    art: { kind: "dots", hue: 280, second: 180, light: false },
    tracks: [
      "Night Bus",
      "Stop Request",
      "Tram 28",
      "Window Fog",
      "Drum Machine Lullaby",
      "Alfama",
      "Last Stop",
      "Commute",
    ],
  },
  {
    id: "observatory",
    title: "Observatory",
    artist: "nightjar-assembly",
    year: 2011,
    label: "Southern Arc",
    added: "2012-09-03",
    rank: 12,
    art: { kind: "rings", hue: 260, second: 40, light: false },
    tracks: [
      "Observatory",
      "Telescope Motor",
      "Dust Belt",
      "Whisper Verse",
      "The Enormous Chorus",
      "Red Desert",
      "Orbit Decay",
      "Southern Cross",
      "Lights Out",
    ],
  },
  {
    id: "folded-light",
    title: "Folded Light",
    artist: "paper-comet",
    year: 2012,
    label: "Origami Sound",
    added: "2012-11-08",
    rank: 2,
    art: { kind: "split", hue: 190, second: 330, light: true },
    tracks: [
      "Folded Light",
      "Handclap Heart",
      "Key Change",
      "Thousand Comets",
      "Paper Planes",
      "Optimist",
      "Crease",
      "Sky Lantern",
      "Unfold",
    ],
  },
  {
    id: "screen-door",
    title: "Screen Door",
    artist: "wren-halloway",
    year: 2012,
    label: "Ridge & Hollow",
    added: "2012-10-30",
    rank: 20,
    art: { kind: "photo", hue: 110, second: 40, light: false, photo: "forest" },
    tracks: [
      "Screen Door",
      "Kitchen Radio",
      "Snow Quiets the Valley",
      "Twelve Strings",
      "Jumble Sale",
      "Blue Ridge Morning",
      "Porch Swing",
    ],
  },
  {
    id: "citrus-suburbia",
    title: "Citrus Suburbia",
    artist: "neon-orchard",
    year: 2012,
    label: "Grove Street",
    added: "2012-11-05",
    rank: 6,
    art: { kind: "sun", hue: 30, second: 320, light: true },
    tracks: [
      "Citrus Suburbia",
      "Cul-de-sac",
      "Packing Plant",
      "Orange Jumpsuit",
      "Sprinkler Season",
      "Mall Lights",
      "Freeway Sunset",
      "Summer Job",
    ],
  },
  {
    id: "mainframe-garden",
    title: "Mainframe Garden",
    artist: "quiet-machines",
    year: 2011,
    label: "Kamo River",
    added: "2012-08-11",
    rank: 29,
    art: { kind: "grid", hue: 150, second: 90, light: false },
    tracks: ["Mainframe Garden", "Punch Card", "Soft Clicks", "Basement Bloom", "Arpeggio for Moss", "Power Down"],
  },
  {
    id: "voice-mail",
    title: "Voice Mail",
    artist: "juno-vale",
    year: 2012,
    label: "Crate Dig",
    added: "2012-10-09",
    rank: 8,
    art: { kind: "photo", hue: 300, second: 50, light: false, photo: "record" },
    tracks: [
      "Voice Mail",
      "Grandma Says",
      "Crate Digger",
      "Live Bass",
      "Short Stories",
      "Peachtree",
      "Sample Cleared",
      "Outro (Call Me Back)",
    ],
  },
  {
    id: "greenhouse-works",
    title: "Greenhouse Works",
    artist: "harbor-lights-ensemble",
    year: 2011,
    label: "Nordlys Classics",
    added: "2012-07-04",
    rank: 38,
    art: { kind: "waves", hue: 160, second: 210, light: true },
    tracks: [
      "Greenhouse I: Condensation",
      "Greenhouse II: Fern",
      "Greenhouse III: Glass Roof",
      "Ferry Terminal Suite",
      "Empty Pool Nocturne",
      "Harbor Chorale",
    ],
  },
  {
    id: "polar-night",
    title: "Polar Night",
    artist: "contour-lines",
    year: 2013,
    label: "Fjellet Records",
    rank: 11,
    art: { kind: "photo", hue: 240, second: 200, light: false, photo: "storm" },
    tracks: ["Polar Night", "Blue Hour", "Snowfield", "Inland Ice", "Midwinter", "Return of the Sun"],
  },
  {
    id: "lighthouse-ballroom",
    title: "Lighthouse Ballroom",
    artist: "saltglass-radio",
    year: 2013,
    label: "Pierhead",
    rank: 10,
    art: { kind: "rings", hue: 30, second: 200, light: false },
    tracks: [
      "Lighthouse Ballroom",
      "Borrowed Organ",
      "Strings Attached",
      "The Pier at Two",
      "Ballroom Lights",
      "Foghorn",
      "Saltwater Waltz",
    ],
  },
  {
    id: "key-of-summer",
    title: "Key of Summer",
    artist: "paper-comet",
    year: 2013,
    label: "Origami Sound",
    rank: 13,
    art: { kind: "dots", hue: 50, second: 330, light: true },
    tracks: ["Key of Summer", "Sparkler", "Rooftop", "Neon Lake", "Shooting Star", "Goodnight Seoul"],
  },
  {
    id: "drift-hours",
    title: "Drift Hours",
    artist: "halcyon-drift-club",
    year: 2013,
    label: "Kade Audio",
    rank: 15,
    art: { kind: "bands", hue: 260, second: 180, light: false },
    tracks: ["Drift Hours", "4 AM Ferry", "Long Set", "Quayside", "Slow Room", "Sunrise Over Cranes", "Out"],
  },
  {
    id: "brass-weather",
    title: "Brass Weather",
    artist: "sundial-society",
    year: 2013,
    label: "Old Chair",
    rank: 17,
    art: { kind: "photo", hue: 30, second: 340, light: false, photo: "sunrise" },
    tracks: ["Brass Weather", "Downpour", "Horns Up", "Umbrella Strut", "Clearing", "Rainbow Revue"],
  },
  {
    id: "jumble-hymns",
    title: "Jumble Hymns",
    artist: "wren-halloway",
    year: 2013,
    label: "Ridge & Hollow",
    rank: 25,
    art: { kind: "grid", hue: 90, second: 30, light: true },
    tracks: ["Jumble Hymns", "Church Basement", "Pew Fourteen", "Old Hymnal", "Bake Sale", "Bell Rope"],
  },
  {
    id: "desert-telescope",
    title: "Desert Telescope",
    artist: "nightjar-assembly",
    year: 2013,
    label: "Southern Arc",
    rank: 19,
    art: { kind: "photo", hue: 20, second: 260, light: false, photo: "desert" },
    tracks: ["Desert Telescope", "Heat Shimmer", "Silica", "Long Exposure", "Night Lens", "Dawn Dome", "Meteor Shower"],
  },
  {
    id: "grandmas-tapes",
    title: "Grandma's Tapes",
    artist: "juno-vale",
    year: 2013,
    label: "Crate Dig",
    rank: 21,
    art: { kind: "split", hue: 300, second: 30, light: false },
    tracks: ["Grandma's Tapes", "Rewind", "Side B", "Kitchen Table", "Sunday Call", "Tape Hiss", "Fade Out"],
  },
  {
    id: "swimming-pool-sonatas",
    title: "Swimming Pool Sonatas",
    artist: "harbor-lights-ensemble",
    year: 2013,
    label: "Nordlys Classics",
    rank: 34,
    art: { kind: "waves", hue: 190, second: 0, light: true },
    tracks: ["Sonata for Tiles", "Deep End", "Lane Ropes", "Echo Chamber", "Chlorine Light"],
  },
  {
    id: "packing-season",
    title: "Packing Season",
    artist: "neon-orchard",
    year: 2010,
    label: "Grove Street",
    rank: 42,
    art: { kind: "rings", hue: 40, second: 160, light: true },
    tracks: ["Packing Season", "Crate Stack", "Conveyor", "Lunch Break", "Grove", "Clock Out"],
  },
];

const patterns = ["pulse", "haze", "drift"] as const;
const genrePattern: Record<Genre, readonly ("pulse" | "haze" | "drift")[]> = {
  Ambient: ["drift", "haze", "drift"],
  Alternative: ["pulse", "haze", "pulse"],
  Pop: ["pulse", "pulse", "haze"],
  Rock: ["pulse", "pulse", "haze"],
  Electronic: ["pulse", "drift", "pulse"],
  Jazz: ["haze", "haze", "drift"],
  Folk: ["haze", "drift", "haze"],
  "R&B / Soul": ["haze", "pulse", "haze"],
  "Hip-Hop": ["pulse", "haze", "pulse"],
  Classical: ["drift", "drift", "haze"],
};
const genreTempo: Record<Genre, readonly [number, number]> = {
  Ambient: [62, 82],
  Alternative: [104, 132],
  Pop: [100, 124],
  Rock: [118, 148],
  Electronic: [112, 126],
  Jazz: [76, 110],
  Folk: [84, 104],
  "R&B / Soul": [78, 98],
  "Hip-Hop": [84, 96],
  Classical: [56, 76],
};

function hash(text: string): number {
  let value = 2_166_136_261;
  for (const char of text) value = Math.imul(value ^ (char.codePointAt(0) ?? 0), 16_777_619);
  return value >>> 0;
}

export function sortName(name: string): string {
  return name.replace(/^the\s+/iu, "");
}

function buildAlbum(seed: AlbumSeed): Album {
  const artist = artists.get(seed.artist);
  if (!artist) throw new Error(`Unknown artist ${seed.artist}`);
  const { genre } = artist;
  const [slow, fast] = genreTempo[genre];
  const tracks = seed.tracks.map((title, index): Track => {
    const value = hash(`${seed.id}/${title}`);
    const pattern = genrePattern[genre][index % 3] ?? patterns[value % 3] ?? "haze";
    return {
      id: `${seed.id}-${index + 1}`,
      albumId: seed.id,
      artistId: seed.artist,
      number: index + 1,
      title,
      seconds: 148 + (value % 132),
      tempo: slow + ((value >>> 8) % (fast - slow + 1)),
      root: 40 + ((value >>> 16) % 12),
      pattern,
    };
  });
  return {
    id: seed.id,
    title: seed.title,
    artistId: seed.artist,
    year: seed.year,
    genre,
    label: seed.label,
    added: seed.added,
    rank: seed.rank,
    art: seed.art,
    tracks,
  };
}

export const albumList: readonly Album[] = seeds.map(buildAlbum);
export const albums: ReadonlyMap<string, Album> = new Map(albumList.map((album) => [album.id, album]));
export const tracks: ReadonlyMap<string, Track> = new Map(
  albumList.flatMap((album) => album.tracks.map((track) => [track.id, track] as const)),
);

export function artistOf(item: { readonly artistId: string }): Artist {
  const artist = artists.get(item.artistId);
  if (!artist) throw new Error(`Unknown artist ${item.artistId}`);
  return artist;
}

export function albumOf(track: Track): Album {
  const album = albums.get(track.albumId);
  if (!album) throw new Error(`Unknown album ${track.albumId}`);
  return album;
}

export function albumsBy(artistId: string): Album[] {
  return albumList.filter((album) => album.artistId === artistId).toSorted((a, b) => b.year - a.year);
}

/** The artist's most popular songs: opening tracks of the best-ranked albums first. */
export function topSongs(artistId: string, count = 5): Track[] {
  return albumsBy(artistId)
    .toSorted((a, b) => a.rank - b.rank)
    .flatMap((album) => album.tracks.slice(0, 3))
    .slice(0, count);
}

export const newReleases: readonly Album[] = albumList.filter((album) => album.year === 2013);
export const topAlbums: readonly Album[] = albumList.toSorted((a, b) => a.rank - b.rank);
export function requireAlbum(id: string): Album {
  const album = albums.get(id);
  if (!album) throw new Error(`Unknown album ${id}`);
  return album;
}

export const spotlightAlbum: Album = requireAlbum("polar-night");

export function duration(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function totalLength(list: readonly Track[]): string {
  const minutes = Math.round(list.reduce((sum, track) => sum + track.seconds, 0) / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}

export function songCount(count: number): string {
  return count === 1 ? "1 song" : `${count} songs`;
}

export function albumCount(count: number): string {
  return count === 1 ? "1 album" : `${count} albums`;
}

export function genreSlug(genre: Genre): string {
  return genre.toLowerCase().replaceAll(/[^a-z]+/gu, "-");
}

export function genreFromSlug(slug: string | undefined): Genre | undefined {
  return genres.find((genre) => genreSlug(genre) === slug);
}
