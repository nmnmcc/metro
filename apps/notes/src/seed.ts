import type { Notebook, NotesData, NotePage, PageItem, PhotoName, Stroke } from "./model.js";
import { defaultSettings } from "./model.js";
import { noteFromHtml } from "./note-content.js";

function escape(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function p(content: string): string {
  return `<p>${content}</p>`;
}

function todo(label: string, done = false): string {
  return `<p><span data-marker="todo" aria-checked="${done}"></span>${escape(label)}</p>`;
}

function important(label: string): string {
  return `<p><span data-marker="important"></span>${escape(label)}</p>`;
}

function question(label: string): string {
  return `<p><span data-marker="question"></span>${escape(label)}</p>`;
}

function ul(...entries: string[]): string {
  return `<ul>${entries.map((entry) => `<li>${entry}</li>`).join("")}</ul>`;
}

function ol(...entries: string[]): string {
  return `<ol>${entries.map((entry) => `<li>${entry}</li>`).join("")}</ol>`;
}

function table(...rows: string[][]): string {
  const body = rows
    .map(
      (row, index) =>
        `<tr>${row.map((cell) => (index === 0 ? `<td><b>${cell}</b></td>` : `<td>${cell}</td>`)).join("")}</tr>`,
    )
    .join("");
  return `<table><tbody>${body}</tbody></table>`;
}

function mark(content: string, color = "#ffff00"): string {
  return `<span style="background-color: ${color};">${content}</span>`;
}

let counter = 0;

function text(x: number, y: number, width: number, ...html: string[]): PageItem {
  counter += 1;
  return { id: `seed-text-${counter}`, kind: "text", x, y, width, content: noteFromHtml(html.join("")) };
}

function picture(x: number, y: number, width: number, name: PhotoName): PageItem {
  counter += 1;
  return { id: `seed-picture-${counter}`, kind: "picture", x, y, width, photo: name };
}

function ink(color: string, width: number, points: number[], highlighter = false): Stroke {
  counter += 1;
  return { id: `seed-ink-${counter}`, color, width, highlighter, points };
}

function at(day: number, hour: number, minute: number): number {
  return new Date(2026, 10, day, hour, minute).getTime();
}

interface PageSeed {
  readonly id: string;
  readonly title: string;
  readonly created: number;
  readonly subpage?: boolean;
  readonly items: PageItem[];
  readonly ink?: Stroke[];
}

function page({ id, title, created, subpage = false, items, ink: strokes = [] }: PageSeed): NotePage {
  return { id, title, created, subpage, pinned: false, items, ink: strokes };
}

function wave(x: number, y: number, length: number, step = 14, height = 6): number[] {
  const points: number[] = [];
  for (let offset = 0; offset <= length; offset += step) {
    points.push(x + offset, y + (Math.round(offset / step) % 2 === 0 ? 0 : height));
  }
  return points;
}

function circle(cx: number, cy: number, rx: number, ry: number): number[] {
  const points: number[] = [];
  for (let step = 0; step <= 36; step += 1) {
    const angle = (step / 36) * Math.PI * 2 + 0.3;
    points.push(Math.round(cx + Math.cos(angle) * rx), Math.round(cy + Math.sin(angle) * ry));
  }
  return points;
}

const personal: Notebook = {
  id: "personal",
  name: "Personal",
  color: "#80397b",
  sections: [
    {
      id: "home",
      name: "Home",
      color: "#8aa8e4",
      pages: [
        page({
          id: "kitchen-refresh",
          title: "Kitchen refresh",
          created: at(24, 19, 42),
          items: [
            text(
              0,
              0,
              420,
              p("Goal: brighter worktop, more drawer space, keep the old oak table."),
              important("Measure the alcove again before ordering the shelves."),
              todo("Ask two joiners for quotes", true),
              todo("Pick the worktop sample"),
              todo("Book the electrician for the new sockets"),
            ),
            text(
              0,
              230,
              440,
              table(
                ["Quote", "Price", "Weeks"],
                ["Harbour Joinery", "£2,150", "3"],
                ["Fenwick & Daughters", "£1,980", "5"],
                ["Self-build kit", "£940", "—"],
              ),
            ),
            picture(470, 0, 220, "interior"),
            text(
              470,
              350,
              300,
              p("<i>Like this:</i> pale wood, open shelves, a single long handle on every drawer."),
              question("Would a tall plant survive by the north window?"),
            ),
          ],
          ink: [ink("#d42020", 3, circle(580, 150, 135, 70))],
        }),
        page({
          id: "paint-colours",
          title: "Paint colours",
          created: at(24, 20, 5),
          subpage: true,
          items: [
            text(
              0,
              0,
              380,
              p("Samples on the wall by the window, checked morning and evening."),
              ul(
                `Warm chalk — ${mark("favourite so far")}`,
                "Sea mist — too cold after 4 pm",
                "Oat milk — nice on the ceiling",
                "Clay pot — accent for the back wall only",
              ),
            ),
            text(
              440,
              0,
              260,
              p("<b>Finish:</b> eggshell on walls, matt on the ceiling."),
              p("Two coats plus primer on the new plaster."),
            ),
          ],
        }),
        page({
          id: "groceries",
          title: "Groceries for the week",
          created: at(27, 8, 15),
          items: [
            text(
              0,
              0,
              300,
              p("<b>Market</b>"),
              todo("Leeks, carrots, a bunch of parsley", true),
              todo("Six eggs"),
              todo("Sourdough from the stall by the fountain"),
              todo("Apples for the loaf"),
            ),
            text(
              360,
              0,
              300,
              p("<b>Shop</b>"),
              todo("Oats", true),
              todo("Tinned tomatoes ×3"),
              todo("Chickpeas ×2"),
              todo("Washing-up liquid"),
            ),
            text(0, 230, 520, question("Do we still have saffron for the risotto on Thursday?")),
          ],
        }),
        page({
          id: "garden-plan",
          title: "Garden plan",
          created: at(18, 11, 30),
          items: [
            picture(0, 0, 260, "flowers"),
            text(
              300,
              0,
              380,
              p("Spring beds along the south fence."),
              ol(
                "Clear the ivy before February",
                "Dig in two bags of compost",
                "Plant bulbs in clusters of seven",
                "Mulch after the first shoots",
              ),
              p(`Keep the ${mark("lavender", "#00ffff")} — the bees love it.`),
            ),
            text(300, 230, 380, p("Sketch of the beds below. Tomatoes go where the sun lasts longest.")),
          ],
          ink: [
            ink("#118040", 3, [300, 300, 640, 300, 640, 420, 300, 420, 300, 300]),
            ink("#118040", 2, [420, 300, 420, 420]),
            ink("#118040", 2, [530, 300, 530, 420]),
            ink("#e8730c", 2, circle(360, 360, 22, 22)),
            ink("#e8730c", 2, circle(585, 360, 22, 22)),
          ],
        }),
      ],
    },
    {
      id: "travel",
      name: "Travel",
      color: "#f6b078",
      pages: [
        page({
          id: "coast-weekend",
          title: "Coast weekend",
          created: at(12, 21, 3),
          items: [
            text(
              0,
              0,
              400,
              p("<b>Friday</b> — late train, arrive by ten, keys under the blue pot."),
              p(
                "<b>Saturday</b> — cliff path to the lighthouse (about 11 km), lunch at the harbour, swim if it's calm.",
              ),
              p("<b>Sunday</b> — market in the morning, slow lunch, 4:40 pm train home."),
              important("Book seats on the return train this week."),
            ),
            picture(450, 0, 340, "coast"),
            text(450, 250, 340, p("Tide tables: low water around 2 pm on Saturday — the rock pools are worth it.")),
          ],
          ink: [ink("#ffd400", 14, wave(0, 64, 260, 20, 0), true)],
        }),
        page({
          id: "packing",
          title: "Packing list",
          created: at(12, 21, 40),
          subpage: true,
          items: [
            text(
              0,
              0,
              280,
              p("<b>Clothes</b>"),
              todo("Rain jacket", true),
              todo("Walking shoes", true),
              todo("Swimsuit and towel"),
              todo("Warm layer for the evenings"),
            ),
            text(
              330,
              0,
              280,
              p("<b>Other</b>"),
              todo("Charger and cable"),
              todo("Water bottle", true),
              todo("Paperback for the train"),
              todo("Sun cream"),
            ),
          ],
        }),
        page({
          id: "mountain-hut",
          title: "Mountain hut trip",
          created: at(4, 18, 20),
          items: [
            picture(0, 0, 300, "mountain"),
            text(
              340,
              0,
              420,
              table(
                ["Stage", "Distance", "Climb"],
                ["Valley to lake", "6 km", "420 m"],
                ["Lake to hut", "4 km", "610 m"],
                ["Hut to summit", "3 km", "380 m"],
              ),
              p("Start before 8 am. Storms build after lunch in August."),
            ),
            text(
              340,
              220,
              420,
              question("Do the huts take cards, or should we bring cash?"),
              todo("Reserve two bunks for the 14th"),
            ),
          ],
        }),
        page({
          id: "gear",
          title: "Gear to borrow",
          created: at(4, 18, 52),
          subpage: true,
          items: [
            text(
              0,
              0,
              380,
              ul(
                "Poles from Sam",
                "Head torch — check batteries",
                "Small stove and one gas canister",
                "Map of the eastern valleys",
              ),
            ),
          ],
        }),
      ],
    },
    {
      id: "reading",
      name: "Reading",
      color: "#91baae",
      pages: [
        page({
          id: "winter-reading",
          title: "Winter reading",
          created: at(2, 22, 10),
          items: [
            text(
              0,
              0,
              440,
              p("A pile for the long evenings, mixing old favourites and new picks from the library."),
              todo("The novel about the lighthouse keeper's daughter", true),
              todo("A short history of salt"),
              todo("The collection of essays on walking"),
              todo("Something funny for January"),
            ),
            text(500, 0, 300, p("<b>Library returns</b>"), p("Due 9 December — renew online if not finished.")),
          ],
        }),
        page({
          id: "lines",
          title: "Lines worth keeping",
          created: at(9, 7, 55),
          items: [
            text(
              0,
              0,
              460,
              p("<i>“A tidy desk is just a drawer you haven't opened yet.”</i>"),
              p("— overheard at the bakery, Tuesday"),
            ),
            text(
              0,
              140,
              460,
              p("<i>“Start with the paragraph you can't stop thinking about.”</i>"),
              p("— note to self after the writing workshop"),
            ),
          ],
        }),
        page({
          id: "book-club",
          title: "Book club — November",
          created: at(20, 20, 30),
          items: [
            text(
              0,
              0,
              480,
              p("<b>Talking points</b>"),
              ul("Why does the narrator never name the town?", "The river as a clock", "Was the ending earned?"),
              p("Next host: Amira. Bring something with cardamom."),
            ),
          ],
        }),
      ],
    },
  ],
};

const work: Notebook = {
  id: "work",
  name: "Work",
  color: "#2b579a",
  sections: [
    {
      id: "meetings",
      name: "Meetings",
      color: "#b49ede",
      pages: [
        page({
          id: "standup",
          title: "Monday stand-up",
          created: at(23, 9, 30),
          items: [
            text(
              0,
              0,
              360,
              p("<b>Yesterday</b>"),
              ul("Finished the onboarding copy", "Reviewed the map colours with Lena"),
              p("<b>Today</b>"),
              ul("Draft the launch email", "Pair with Tom on the search filters"),
            ),
            text(
              420,
              0,
              340,
              important("Release branch freezes Thursday at noon."),
              todo("Send the release notes draft to Mei"),
            ),
          ],
        }),
        page({
          id: "design-review",
          title: "Design review: Atlas",
          created: at(19, 14, 0),
          items: [
            text(
              0,
              0,
              460,
              p("Attendees: Lena, Tom, Mei, Jonas"),
              p("<b>Decisions</b>"),
              ol(
                "Keep the map full-bleed on the home screen",
                "Move filters into the bottom bar",
                "Drop the onboarding carousel",
              ),
              p("<b>Open questions</b>"),
              question("Do we need an offline mode for the first release?"),
            ),
            picture(520, 0, 280, "architecture"),
          ],
          ink: [ink("#1f5fbf", 3, [520, 200, 560, 230, 640, 170])],
        }),
        page({
          id: "one-on-one",
          title: "1:1 with Priya",
          created: at(16, 16, 15),
          items: [
            text(
              0,
              0,
              440,
              p("Growth goals for next quarter:"),
              ul(
                "Lead one research round end to end",
                "Mentor the two new designers",
                "Give a talk at the spring meetup",
              ),
              todo("Share the conference list"),
            ),
          ],
        }),
      ],
    },
    {
      id: "projects",
      name: "Projects",
      color: "#ffd869",
      pages: [
        page({
          id: "atlas-launch",
          title: "Atlas launch plan",
          created: at(10, 10, 45),
          items: [
            text(
              0,
              0,
              560,
              table(
                ["Week", "Milestone", "Owner"],
                ["48", "Feature freeze", "Tom"],
                ["49", "Beta with 200 users", "Lena"],
                ["50", "Store listing and screenshots", "Mei"],
                ["51", "Launch", "Everyone"],
              ),
            ),
            text(
              0,
              200,
              560,
              important("Accessibility pass must be done before the beta."),
              todo("Book the usability lab for week 49"),
              todo("Write the help centre articles"),
            ),
            picture(600, 0, 240, "city"),
          ],
        }),
        page({
          id: "risks",
          title: "Risks",
          created: at(10, 11, 20),
          subpage: true,
          items: [
            text(
              0,
              0,
              480,
              table(
                ["Risk", "Plan"],
                ["Map tiles slow on old phones", "Lower detail below 2 GB of memory"],
                ["Translations late", "Ship English and Spanish first"],
                ["Store review takes longer", "Submit a week early"],
              ),
            ),
          ],
        }),
        page({
          id: "interviews",
          title: "Research interviews",
          created: at(6, 15, 5),
          items: [
            text(
              0,
              0,
              380,
              p("<b>Participant 3</b> — commutes by bike, plans routes the night before."),
              p(`Quote: ${mark("“I want to know where the hills are before I leave.”")}`),
            ),
            text(
              440,
              0,
              340,
              p("<b>Patterns so far</b>"),
              ul(
                "Elevation matters more than distance",
                "People screenshot routes to use offline",
                "Night mode is used all day",
              ),
            ),
          ],
        }),
      ],
    },
    {
      id: "ideas",
      name: "Ideas",
      color: "#86cbd6",
      pages: [
        page({
          id: "workshops",
          title: "Workshop formats",
          created: at(1, 13, 0),
          items: [
            text(
              0,
              0,
              420,
              ul(
                "Silent sketching, then share",
                "Crazy eights for the empty states",
                "Walk-through of a real support ticket",
              ),
              question("Can we run one remotely without losing the energy?"),
            ),
          ],
        }),
        page({
          id: "newsletter",
          title: "Newsletter names",
          created: at(3, 17, 25),
          items: [
            text(0, 0, 320, ol("The Margin", "Field Notes", "Small Print", "Weekly Atlas"), p("Vote closes Friday.")),
          ],
          ink: [ink("#d42020", 2, circle(96, 50, 70, 16))],
        }),
      ],
    },
  ],
};

const recipes: Notebook = {
  id: "recipes",
  name: "Recipes",
  color: "#217346",
  sections: [
    {
      id: "weeknight",
      name: "Weeknight",
      color: "#f69b9b",
      pages: [
        page({
          id: "chickpea-bowls",
          title: "Lemon chickpea bowls",
          created: at(21, 18, 10),
          items: [
            text(
              0,
              0,
              300,
              p("<b>Serves 2 · 30 min</b>"),
              ul("1 tin chickpeas", "1 sweet potato", "Yogurt, lemon, garlic", "Parsley and toasted seeds"),
            ),
            text(
              340,
              0,
              420,
              ol(
                "Roast the cubed sweet potato at 220 °C for 15 minutes.",
                "Add the drained chickpeas with oil and paprika; roast 10 minutes more.",
                "Stir lemon and grated garlic into the yogurt.",
                "Pile into bowls and finish with herbs and seeds.",
              ),
            ),
          ],
        }),
        page({
          id: "miso-soup",
          title: "Miso noodle soup",
          created: at(14, 19, 0),
          items: [
            text(
              0,
              0,
              440,
              p("Quick broth: stock, a spoon of white miso, ginger, a splash of soy."),
              p("Add noodles, greens and a soft egg."),
              important("Don't boil the miso — stir it in at the end."),
            ),
          ],
        }),
        page({
          id: "sheet-pan",
          title: "Sheet-pan vegetables",
          created: at(7, 18, 45),
          items: [
            text(
              0,
              0,
              400,
              p("Whatever is in the drawer, cut to the same size."),
              p("Oil, salt, 220 °C, 35 minutes, turn once."),
              p("Finish with feta and a squeeze of lemon."),
            ),
          ],
        }),
      ],
    },
    {
      id: "baking",
      name: "Baking",
      color: "#c3cf8a",
      pages: [
        page({
          id: "sourdough",
          title: "Sourdough schedule",
          created: at(8, 9, 0),
          items: [
            text(
              0,
              0,
              440,
              table(
                ["Time", "Step"],
                ["9:00", "Feed the starter"],
                ["13:00", "Mix and rest"],
                ["13:30–16:00", "Four sets of folds"],
                ["16:00", "Shape, then fridge overnight"],
                ["8:00", "Bake at 250 °C"],
              ),
            ),
            picture(500, 0, 260, "sunrise"),
          ],
        }),
        page({
          id: "apple-loaf",
          title: "Oat and apple loaf",
          created: at(26, 15, 30),
          items: [
            text(
              0,
              0,
              400,
              ul("2 grated apples", "150 g oats", "100 g flour", "2 eggs", "Cinnamon"),
              p("180 °C for 50 minutes. Cool in the tin."),
            ),
          ],
        }),
      ],
    },
  ],
};

export function seedData(): NotesData {
  return {
    notebooks: [personal, work, recipes],
    recent: ["kitchen-refresh", "groceries", "atlas-launch", "chickpea-bowls", "coast-weekend"],
    pageId: "kitchen-refresh",
    settings: defaultSettings,
  };
}
