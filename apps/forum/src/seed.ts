import type { Account, AccountId, Attachment, Block, Category, FolderId, Message, Person, Priority } from "./model.js";

const me: Person = { name: "Ava Lindqvist", address: "ava.lindqvist@lumen.example" };
const meAtWork: Person = { name: "Ava Lindqvist", address: "ava@harborstudio.example" };

export const people = {
  mira: { name: "Mira Okafor", address: "mira.okafor@lumen.example" },
  jonas: { name: "Jonas Berg", address: "jonas.berg@fernpost.example" },
  dad: { name: "Lars Lindqvist", address: "lars.lindqvist@fernpost.example" },
  noor: { name: "Noor Haddad", address: "noor@quillbox.example" },
  felix: { name: "Felix Navarro", address: "felix.navarro@lumen.example" },
  hana: { name: "Hana Sato", address: "hana.sato@quillbox.example" },
  priya: { name: "Priya Raman", address: "priya.raman@fernpost.example" },
  theo: { name: "Theo Marchetti", address: "theo@harborstudio.example" },
  ines: { name: "Inés Vidal", address: "ines@harborstudio.example" },
  kofi: { name: "Kofi Mensah", address: "kofi@harborstudio.example" },
  rosa: { name: "Rosa Lindgren", address: "rosa.lindgren@cobaltworks.example" },
  dmitri: { name: "Dmitri Volkov", address: "d.volkov@saltmarsh.example" },
  amelie: { name: "Amélie Durand", address: "amelie@harborstudio.example" },
  sam: { name: "Sam Whitfield", address: "sam.whitfield@cobaltworks.example" },
} satisfies Record<string, Person>;

const senders = {
  trailhead: { name: "Trailhead Weekly", address: "letters@trailhead.example" },
  pantry: { name: "Green Pantry", address: "hello@greenpantry.example" },
  railway: { name: "Coastline Rail", address: "tickets@coastlinerail.example" },
  library: { name: "Elm Street Library", address: "notices@elmlibrary.example" },
  circle: { name: "Circle", address: "notify@circle.example" },
  pinboard: { name: "Pinpoint", address: "updates@pinpoint.example" },
  stride: { name: "Stride Running Club", address: "club@stride.example" },
  bank: { name: "Meridian Bank", address: "statements@meridianbank.example" },
  cinema: { name: "Lantern Cinema", address: "box-office@lanterncinema.example" },
  design: { name: "Grid & Type Digest", address: "digest@gridandtype.example" },
  linkup: { name: "Linkup", address: "notifications@linkup.example" },
  tracker: { name: "Taskboard", address: "noreply@taskboard.example" },
  calendar: { name: "Harbor Studio Calendar", address: "calendar@harborstudio.example" },
  prize: { name: "Prize Center", address: "winner@claim-now.example" },
  pharmacy: { name: "Cheap Meds Online", address: "deals@meds-direct.example" },
} satisfies Record<string, Person>;

export const contacts: readonly Person[] = [...Object.values(people), me, meAtWork];

export const accounts: readonly Account[] = [
  {
    id: "lumen",
    name: "Lumen",
    owner: me,
    favorites: [people.mira.address, people.jonas.address, people.dad.address],
    folders: ["Receipts", "Travel"],
  },
  {
    id: "harbor",
    name: "Harbor Studio",
    owner: meAtWork,
    favorites: [people.theo.address, people.ines.address],
    folders: ["Clients", "Projects"],
  },
];

export function accountById(id: AccountId): Account {
  const account = accounts.find((item) => item.id === id);
  if (!account) throw new Error(`Unknown account ${id}`);
  return account;
}

const p = (...content: (string | { text: string; bold?: boolean; italic?: boolean; href?: string })[]): Block => ({
  type: "p",
  content,
});

let attachmentCount = 0;
function file(name: string, size: number, kind: Attachment["kind"], photo?: Attachment["photo"]): Attachment {
  attachmentCount += 1;
  return { id: `att-${attachmentCount}`, name, size, kind, ...(photo ? { photo } : {}) };
}

