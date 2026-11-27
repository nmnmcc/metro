export type Topic = "Walks" | "Architecture" | "Fieldwork";

export interface Post {
  slug: string;
  title: string;
  description: string;
  date: string;
  topic: Topic;
  sections: readonly { heading?: string; paragraphs: readonly string[] }[];
}

export const posts: readonly Post[] = [
  {
    slug: "a-quieter-way-through-the-city",
    title: "A quieter way through the city",
    description: "A walk through side streets, shaded passages, and the places between familiar destinations.",
    date: "2026-11-20",
    topic: "Walks",
    sections: [
      {
        paragraphs: [
          "The walk to the station usually starts with a decision at the front door. Turn toward the main road and the crossings set the pace. Turn the other way and there is time to see a shopkeeper lift a shutter, a delivery rider tuck a receipt into a pocket, and curtains still drawn above a bakery already at work.",
          "A small detour can fit inside a journey you already make. Keep the station or the market as your destination and change a single block on the way there. The familiar destination gives the walk a shape, and you can take the usual route home.",
        ],
      },
      {
        heading: "Pick a good crossing",
        paragraphs: [
          "Begin with the junction you least enjoy. If there is another marked crossing nearby, look at the streets that lead to it. A minute spent waiting feels different on a wide corner with somewhere to stand. A curb cut and an unobstructed sidewalk can also make a route easier to repeat with groceries, wheels, or a tired companion.",
        ],
      },
      {
        heading: "Find a place to pause",
        paragraphs: [
          "A public bench, a bit of shade outside the library, or room beside a street tree can give the walk a halfway point. Stand there for one full cycle of whatever is happening. Watch the crossing lights change or listen as a bus pulls away. The traffic behind it and the voices coming through an open window help you hear how the street is used.",
        ],
      },
      {
        heading: "Return at another hour",
        paragraphs: [
          "The next time you take the detour, see which details have moved. An afternoon shadow might make the other side of the street inviting. A set of chairs might have appeared outside a shop. The walk becomes familiar through those changes, until you find yourself choosing it on purpose.",
        ],
      },
    ],
  },
  {
    slug: "the-small-room-outside-the-door",
    title: "The small room outside the door",
    description: "What stoops, recessed entrances, and covered steps contribute to the street around them.",
    date: "2026-11-13",
    topic: "Architecture",
    sections: [
      {
        paragraphs: [
          "On a row of plain shopfronts, a door set back from the pavement creates a pocket of space deep enough for two people to stop. Someone closes an umbrella there. Someone else sets down a bag to find their keys. The pavement continues past them while the little recess holds a separate moment of the day.",
        ],
      },
      {
        heading: "Read the threshold",
        paragraphs: [
          "Stand on the public sidewalk and look for the small pieces that support those moments. The ceiling keeps rain off a hand searching for the lock. A short wall offers a place to lean. A light makes a step easy to see after dark. When a door swings inward, the sheltered space stays useful even while someone is coming out.",
          "A front stoop uses more of the building’s edge. Its steps can serve as a place to sit and can give someone on the street a clear sense of where a home begins. A flush entry can make that distinction with a change in paving, a covered landing, or the turn of a low wall.",
        ],
      },
      {
        heading: "Look for the gap beside the door",
        paragraphs: [
          "An entrance does its best work when people have room for the whole sequence of arriving. Imagine someone approaching the handle, opening the door, and moving through it with a parcel or a stroller. Then look at what a bike rack, a planter, or the end of a queue does to that path. The details are easiest to read at the hours when people actually come and go.",
        ],
      },
      {
        heading: "Notice what gets left there",
        paragraphs: [
          "A door mat worn across one edge records a habitual turn. A folded chair suggests a place someone expects to return to. Those traces can tell you, from the sidewalk, whether the space outside the door feels like somewhere to spend a minute.",
        ],
      },
    ],
  },
  {
    slug: "a-field-notebook-for-familiar-streets",
    title: "A field notebook for familiar streets",
    description: "A simple way to record what changes on the same block over several visits.",
    date: "2026-11-06",
    topic: "Fieldwork",
    sections: [
      {
        paragraphs: [
          "A notebook for walking can be a single folded sheet. Give the top line to the date, the time, and a fixed point such as the corner of the library. Leave the rest of the page free for things you could see or hear. The block will look different when you return, even if the buildings stay the same.",
        ],
      },
      {
        heading: "Describe one thing plainly",
        paragraphs: [
          "Write down where it is and what it is doing. A sentence like ‘the library ramp was in shade at noon’ gives you something to compare on another visit. If you draw, sketch the position of the shade relative to the curb and the entrance. A few spare lines can be enough to find your bearings again.",
        ],
      },
      {
        heading: "Give questions their own line",
        paragraphs: [
          "A stack of boxes near a shop may belong to a delivery or be waiting for collection. Write down the boxes, then put your question on a separate line. On the next walk, a label or a person taking the boxes inside could explain what you saw. Keeping the question distinct lets you revise your reading of the street without losing the original detail.",
        ],
      },
      {
        heading: "Keep the old pages",
        paragraphs: [
          "After a few visits, read the pages together. Check which observations repeat and which depend on the hour or the weather. Pay attention to a detail you stopped recording, too. You might have grown used to a piece of temporary fencing just before it came down. Give your next visit one question from those pages and leave space for the block to surprise you again.",
        ],
      },
    ],
  },
  {
    slug: "a-walk-after-the-rain",
    title: "A walk after the rain",
    description: "Follow the edges of puddles and awnings to see how a street handles wet weather.",
    date: "2026-10-30",
    topic: "Walks",
    sections: [
      {
        paragraphs: [
          "Just after a shower, the fine streaks in a pavement show where water is still moving. Drops gather under an awning after the sky has brightened. At the curb, a leaf catches on the rim of a drain while the water slips through. A short walk at this moment can show how the materials and small slopes of a familiar street fit together.",
        ],
      },
      {
        heading: "Start under cover",
        paragraphs: [
          "From a public arcade or a broad overhang, look for the line where the dripping lands. On one building, the water falls clear of the sidewalk. Beside it, a short canopy sends drops precisely where someone waits to reach the door. You can usually see where the rain hits by looking at the first handful of wet marks under the edge.",
        ],
      },
      {
        heading: "Follow the dry edges",
        paragraphs: [
          "Where a puddle crosses the route, take the dry part of the sidewalk and look for the point where the water begins to collect. It might be a dip near a patched slab or the low end of a driveway. A shallow puddle at a curb ramp is worth noticing. It can send people around the corner for another crossing, even when everyone else steps over it.",
        ],
      },
      {
        heading: "Come back on a dry day",
        paragraphs: [
          "The next time the pavement is dry, see if you can reconstruct those edges. Look for a fan of grit, a streak below a drainpipe, or a little more green along one seam. In good weather they blend into the block. Once you’ve seen where the water goes, the street keeps a record of rain long after the puddles leave.",
        ],
      },
    ],
  },
  {
    slug: "what-a-bench-can-tell-you",
    title: "What a bench can tell you",
    description: "Take a seat to see how shade, orientation, and room for company change an ordinary block.",
    date: "2026-10-23",
    topic: "Architecture",
    sections: [
      {
        paragraphs: [
          "Two benches can face the same square and offer entirely different afternoons. The bench along a wall gives a clear view of people coming and going. The one under a tree catches a shifting patch of shade and makes it easier to stay a while. Sitting down brings those differences into focus at the height where you actually meet them.",
        ],
      },
      {
        heading: "Look from the seat",
        paragraphs: [
          "See what is straight ahead and what you have to turn to find. A view of the crossing helps when you are waiting to meet someone. At a bus stop, it helps to see the arriving bus without leaning out over the sidewalk. A seat close to a quiet edge can give the square a place for reading or a conversation.",
        ],
      },
      {
        heading: "Make room at the end",
        paragraphs: [
          "Look at what sits immediately beside the bench. A clear, level space can fit a wheelchair user next to a friend or give someone room to park a stroller. A little space in front also helps people pass while someone is getting up. The position of the bench relative to a tree pit or a curb can decide whether that room is available.",
        ],
      },
      {
        heading: "Notice the time of day",
        paragraphs: [
          "A bench that seems well placed at breakfast may spend the afternoon in full sun. Pause by it later and look for the shadow line. A worn patch on the sheltered end or a seat polished by use can hint at where people settle when they have a choice. Those marks show how a familiar square changes over the course of a day.",
        ],
      },
    ],
  },
];
