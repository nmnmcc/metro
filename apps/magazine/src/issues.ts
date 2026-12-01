import { photo } from "@metro-demo/photos";

export interface Photograph {
  readonly src: string;
  readonly alt: string;
}

interface StoryPage {
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly image?: Photograph;
}

export interface Story {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly byline: string;
  readonly image: Photograph;
  readonly pages: readonly StoryPage[];
}

export interface Issue {
  readonly id: string;
  readonly title: string;
  readonly number: string;
  readonly edition: string;
  readonly description: string;
  readonly image: Photograph;
  readonly stories: readonly [Story, ...Story[]];
}

const coast = { src: photo("coast"), alt: "Rocky coastline beside open water" };
const forest = { src: photo("forest"), alt: "A forest of closely spaced trees" };
const interior = { src: photo("interior"), alt: "Natural light in a quiet interior" };
const architecture = { src: photo("architecture"), alt: "The intersecting lines and planes of a building" };
const desert = { src: photo("desert"), alt: "An expansive desert landscape" };
const sunrise = { src: photo("sunrise"), alt: "A landscape in the first light of the day" };

/** Original magazine issues that Reader shows as documents. */
export const issues: readonly [Issue, ...Issue[]] = [
  {
    id: "quiet-places",
    title: "Quiet Places",
    number: "06",
    edition: "The tide issue",
    description: "Essays on the places that invite you to stay a little longer.",
    image: forest,
    stories: [
      {
        id: "blue-hour",
        title: "The shape of the tide",
        summary: "An hour on the shore, where the smallest details mark the passage of time.",
        byline: "Mara Chen",
        image: coast,
        pages: [
          {
            title: "The water leaves a line",
            paragraphs: [
              "At the edge of the path, a strip of pale shells shows where the water reached the night before. A few steps lower, the stones are dark enough to reflect the sky. The tide has left a line as precise as the edge of a ruler, but nothing in it will hold its position for long.",
              "I arrived with a notebook and no task beyond staying for an hour. The wind made the pages hard to hold flat. I kept the notebook shut and began by listening to the spaces between waves.",
            ],
          },
          {
            title: "What stays in the pools",
            paragraphs: [
              "The sea retreats unevenly. Little hollows keep a few inches of it behind, with threads of grass and air bubbles caught near the edges. A shallow pool looks like a piece of the whole bay until you bend down to see just how much is moving inside it.",
              "On the way here I had walked briskly enough to overlook every one of these pools. Now it takes several minutes to go a few steps. Water ticks down the rock, and a shell shifts every time a ripple crosses the pool.",
            ],
            image: { src: photo("ocean"), alt: "Moving water across the surface of the sea" },
          },
          {
            title: "An hour later",
            paragraphs: [
              "Before leaving I crouch by the first row of stones again. The dry ones have warmed. The line I saw at the start is still there, but the lower rocks are already drawing a second one, darkening as the surf comes back.",
              "The notebook remains empty. At the bend in the path I look back for a last glimpse of the pool. From up there all the small changes of the past hour have disappeared into one broad face of water.",
            ],
          },
        ],
      },
      {
        id: "among-trees",
        title: "Among the trees",
        summary: "A familiar path looks different when you stop looking ahead.",
        byline: "Iona Wells",
        image: forest,
        pages: [
          {
            title: "The first mile",
            paragraphs: [
              "The trail follows an old fence as far as the stream. Most of the posts are gone, though a short length of wire still twists around a trunk. Higher up there is very little to tell you which way the path will go next.",
              "I used to know this part of the walk by its duration. It took twenty minutes to the stream and another ten to the ridge. Walking with a friend who stops for every fern, I finally learned to recognize particular turns.",
            ],
          },
          {
            title: "An opening in the canopy",
            paragraphs: [
              "A fallen tree has opened a bright gap at the crest of the hill. New growth crowds the gap closely enough to hide the ground. Around it the trunks still stand in shadow, each with a bright edge on the side facing the opening.",
              "We turn back before the ridge. There is no view from here, just the afternoon light gathering in the opening. By the time we cross the stream again the ferns at the first bend are easy to spot.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "form-and-field",
    title: "Form & Field",
    number: "12",
    edition: "Space to pause",
    description: "Notes on the buildings, rooms, and streets we spend our days in.",
    image: architecture,
    stories: [
      {
        id: "rooms-that-slow-us",
        title: "Rooms that slow us down",
        summary: "A room can change how long you sit without asking you to do a thing.",
        byline: "Lina Park",
        image: interior,
        pages: [
          {
            title: "A place to sit",
            paragraphs: [
              "The bench in the library entrance could have faced the doors. Instead it turns toward a long window, where you can watch the light move up a wall. People who say they are waiting for someone often stay for another few minutes after that person arrives.",
              "The furniture is ordinary. What makes it work is the distance between the bench and the main path. There is room for someone to stop without making everyone behind them change direction.",
            ],
          },
          {
            title: "Light on the wall",
            paragraphs: [
              "At midday a sharp rectangle of sun crosses the oak floor. In the late afternoon the same room is evenly lit, and the carving on the far wall is much easier to read. The bench is useful at both hours for quite different reasons.",
              "When I leave, two people have settled at opposite ends with their books. The bench lets them be alone together. I can hear a page turn over the sound of the doors behind me.",
            ],
          },
        ],
      },
      {
        id: "city-edges",
        title: "Edges of a city",
        summary: "Looking down the lanes that open up between familiar streets.",
        byline: "Nico Rivera",
        image: architecture,
        pages: [
          {
            title: "The little passage",
            paragraphs: [
              "A passage between two market streets turns out to be wide enough for a delivery bicycle to pass a person standing still. What I remember about it is the bench fitted into an unusually deep doorway. The evening crowd leaves you just enough room to use it.",
              "From the bench the street is a succession of small errands. Someone fetches a crate. A water pipe strains and quiets. A shopkeeper carries a chair outside to catch the last warm light.",
            ],
          },
          {
            title: "The routes we make",
            paragraphs: [
              "After a few visits I start to take the passage even when it is out of my way. Crossing a familiar street from an unfamiliar corner changes the sequence of things. I reach the baker before the newspaper stand and arrive at the square from the back.",
              "On colder days the shopkeeper sits just inside the door. The chair has left two small marks on the stone outside. Seeing them lets me put the whole street back together even when almost nobody is out.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "latitude",
    title: "Latitude",
    number: "03",
    edition: "Open country",
    description: "Travel writing about distance, weather, and the time it takes to notice a place.",
    image: desert,
    stories: [
      {
        id: "desert-silence",
        title: "The shape of silence",
        summary: "A walk through open country with few fixed points and a great deal to listen for.",
        byline: "Aya Reed",
        image: desert,
        pages: [
          {
            title: "The far hill",
            paragraphs: [
              "Out here the road runs close enough to the hill to seem only a short walk away, until I set out on foot. After twenty minutes the hill looks exactly as far away as before. Only the road behind me has grown thinner.",
              "I stop to drink water and wait for the sound of my feet to settle. In the silence there is a small, repeating crackle. It is the wind moving a loose stem through the dry grass.",
            ],
          },
          {
            title: "Coming back by the stones",
            paragraphs: [
              "I turn around at a loose row of stones. The dark side of each stone faces me on the way back, so the same ground feels cooler in the afternoon light. A tiny lizard moves in and out of the spaces between rocks.",
              "Closer to the road I can hear one car coming long before it passes. Then the sound goes on for nearly as long in the other direction. Nothing nearby seems to have moved except me.",
            ],
          },
        ],
      },
      {
        id: "first-light",
        title: "At first light",
        summary: "Watching one morning arrive at different speeds across a landscape.",
        byline: "Elias Mora",
        image: sunrise,
        pages: [
          {
            title: "A line of light",
            paragraphs: [
              "Just before dawn, the ground close to the road is cold. A long strip of light catches the highest bit of rock first and sits there for a surprising amount of time. The lower slopes stay in shadow even as the sky grows bright behind them.",
              "On the other side of the road a bird calls twice. Nobody else is awake in the house behind me. I keep my coat on and walk as far as the gate, careful to lift the latch quietly.",
            ],
          },
          {
            title: "When the windows catch it",
            paragraphs: [
              "The windows of the house receive the light before the front step. For a moment I can see every pane shine from the field. A curtain moves upstairs, and the first kitchen light comes on not long afterward.",
              "By the time I get indoors the view already looks ordinary. Someone brings coffee to the threshold. I carry it to the gate and stay until the warm edge of sun has reached the spot where I was standing.",
            ],
          },
        ],
      },
    ],
  },
];