interface Seed {
  id: string;
  account?: AccountId;
  folder?: FolderId;
  from: Person;
  to?: Person[];
  cc?: Person[];
  subject: string;
  body: Block[];
  /** Minutes before the moment the mailbox was first opened. */
  ago: number;
  read?: boolean;
  flagged?: boolean;
  priority?: Priority;
  category?: Category;
  attachments?: Attachment[];
}

const hour = 60;
const day = 24 * hour;

const seeds: Seed[] = [
  // Lumen inbox
  {
    id: "l-cabin",
    from: people.mira,
    cc: [people.jonas],
    subject: "Cabin weekend: final plan",
    ago: 12,
    flagged: true,
    attachments: [file("Cabin map.png", 842_120, "image", "forest"), file("Packing list.docx", 24_576, "document")],
    body: [
      p("Hi Ava,"),
      p(
        "The cabin is booked from Friday afternoon until Sunday at noon. The owner says the road is clear now, but we should still bring chains just in case the weather turns.",
      ),
      p(
        "Jonas will drive the first car and pick you up at 4. I attached the map from the owner and a packing list. Could you bring the board games and the big thermos? I'll handle groceries for Friday dinner and Saturday breakfast.",
      ),
      p("One more thing: the sauna needs about an hour to heat up, so whoever arrives first gets that job."),
      p("See you Friday!"),
      p("Mira"),
    ],
  },
  {
    id: "l-trailhead-48",
    from: senders.trailhead,
    subject: "Five quiet trails for the first snow",
    ago: 47,
    category: "newsletter",
    body: [
      { type: "image", photo: "mountain", alt: "A hiker on a ridge at sunset", remote: true },
      { type: "heading", text: "Five quiet trails for the first snow" },
      p(
        "The crowds thin out once the temperature drops, and the light gets better. This week we picked five routes that stay walkable after a light snowfall, each under three hours and each with a warm place to stop on the way back.",
      ),
      p(
        { text: "Birch Hollow Loop", bold: true },
        " — 7 km, gentle climbs and a frozen lake at the halfway point. The parking lot is plowed every morning by 8.",
      ),
      p(
        { text: "Ridgeback Trail", bold: true },
        " — 11 km, steeper, with a view over three valleys. Bring spikes for the north side.",
      ),
      { type: "image", photo: "forest", alt: "Misty evergreen forest", remote: true },
      p(
        { text: "Old Mill Path", bold: true },
        " — 5 km along the river. Perfect for a slow Sunday and a stop at the bakery at the trailhead.",
      ),
      { type: "action", text: "Read the full guide", href: "https://trailhead.example/first-snow" },
      p({ text: "You're receiving this because you subscribed to Trailhead Weekly.", italic: true }),
    ],
  },
  {
    id: "l-dad-photos",
    from: people.dad,
    subject: "Photos from the coast",
    ago: 2 * hour + 5,
    attachments: [
      file("Coast_01.jpg", 2_310_144, "image", "coast"),
      file("Coast_02.jpg", 1_980_220, "image", "ocean"),
      file("Sunrise.jpg", 2_604_002, "image", "sunrise"),
    ],
    body: [
      p("Hi sweetheart,"),
      p(
        "Your mother and I finally made it out to the coast last week. The weather was kind to us — cold, but bright every morning. I got up early on Tuesday for the sunrise and it was worth every minute of lost sleep.",
      ),
      p("Here are a few of my favorites. Let me know which one you'd like printed for your hallway."),
      p("Love,"),
      p("Dad"),
    ],
  },
  {
    id: "l-circle-1",
    from: senders.circle,
    subject: "Jonas Berg mentioned you in a comment",
    ago: 3 * hour + 30,
    category: "social",
    body: [
      p({ text: "Jonas Berg", bold: true }, " mentioned you in a comment on Mira Okafor's photo:"),
      {
        type: "quote",
        header: "Jonas Berg",
        blocks: [p("Ava, this is the spot I was telling you about. We have to go back in spring!")],
      },
      { type: "action", text: "View comment", href: "https://circle.example/c/88213" },
      p({ text: "Circle · Manage which emails you receive in your notification settings.", italic: true }),
    ],
  },
  {
    id: "l-pantry",
    from: senders.pantry,
    subject: "Your box for Thursday is ready to customize",
    ago: 5 * hour,
    category: "newsletter",
    read: true,
    body: [
      { type: "image", photo: "flowers", alt: "Fresh flowers on a table", remote: true },
      { type: "heading", text: "Thursday's box is open" },
      p(
        "This week's farm picks: roasted squash soup with sage, a winter citrus salad and a slow-baked lentil pie. You still have until Monday at midnight to swap a recipe or skip the week.",
      ),
      { type: "action", text: "Customize my box", href: "https://greenpantry.example/box" },
    ],
  },
  {
    id: "l-noor-book",
    from: people.noor,
    subject: "Re: Book club in December",
    ago: 7 * hour + 12,
    read: true,
    body: [
      p("Ava — perfect, the 14th works for everyone except Priya, who will join by video."),
      p(
        "I'll host this time. We're reading The Lighthouse Keeper's Almanac; it's short, so there's no excuse. Bring something sweet if you can, and I'll make the mulled cider.",
      ),
      p("Noor"),
      {
        type: "quote",
        header: "On Tuesday, Ava Lindqvist wrote:",
        blocks: [p("Could we move book club to the 14th? The 7th clashes with my sister's recital.")],
      },
    ],
  },
  {
    id: "l-railway",
    from: senders.railway,
    subject: "Your e-ticket: Harbor Central to Northfield, Fri 29 Nov",
    ago: 9 * hour,
    read: true,
    attachments: [file("E-ticket 4F2K91.pdf", 118_442, "pdf")],
    body: [
      p("Thank you for traveling with Coastline Rail."),
      p({ text: "Booking reference: 4F2K91", bold: true }),
      p(
        "Friday, departing Harbor Central 16:42, arriving Northfield 18:55. Coach C, seat 41 (window, forward-facing).",
      ),
      p(
        "Show the attached ticket on your phone or print it. Your seat reservation is held until two minutes before departure.",
      ),
    ],
  },
  {
    id: "l-felix",
    from: people.felix,
    subject: "Borrowing your tent?",
    ago: 1 * day + 2 * hour,
    body: [
      p("Hey Ava,"),
      p(
        "Long shot, but could I borrow your two-person tent the weekend after next? Hana and I want to try the lake campsite before it closes for winter. I promise to return it dry this time.",
      ),
      p("Felix"),
    ],
  },
  {
    id: "l-library",
    from: senders.library,
    subject: "2 items are due in 3 days",
    ago: 1 * day + 6 * hour,
    read: true,
    body: [
      p("Hello Ava Lindqvist,"),
      p("The following items are due on Monday:"),
      p("• A Field Guide to Winter Birds"),
      p("• Typography for Small Screens"),
      p("You can renew each item twice online, unless another reader has placed a hold."),
      { type: "action", text: "Renew items", href: "https://elmlibrary.example/account" },
    ],
  },
  {
    id: "l-pinpoint",
    from: senders.pinboard,
    subject: "New pins in Cabin interiors you might like",
    ago: 1 * day + 9 * hour,
    category: "social",
    read: true,
    body: [
      { type: "image", photo: "interior", alt: "A modern living room with warm wood", remote: true },
      p("Based on your board Cabin interiors, here are 12 new ideas picked for you."),
      { type: "action", text: "See more ideas", href: "https://pinpoint.example/boards" },
    ],
  },
  {
    id: "l-jonas-music",
    from: people.jonas,
    subject: "That record you asked about",
    ago: 2 * day + 1 * hour,
    flagged: true,
    attachments: [file("Side A - track 3.m4a", 6_220_800, "audio")],
    body: [
      p("Found it! It was in the box under the stairs, sleeve a bit worn but the vinyl is clean."),
      p("I recorded the track you were humming so you can check it's the right one before I bring it to the cabin."),
      p("— J"),
    ],
  },
  {
    id: "l-stride",
    from: senders.stride,
    subject: "Saturday long run: route change",
    ago: 2 * day + 5 * hour,
    category: "newsletter",
    read: true,
    body: [
      p("Hi runners,"),
      p(
        "Because of the bridge works, Saturday's long run will start from the boathouse instead of the park gate. Same time, 8:00. Pace groups at 5:00, 5:30 and 6:15 per km.",
      ),
      p("Hot chocolate after, on the club as usual."),
    ],
  },
  {
    id: "l-bank",
    from: senders.bank,
    subject: "Your November statement is ready",
    ago: 3 * day,
    read: true,
    body: [
      p("Your statement for the account ending 4471 is now available in online banking."),
      p("For your security, we never attach statements to email and never ask for your password."),
    ],
  },
  {
    id: "l-priya",
    from: people.priya,
    subject: "Recipe you asked for 🍋",
    ago: 3 * day + 4 * hour,
    read: true,
    body: [
      p("Ava! Here it is — my grandmother's lemon and cardamom cake. Don't skip the syrup."),
      p(
        { text: "Cake: ", bold: true },
        "200 g butter, 200 g sugar, 4 eggs, 200 g flour, 2 tsp baking powder, zest of 2 lemons, 1 tsp ground cardamom.",
      ),
      p(
        { text: "Syrup: ", bold: true },
        "juice of 2 lemons and 100 g sugar, warmed until clear. Pour over while the cake is hot.",
      ),
      p("Bake at 175 °C for about 45 minutes. Tell me how it turns out!"),
      p("Priya"),
    ],
  },
  {
    id: "l-cinema",
    from: senders.cinema,
    subject: "This week at the Lantern: silent film night",
    ago: 4 * day + 2 * hour,
    category: "newsletter",
    read: true,
    body: [
      { type: "image", photo: "night", alt: "A city at night from above", remote: true },
      p(
        "Live piano, a restored print, and the best popcorn in town. Thursday at 20:00. Members get two tickets for the price of one.",
      ),
      { type: "action", text: "Book seats", href: "https://lanterncinema.example/silent" },
    ],
  },
  {
    id: "l-circle-2",
    from: senders.circle,
    subject: "Hana Sato and 3 others posted new photos",
    ago: 4 * day + 8 * hour,
    category: "social",
    read: true,
    body: [
      p("See what your friends have been up to this week."),
      { type: "action", text: "Open Circle", href: "https://circle.example" },
    ],
  },
  {
    id: "l-hana",
    from: people.hana,
    subject: "Birthday dinner on the 6th",
    ago: 5 * day,
    read: true,
    body: [
      p("Hi all,"),
      p(
        "I booked the long table at Saltmarsh for 7:30 on the 6th. It's a set menu, so let me know about any allergies by Wednesday.",
      ),
      p("No gifts please — just come hungry."),
      p("Hana"),
    ],
  },
  {
    id: "l-mira-old",
    from: people.mira,
    subject: "Re: Plant swap",
    ago: 6 * day + 3 * hour,
    read: true,
    body: [
      p("I'll take the pothos cuttings if they're still going! I can bring the fern in exchange."),
      {
        type: "quote",
        header: "On Friday, Ava Lindqvist wrote:",
        blocks: [p("Anyone want pothos cuttings? I have far too many.")],
      },
    ],
  },
  {
    id: "l-dad-old",
    from: people.dad,
    subject: "Christmas plans",
    ago: 9 * day,
    read: true,
    body: [
      p(
        "Your mother wants to know if you're coming on the 23rd or the 24th. Either is fine; we just need to know how many potatoes to peel.",
      ),
      p("Dad"),
    ],
  },
  // Lumen folders
  {
    id: "l-sent-1",
    folder: "sent",
    from: me,
    to: [people.noor],
    subject: "Book club in December",
    ago: 1 * day + 20 * hour,
    read: true,
    body: [p("Could we move book club to the 14th? The 7th clashes with my sister's recital."), p("Ava")],
  },
  {
    id: "l-sent-2",
    folder: "sent",
    from: me,
    to: [people.mira, people.jonas],
    subject: "Cabin ideas",
    ago: 8 * day,
    read: true,
    body: [p("What about the lake cabin we saw in the spring? It has a sauna and sleeps six."), p("Ava")],
  },
  {
    id: "l-draft-1",
    folder: "drafts",
    from: me,
    to: [people.felix],
    subject: "Re: Borrowing your tent?",
    ago: 20 * hour,
    read: true,
    body: [p("Of course! It's in the hall closet. Just remember the poles are in a separate bag")],
  },
  {
    id: "l-receipt-1",
    folder: "folder:Receipts",
    from: senders.pantry,
    subject: "Receipt for your order #20418",
    ago: 12 * day,
    read: true,
    body: [p("Thanks for your order. Total charged: 54.90."), p("Your box was delivered on Thursday.")],
  },
  {
    id: "l-travel-1",
    folder: "folder:Travel",
    from: senders.railway,
    subject: "Your e-ticket: Northfield to Harbor Central, Sun 1 Dec",
    ago: 10 * day,
    read: true,
    attachments: [file("E-ticket 9KD2LQ.pdf", 117_204, "pdf")],
    body: [
      p({ text: "Booking reference: 9KD2LQ", bold: true }),
      p("Sunday, departing Northfield 14:10, arriving Harbor Central 16:21."),
    ],
  },
  {
    id: "l-archive-1",
    folder: "archive",
    from: people.jonas,
    subject: "Spring trip photos",
    ago: 180 * day,
    read: true,
    attachments: [file("Lake.jpg", 3_102_334, "image", "rain")],
    body: [p("A few from the lake. The rainy one is my favorite.")],
  },
  {
    id: "l-junk-1",
    folder: "junk",
    from: senders.prize,
    subject: "CONGRATULATIONS!!! You have been selected",
    ago: 1 * day + 3 * hour,
    body: [p("Claim your prize today. Reply with your full name and bank details to receive your reward.")],
  },
  {
    id: "l-junk-2",
    folder: "junk",
    from: senders.pharmacy,
    subject: "Limited offer just for you",
    ago: 3 * day,
    body: [p("Lowest prices guaranteed. Click now.")],
  },
  {
    id: "l-deleted-1",
    folder: "deleted",
    from: senders.pinboard,
    subject: "We miss you! Come back to Pinpoint",
    ago: 14 * day,
    read: true,
    category: "social",
    body: [p("It's been a while. Here's what you missed.")],
  },
  // Harbor Studio inbox
  {
    id: "h-review",
    account: "harbor",
    from: people.theo,
    to: [meAtWork, people.ines],
    cc: [people.kofi],
    subject: "Design review moved to 2:30",
    ago: 25,
    priority: "high",
    body: [
      p("Hi both,"),
      p(
        "The client asked to push today's design review to 2:30, same room. Please bring the updated type ramp and the narrow layouts — they specifically asked about the 320 px view.",
      ),
      p("Kofi, can you set up the projector beforehand? The cable in that room is temperamental."),
      p("Thanks,"),
      p("Theo"),
    ],
  },
  {
    id: "h-ines-specs",
    account: "harbor",
    from: people.ines,
    subject: "Specs for the harbor festival poster",
    ago: 1 * hour + 40,
    flagged: true,
    attachments: [
      file("Festival poster v3.pdf", 4_520_000, "pdf"),
      file("Harbor at night.jpg", 1_750_400, "image", "night"),
      file("Color palette.xlsx", 31_200, "sheet"),
    ],
    body: [
      p("Ava,"),
      p(
        "Attached are the printer specs and the current draft. The printer needs 3 mm bleed on all sides and wants the file by Thursday noon. I'm happy with the layout; the headline still feels a little heavy to me — maybe try the light weight?",
      ),
      p("Inés"),
    ],
  },
  {
    id: "h-calendar",
    account: "harbor",
    from: senders.calendar,
    subject: "Invitation: Sprint planning, Mon 9:30–10:30",
    ago: 3 * hour,
    body: [
      p({ text: "Sprint planning", bold: true }),
      p("Monday 9:30–10:30 · Studio room 2"),
      p("Organizer: Kofi Mensah"),
      p("Agenda: review last sprint, pick up festival work, plan the mobile layouts."),
    ],
  },
  {
    id: "h-rosa",
    account: "harbor",
    folder: "inbox",
    from: people.rosa,
    subject: "Feedback on the onboarding screens",
    ago: 4 * hour + 15,
    body: [
      p("Hi Ava,"),
      p(
        "We tested the onboarding screens with eight people last week. The big headline and the generous spacing tested really well. Two people missed the Skip link on the second screen; could we try placing it at the bottom edge?",
      ),
      p("Full notes are in the attached deck."),
      p("Best,"),
      p("Rosa Lindgren · Cobalt Works"),
    ],
    attachments: [file("Onboarding test notes.pptx", 6_870_000, "slides")],
  },
  {
    id: "h-tracker-1",
    account: "harbor",
    from: senders.tracker,
    subject: "[Festival site] Kofi moved “Ticket page” to Review",
    ago: 6 * hour,
    category: "social",
    read: true,
    body: [
      p("Kofi Mensah moved Ticket page from In progress to Review."),
      { type: "action", text: "Open card", href: "https://taskboard.example/c/412" },
    ],
  },
  {
    id: "h-kofi",
    account: "harbor",
    from: people.kofi,
    subject: "Lunch?",
    ago: 22 * hour,
    read: true,
    body: [p("Noodle place at 12:30? Amélie is in too.")],
  },
  {
    id: "h-design-digest",
    account: "harbor",
    from: senders.design,
    subject: "Issue 112: Grids that breathe",
    ago: 1 * day + 4 * hour,
    category: "newsletter",
    body: [
      { type: "image", photo: "architecture", alt: "Close-up of concrete steps", remote: true },
      { type: "heading", text: "Grids that breathe" },
      p(
        "This week: why a 20 px grid still works on every screen, how to set a baseline for big headlines, and five layouts that let content lead.",
      ),
      { type: "action", text: "Read issue 112", href: "https://gridandtype.example/112" },
    ],
  },
  {
    id: "h-dmitri",
    account: "harbor",
    from: people.dmitri,
    subject: "Invoice HS-2291",
    ago: 2 * day + 2 * hour,
    read: true,
    attachments: [file("Invoice HS-2291.pdf", 88_100, "pdf")],
    body: [
      p("Hello,"),
      p("Please find attached the invoice for the menu design. Payment within 30 days, as agreed."),
      p("Kind regards,"),
      p("Dmitri Volkov · Saltmarsh"),
    ],
  },
  {
    id: "h-linkup",
    account: "harbor",
    from: senders.linkup,
    subject: "Sam Whitfield wants to connect",
    ago: 2 * day + 9 * hour,
    category: "social",
    read: true,
    body: [
      p("Sam Whitfield, Product lead at Cobalt Works, wants to add you to their network."),
      { type: "action", text: "Accept", href: "https://linkup.example/i/221" },
    ],
  },
  {
    id: "h-amelie",
    account: "harbor",
    from: people.amelie,
    subject: "Studio photos are in",
    ago: 3 * day + 1 * hour,
    read: true,
    attachments: [
      file("Studio_wide.jpg", 2_880_000, "image", "studio"),
      file("Studio_detail.jpg", 2_120_000, "image", "record"),
    ],
    body: [p("The photographer sent the first selects. I think the wide one is the cover.")],
  },
  {
    id: "h-theo-old",
    account: "harbor",
    from: people.theo,
    subject: "Q4 priorities",
    ago: 6 * day,
    read: true,
    flagged: true,
    body: [
      p("Team,"),
      p(
        "Three things for the rest of the quarter: ship the festival site, finish the Saltmarsh menus, and write up our layout guidelines so new people can follow them.",
      ),
      p("Theo"),
    ],
  },
  {
    id: "h-sent-1",
    account: "harbor",
    folder: "sent",
    from: meAtWork,
    to: [people.rosa],
    subject: "Onboarding screens for testing",
    ago: 9 * day,
    read: true,
    body: [p("Hi Rosa, here are the screens for the test sessions. Let me know if you need a printed set."), p("Ava")],
  },
  {
    id: "h-clients-1",
    account: "harbor",
    folder: "folder:Clients",
    from: people.sam,
    subject: "Kickoff notes",
    ago: 20 * day,
    read: true,
    body: [
      p("Thanks for a great kickoff. Notes and next steps below."),
      p("1. Brand audit by the 10th. 2. Layout studies by the 20th."),
    ],
  },
  {
    id: "h-projects-1",
    account: "harbor",
    folder: "folder:Projects",
    from: people.ines,
    subject: "Festival moodboard",
    ago: 15 * day,
    read: true,
    attachments: [file("Moodboard.jpg", 1_420_000, "image", "concert")],
    body: [p("First pass at the moodboard. Lots of night colors and live music.")],
  },
];

