import type { Picture } from "./photos.js";

export interface PanoramaShot {
  readonly id: string;
  readonly title: string;
  readonly destinationId: string;
  readonly picture: Picture;
}

export const panoramas: readonly PanoramaShot[] = [
  {
    id: "seceda-ridge",
    title: "Ridge above the high pastures",
    destinationId: "dolomites",
    picture: { key: "seceda" },
  },
  { id: "madeira-cape", title: "Eastern cape at midday", destinationId: "madeira", picture: { key: "madeira" } },
  { id: "nyhavn", title: "Canal houses at sunset", destinationId: "copenhagen", picture: { key: "copenhagen" } },
  { id: "alfama", title: "Rooftops from the lookout", destinationId: "lisbon", picture: { key: "lisbon" } },
  { id: "bamboo", title: "Inside the bamboo grove", destinationId: "kyoto", picture: { key: "kyoto" } },
  { id: "harbor-night", title: "Harbor lights from the peak", destinationId: "hong-kong", picture: { key: "night" } },
  { id: "dunes", title: "Dunes at first light", destinationId: "petra", picture: { key: "desert" } },
  { id: "reef", title: "Above the outer reef", destinationId: "great-barrier-reef", picture: { key: "ocean" } },
  { id: "summit", title: "Summit at golden hour", destinationId: "patagonia", picture: { key: "mountain" } },
  { id: "lagoon", title: "Lagoon from the sandbank", destinationId: "zanzibar", picture: { key: "coast" } },
  { id: "rainforest", title: "Rainforest canopy", destinationId: "st-lucia", picture: { key: "forest" } },
  { id: "skyline", title: "Skyline from the river", destinationId: "singapore", picture: { key: "city" } },
];

export function panoramasFor(destinationId: string): readonly PanoramaShot[] {
  const own = panoramas.filter((item) => item.destinationId === destinationId);
  return own.length > 0 ? own : panoramas.slice(0, 2);
}

export interface Article {
  readonly id: string;
  readonly title: string;
  readonly deck: string;
  readonly author: string;
  readonly published: string;
  readonly picture: Picture;
  readonly destinationId: string;
  readonly body: readonly string[];
}