/** Older newsletter issues and notifications that fill out each inbox. */
function backlog(): Seed[] {
  const topics = [
    ["Winter layers that actually work", "storm"],
    ["Where to see the northern lights this year", "night"],
    ["A weekend in the dunes", "desert"],
    ["Coastal walks for rainy days", "rain"],
    ["Sunrise hikes worth the alarm", "sunrise"],
    ["Packing light for long trails", "coast"],
  ] as const;
  const issues = topics.map(([title, photo], index): Seed => ({
    id: `l-trailhead-${47 - index}`,
    from: senders.trailhead,
    subject: title,
    ago: (7 * (index + 1) + 1) * day + 47,
    category: "newsletter",
    read: true,
    body: [
      { type: "image", photo, alt: title, remote: true },
      { type: "heading", text: title },
      p("Our weekly picks for getting outside, with routes, gear notes and a place to warm up afterwards."),
      { type: "action", text: "Read this week's letter", href: `https://trailhead.example/${47 - index}` },
    ],
  }));
  const names = ["Mira Okafor", "Felix Navarro", "Hana Sato", "Priya Raman", "Jonas Berg", "Noor Haddad"];
  const social = names.map((name, index): Seed => ({
    id: `l-circle-old-${index}`,
    from: senders.circle,
    subject: `${name} shared an album with you`,
    ago: (8 + index * 3) * day + 5 * hour,
    category: "social",
    read: true,
    body: [
      p(`${name} shared an album with you on Circle.`),
      { type: "action", text: "View album", href: "https://circle.example/albums" },
    ],
  }));
  const digests = [110, 109, 108, 107, 106].map((issue, index): Seed => ({
    id: `h-digest-${issue}`,
    account: "harbor",
    from: senders.design,
    subject: `Issue ${issue}: ${["Type on small screens", "Motion that explains", "Color with a purpose", "The case for whitespace", "Icons in one color"][index] ?? ""}`,
    ago: (8 + index * 7) * day,
    category: "newsletter",
    read: true,
    body: [
      p("Your weekly digest of layout, type and interaction design."),
      { type: "action", text: `Read issue ${issue}`, href: `https://gridandtype.example/${issue}` },
    ],
  }));
  const cards = ["Header nav", "Ticket page", "Footer", "Map embed", "Press kit"].map((card, index): Seed => ({
    id: `h-tracker-old-${index}`,
    account: "harbor",
    from: senders.tracker,
    subject: `[Festival site] ${["Inés", "Kofi", "Theo", "Amélie", "Inés"][index] ?? "Kofi"} commented on “${card}”`,
    ago: (4 + index * 2) * day + 3 * hour,
    category: "social",
    read: true,
    body: [p(`New comment on ${card}.`), { type: "action", text: "Open card", href: "https://taskboard.example" }],
  }));
  return [...issues, ...social, ...digests, ...cards];
}

/** Mail that arrives the next time the user syncs. */
export const incoming: readonly Seed[] = [
  {
    id: "l-incoming-1",
    from: people.jonas,
    subject: "Leaving at 4 sharp",
    ago: 0,
    body: [p("Car's packed. I'll be outside your building at 4 sharp — don't forget the thermos!"), p("J")],
  },
  {
    id: "h-incoming-1",
    account: "harbor",
    from: people.kofi,
    subject: "Projector works now",
    ago: 0,
    body: [p("Swapped the cable, everything is ready for 2:30.")],
  },
];

export function toMessage(seed: Seed, now: number): Message {
  const account = seed.account ?? "lumen";
  const owner = accountById(account).owner;
  return {
    id: seed.id,
    account,
    folder: seed.folder ?? "inbox",
    from: seed.from,
    to: seed.to ?? [owner],
    cc: seed.cc ?? [],
    bcc: [],
    subject: seed.subject,
    body: seed.body,
    date: new Date(now - seed.ago * 60_000).toISOString(),
    read: seed.read ?? false,
    flagged: seed.flagged ?? false,
    priority: seed.priority ?? "normal",
    category: seed.category ?? "person",
    attachments: seed.attachments ?? [],
  };
}

export function seedMessages(now: number): Message[] {
  return [...seeds, ...backlog()].map((seed) => toMessage(seed, now));
}