export const articles: readonly Article[] = [
  {
    id: "slow-islands",
    title: "Ten days, three islands, no schedule",
    deck: "Why the best island trips leave room for weather, ferries and long lunches.",
    author: "Mara Ellison",
    published: "2026-11-21",
    picture: { key: "coast", focus: "50% 50%" },
    destinationId: "madeira",
    body: [
      "The ferry left forty minutes late, and nobody on board seemed to mind. That was the first lesson of the trip: on islands, time bends around the weather and the tides, and the traveler who fights it loses.",
      "I had planned nothing beyond the first night. Each morning I asked the person who served breakfast what they would do with a free day. The answers sent me to a cove reachable only at low tide, to a bakery that sold out by nine, and to a ridge walk that the guidebooks mention in a single line.",
      "On the second island, a storm closed the harbor for two days. I read, I walked the empty beach, and I learned the names of the boats from the fishermen mending nets in the shelter of the breakwater.",
      "By the third island I had stopped checking the ferry times at all. When you give a place room to surprise you, it usually does.",
      "Practical notes: carry cash for small harbors, book the first night only, and pack a light rain jacket even in high summer. Inter-island ferries rarely sell out outside the August holidays.",
    ],
  },
  {
    id: "night-markets",
    title: "Eating after dark: a guide to night markets",
    deck: "From steaming noodle stalls to grilled skewers, how to find the best food when the sun goes down.",
    author: "Daniel Okoro",
    published: "2026-11-14",
    picture: { key: "night", focus: "50% 50%" },
    destinationId: "hong-kong",
    body: [
      "The best night markets don't look like much at six o'clock. A few folding tables, gas burners being lit, crates of vegetables. By eight, the street has become a dining room for thousands.",
      "Follow the longest line of locals, not the brightest sign. Stalls that have served one dish for decades rarely need to advertise.",
      "Bring small notes, share plates with friends so you can try more, and don't be shy about pointing. A smile and a nod go a long way.",
      "Most markets are busiest on weekends. Go midweek for shorter waits and more chances to chat with the cooks.",
    ],
  },
  {
    id: "alpine-huts",
    title: "Hut to hut across the high pastures",
    deck: "A five-day walk where dinner, a bunk and a view are waiting at the end of every stage.",
    author: "Lena Vogt",
    published: "2026-11-07",
    picture: { key: "seceda", focus: "50% 50%" },
    destinationId: "dolomites",
    body: [
      "There is a particular pleasure in arriving at a mountain hut in the late afternoon, boots dusty, and finding a bowl of soup already on the stove.",
      "The route links five huts across limestone plateaus and green meadows. Each stage takes five to seven hours, with plenty of places to rest.",
      "Book the huts in spring for July and August. Half board is standard, and most huts can make packed lunches if you ask the night before.",
      "Pack light: a sleeping bag liner, layers for cold mornings, sun protection and a small towel. Everything else is provided.",
    ],
  },
  {
    id: "cycling-cities",
    title: "Five cities best seen by bicycle",
    deck: "Flat streets, protected lanes and bike-share docks on every corner.",
    author: "Priya Raman",
    published: "2026-10-30",
    picture: { key: "copenhagen", focus: "50% 50%" },
    destinationId: "copenhagen",
    body: [
      "Some cities reveal themselves at walking pace, others from a train window. A few are best at the speed of a bicycle: fast enough to cover several neighborhoods in a day, slow enough to stop for anything that catches your eye.",
      "Look for cities with protected lanes and good bike-share systems. Most let you rent by the hour with a phone app.",
      "Ride like a local: signal clearly, keep right, and stop at red lights. Locals will thank you with a nod rather than a bell.",
    ],
  },
  {
    id: "desert-nights",
    title: "A night in the desert",
    deck: "Camel trails, star-filled skies and the deep silence of the dunes.",
    author: "Youssef Amrani",
    published: "2026-10-23",
    picture: { key: "desert", focus: "50% 50%" },
    destinationId: "marrakech",
    body: [
      "The road ends at the edge of the dunes, and from there the only way forward is on foot or by camel. Within an hour, the sounds of the village fade completely.",
      "Desert camps range from simple tents to comfortable lodges with proper beds. All of them share the same extraordinary sky.",
      "Bring warm layers: the desert is cold at night, even after a hot day. Ask your guide to wake you before dawn to watch the sun rise over the dunes.",
    ],
  },
  {
    id: "rainy-day",
    title: "In praise of the rainy day",
    deck: "How bad weather can lead to the best museums, cafés and conversations.",
    author: "Tom Hartley",
    published: "2026-10-16",
    picture: { key: "rain", focus: "50% 50%" },
    destinationId: "hanoi",
    body: [
      "Every traveler dreads the forecast that shows a week of clouds. But some of my favorite travel memories began with rain.",
      "A downpour sent me into a tiny museum I would never have visited, where the guard turned out to be the grandson of the painter on the walls.",
      "Keep a short list of indoor plans for every trip: a market hall, a bathhouse, a long lunch. When the rain comes, you'll be ready.",
    ],
  },
  {
    id: "reef-guide",
    title: "Snorkeling the reef responsibly",
    deck: "How to see coral gardens without harming them.",
    author: "Ana Lima",
    published: "2026-10-09",
    picture: { key: "ocean", focus: "50% 50%" },
    destinationId: "great-barrier-reef",
    body: [
      "Coral reefs are among the most beautiful places on Earth, and among the most fragile. A few simple habits help protect them.",
      "Use reef-safe sunscreen or wear a long-sleeved rash guard. Never stand on or touch coral, and keep fins well above the reef.",
      "Choose operators that follow marine park guidelines and keep group sizes small.",
    ],
  },
  {
    id: "sunrise-hunting",
    title: "Chasing sunrises around the world",
    deck: "Early alarms, worth every minute: our favorite places to watch the day begin.",
    author: "Mara Ellison",
    published: "2026-10-02",
    picture: { key: "sunrise", focus: "50% 50%" },
    destinationId: "fiji",
    body: [
      "Nobody enjoys a four-thirty alarm. But there are places where watching the sun come up feels like being let in on a secret.",
      "Check the sunrise time the night before, and arrive thirty minutes early: the colors are often best before the sun appears.",
      "Bring a warm drink, a headlamp for the walk, and patience. Some mornings the clouds win. Come back tomorrow.",
    ],
  },
];

export function findArticle(id: string): Article | undefined {
  return articles.find((article) => article.id === id);
}

export interface WebLink {
  readonly id: string;
  readonly title: string;
  readonly source: string;
  readonly summary: string;
  readonly href: string;
}

export const webLinks: readonly WebLink[] = [
  {
    id: "w1",
    title: "Packing light: one bag for two weeks",
    source: "wanderlog.example",
    summary: "A tested list for carry-on only travel in any season.",
    href: "https://wanderlog.example/one-bag",
  },
  {
    id: "w2",
    title: "Rail passes compared",
    source: "railways.example",
    summary: "When a pass saves money and when point-to-point tickets win.",
    href: "https://railways.example/passes",
  },
  {
    id: "w3",
    title: "The world's most scenic ferry rides",
    source: "harbourlines.example",
    summary: "Twelve crossings worth taking for the view alone.",
    href: "https://harbourlines.example/scenic",
  },
  {
    id: "w4",
    title: "How to beat jet lag",
    source: "healthytravel.example",
    summary: "Light, sleep and meal timing for long flights east and west.",
    href: "https://healthytravel.example/jet-lag",
  },
  {
    id: "w5",
    title: "Street food safety tips",
    source: "foodtrails.example",
    summary: "Simple ways to eat adventurously and stay well.",
    href: "https://foodtrails.example/safety",
  },
  {
    id: "w6",
    title: "Traveling with children on long trips",
    source: "familyroutes.example",
    summary: "Routines, snacks and downtime for happier days on the road.",
    href: "https://familyroutes.example/long-trips",
  },
  {
    id: "w7",
    title: "Photographing the night sky",
    source: "lensandmap.example",
    summary: "Settings and spots for stars, auroras and city lights.",
    href: "https://lensandmap.example/night-sky",
  },
];
