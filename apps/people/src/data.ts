import { photo } from "@metro-demo/photos";

import daniel from "./portraits/daniel.jpg";
import evelyn from "./portraits/evelyn.jpg";
import jonah from "./portraits/jonah.jpg";
import marcus from "./portraits/marcus.jpg";
import mateo from "./portraits/mateo.jpg";
import mei from "./portraits/mei.jpg";
import nia from "./portraits/nia.jpg";
import priya from "./portraits/priya.jpg";
import sofia from "./portraits/sofia.jpg";

export type NetworkId = "friendly" | "chirp" | "workline";
export type AccountId = "mailbox" | NetworkId;
export type PhotoName = Parameters<typeof photo>[0];

export const photoDescriptions: Record<PhotoName, string> = {
  architecture: "Close-up of modern steps",
  city: "City skyline on a bright day",
  coast: "Turquoise waves breaking against a rocky coastline",
  concert: "Crowd gathered at a concert",
  desert: "Sand dunes in a desert",
  flowers: "Flowers seen up close",
  forest: "Evergreen trees in a misty forest",
  interior: "Room with modern furniture",
  mountain: "Hiker overlooking a mountain landscape at sunset",
  night: "Aerial view of the city at night",
  ocean: "Deep blue waves on the ocean",
  rain: "Lake seen through a rain-streaked window",
  record: "Vinyl record spinning on a turntable",
  storm: "Lightning across the sky",
  studio: "Audio engineer working in a recording studio",
  sunrise: "Golden sunrise over the ocean",
};

const loadedAt = Date.now();

function ago(minutes: number): number {
  return loadedAt - minutes * 60_000;
}

export interface Network {
  readonly id: NetworkId;
  readonly name: string;
  readonly description: string;
}

export const networks: readonly Network[] = [
  { id: "friendly", name: "Friendly", description: "Friends, family and photo albums" },
  { id: "chirp", name: "Chirp", description: "Short public updates" },
  { id: "workline", name: "Workline", description: "Colleagues and career updates" },
];

export const accountNames: Record<AccountId, string> = {
  mailbox: "Mailbox",
  friendly: "Friendly",
  chirp: "Chirp",
  workline: "Workline",
};

export function networkName(id: AccountId): string {
  return accountNames[id];
}

export interface LabeledValue {
  readonly kind: string;
  readonly value: string;
}

export interface Address {
  readonly kind: string;
  readonly street: string;
  readonly city: string;
  readonly region: string;
  readonly postal: string;
  readonly country: string;
}

export interface Status {
  readonly text: string;
  readonly network: NetworkId;
  readonly at: number;
}

export interface Contact {
  readonly id: string;
  readonly first: string;
  readonly last: string;
  readonly middle: string;
  readonly nickname: string;
  readonly prefix: string;
  readonly suffix: string;
  readonly company: string;
  readonly jobTitle: string;
  readonly account: AccountId;
  readonly networks: readonly NetworkId[];
  readonly emails: readonly LabeledValue[];
  readonly phones: readonly LabeledValue[];
  readonly addresses: readonly Address[];
  readonly website: string;
  readonly birthday: string;
  readonly significantOther: string;
  readonly notes: string;
  readonly portrait: string;
  readonly favorite: boolean;
  readonly online: boolean;
  readonly status: Status | null;
  readonly linked: readonly string[];
}

export const emailKinds = ["Personal", "Work", "Other"] as const;
export const phoneKinds = ["Mobile", "Home", "Work", "Company", "Pager", "Work fax", "Home fax"] as const;
export const addressKinds = ["Home", "Work", "Other"] as const;

export const blankContact: Contact = {
  id: "",
  first: "",
  last: "",
  middle: "",
  nickname: "",
  prefix: "",
  suffix: "",
  company: "",
  jobTitle: "",
  account: "mailbox",
  networks: [],
  emails: [],
  phones: [],
  addresses: [],
  website: "",
  birthday: "",
  significantOther: "",
  notes: "",
  portrait: "",
  favorite: false,
  online: false,
  status: null,
  linked: [],
};

function ascii(text: string): string {
  return text
    .normalize("NFD")
    .replaceAll(/[̀-ͯ]/gu, "")
    .toLowerCase()
    .replaceAll(/[^a-z]/gu, "");
}

let serial = 10;

function person(first: string, last: string, details: Partial<Contact> = {}): Contact {
  serial += 7;
  const id = ascii(`${first}${last}`) || `contact${serial}`;
  const domain = details.account === "workline" ? "example.org" : "example.com";
  return {
    ...blankContact,
    id,
    first,
    last,
    emails: [{ kind: "Personal", value: `${ascii(first)}.${ascii(last) || "home"}@${domain}` }],
    phones: [{ kind: "Mobile", value: `(425) 555-01${String(serial % 100).padStart(2, "0")}` }],
    ...details,
  };
}

function home(street: string, city: string, region: string, postal: string): Address {
  return { kind: "Home", street, city, region, postal, country: "United States" };
}

function work(street: string, city: string, region: string, postal: string): Address {
  return { kind: "Work", street, city, region, postal, country: "United States" };
}

export const me: Contact = person("Evelyn", "Hart", {
  id: "me",
  account: "mailbox",
  networks: ["friendly", "chirp", "workline"],
  company: "Larkspur Studio",
  jobTitle: "Product designer",
  emails: [
    { kind: "Personal", value: "evelyn.hart@example.com" },
    { kind: "Work", value: "evelyn@larkspur.example" },
  ],
  phones: [{ kind: "Mobile", value: "(425) 555-0100" }],
  addresses: [home("2140 Alder Street", "Seattle", "WA", "98109")],
  portrait: evelyn,
  online: true,
  status: { text: "Sketching tile layouts on the ferry again. Best desk in the city.", network: "chirp", at: ago(95) },
});

export const seedContacts: readonly Contact[] = [
  person("Mei", "Tan", {
    account: "friendly",
    networks: ["friendly", "chirp"],
    company: "Greenway Landscape",
    jobTitle: "Garden designer",
    phones: [
      { kind: "Mobile", value: "(425) 555-0114" },
      { kind: "Home", value: "(425) 555-0187" },
    ],
    emails: [{ kind: "Personal", value: "mei.tan@example.com" }],
    addresses: [home("88 Cedar Hill Road", "Bellevue", "WA", "98004")],
    birthday: "April 12",
    portrait: mei,
    favorite: true,
    online: true,
    status: {
      text: "The first tomatoes of the year are in. Seed swap on my porch Saturday at ten.",
      network: "friendly",
      at: ago(12),
    },
  }),
  person("Jonah", "Ellis", {
    account: "friendly",
    networks: ["friendly"],
    company: "Northbank Cycles",
    jobTitle: "Mechanic",
    addresses: [home("410 Northbank Avenue", "Seattle", "WA", "98103")],
    portrait: jonah,
    favorite: true,
    status: {
      text: "Fixed eleven bikes at the repair bench today. Who needs a spare bell?",
      network: "friendly",
      at: ago(140),
    },
  }),
  person("Priya", "Shah", {
    account: "workline",
    networks: ["workline", "friendly"],
    company: "Lakeside Public Library",
    jobTitle: "Reference librarian",
    emails: [
      { kind: "Work", value: "pshah@lakeside-library.example" },
      { kind: "Personal", value: "priya.shah@example.com" },
    ],
    phones: [
      { kind: "Mobile", value: "(206) 555-0142" },
      { kind: "Work", value: "(206) 555-0199" },
    ],
    addresses: [work("1 Library Plaza", "Kirkland", "WA", "98033")],
    portrait: priya,
    favorite: true,
    online: true,
    status: {
      text: "Book club picks for next month are up. Two mysteries and a travel memoir.",
      network: "workline",
      at: ago(300),
    },
  }),
  person("Marcus", "Reed", {
    account: "chirp",
    networks: ["chirp", "workline"],
    company: "Reed & Vale Architects",
    jobTitle: "Architect",
    website: "reedvale.example",
    addresses: [work("77 Pine Street, Suite 400", "Seattle", "WA", "98101")],
    portrait: marcus,
    favorite: true,
    status: { text: "Site visit in the rain. The new library roof is finally on.", network: "chirp", at: ago(45) },
  }),
  person("Sofia", "Moreno", {
    account: "friendly",
    networks: ["friendly", "chirp"],
    company: "Harbor Times",
    jobTitle: "Staff photographer",
    portrait: sofia,
    online: true,
    status: {
      text: "Golden hour on the pier. Prints from the coast series are ready.",
      network: "friendly",
      at: ago(520),
    },
  }),
  person("Nia", "Brooks", {
    account: "mailbox",
    networks: ["friendly", "workline"],
    company: "Brightside Clinic",
    jobTitle: "Pediatric nurse",
    addresses: [home("19 Lantern Court", "Redmond", "WA", "98052")],
    birthday: "September 3",
    significantOther: "Theo Laurent",
    portrait: nia,
    favorite: true,
    status: { text: "Night shift done. Pancakes for everyone who made it through.", network: "friendly", at: ago(720) },
  }),
  person("Daniel", "Cho", {
    account: "workline",
    networks: ["workline", "chirp"],
    company: "Cobalt Labs",
    jobTitle: "Software engineer",
    portrait: daniel,
    online: true,
    status: { text: "Shipped the new sync engine. Time for a very long walk.", network: "chirp", at: ago(1500) },
  }),
  person("Mateo", "Cruz", {
    account: "friendly",
    networks: ["friendly"],
    company: "Cruz Family Bakery",
    jobTitle: "Head baker",
    addresses: [work("5 Market Lane", "Tacoma", "WA", "98402")],
    portrait: mateo,
    status: { text: "Cardamom buns are back on Fridays. Come early.", network: "friendly", at: ago(2900) },
  }),
  person("4th Street", "Pharmacy", {
    first: "",
    last: "",
    company: "4th Street Pharmacy",
    account: "mailbox",
    phones: [{ kind: "Company", value: "(206) 555-0123" }],
    emails: [],
    addresses: [work("400 4th Street", "Seattle", "WA", "98104")],
  }),
  person("Aaron", "Whitfield", {
    account: "workline",
    networks: ["workline"],
    company: "Fernhill Partners",
    jobTitle: "Analyst",
  }),
  person("Abigail", "Stone", { account: "friendly", networks: ["friendly"], online: true }),
  person("Amir", "Haddad", { account: "chirp", networks: ["chirp"], company: "Haddad Coffee Roasters" }),
  person("Anika", "Larsen", { account: "mailbox", networks: ["friendly"] }),
  person("Ben", "Carter", { account: "friendly", networks: ["friendly"], online: true }),
  person("Bianca", "Rossi", {
    account: "workline",
    networks: ["workline"],
    company: "Lumen Health",
    jobTitle: "Product manager",
  }),
  person("Caleb", "Morgan", { account: "mailbox" }),
  person("Chloe", "Nguyen", { account: "friendly", networks: ["friendly", "chirp"], online: true }),
  person("Clara", "Fischer", {
    account: "workline",
    networks: ["workline"],
    company: "Fischer & Lowe",
    jobTitle: "Attorney",
  }),
  person("Diego", "Alvarez", { account: "chirp", networks: ["chirp"] }),
  person("Elena", "Petrova", { account: "friendly", networks: ["friendly"] }),
  person("Elijah", "Grant", { account: "mailbox", company: "Grant Pipe & Drain" }),
  person("Emma", "Lindqvist", { account: "friendly", networks: ["friendly"], online: true }),
  person("Farah", "Siddiqui", {
    account: "workline",
    networks: ["workline"],
    company: "Cobalt Labs",
    jobTitle: "Designer",
  }),
  person("Gabriel", "Okoye", { account: "chirp", networks: ["chirp"] }),
  person("Grace", "Holloway", { account: "mailbox" }),
  person("Hannah", "Weiss", { account: "friendly", networks: ["friendly"] }),
  person("Hiro", "Tanaka", {
    account: "workline",
    networks: ["workline"],
    company: "Pacific Freight",
    jobTitle: "Logistics lead",
  }),
  person("Isabel", "Duarte", { account: "friendly", networks: ["friendly"], online: true }),
  person("Ivan", "Kovac", { account: "chirp", networks: ["chirp"] }),
  person("Jasmine", "Patel", { account: "friendly", networks: ["friendly"] }),
  person("Julian", "Brandt", { account: "workline", networks: ["workline"], company: "Brandt Builders" }),
  person("Kenji", "Watanabe", { account: "mailbox" }),
  person("Laila", "Rahimi", { account: "friendly", networks: ["friendly", "chirp"] }),
  person("Leo", "Martins", { account: "chirp", networks: ["chirp"], online: true }),
  person("Lucy", "Bennett", { account: "friendly", networks: ["friendly"] }),
  person("Maya", "Goldberg", { account: "workline", networks: ["workline"], company: "Goldberg Dental" }),
  person("Nadia", "Karimi", { account: "friendly", networks: ["friendly"] }),
  person("Noah", "Fletcher", { account: "mailbox" }),
  person("Olivia", "Hart", {
    account: "friendly",
    networks: ["friendly"],
    significantOther: "Paolo Ricci",
    notes: "Evelyn's sister. Allergic to cats.",
    online: true,
  }),
  person("Omar", "Sayed", { account: "chirp", networks: ["chirp"] }),
  person("Paolo", "Ricci", { account: "friendly", networks: ["friendly"] }),
  person("Quinn", "Avery", {
    account: "workline",
    networks: ["workline"],
    company: "Larkspur Studio",
    jobTitle: "Illustrator",
  }),
  person("Rosa", "Delgado", { account: "friendly", networks: ["friendly"] }),
  person("Samuel", "Adeyemi", { account: "mailbox", company: "City Youth Soccer" }),
  person("Tessa", "Morgan", { account: "friendly", networks: ["friendly"], online: true }),
  person("Theo", "Laurent", { account: "chirp", networks: ["chirp", "friendly"] }),
  person("Uma", "Krishnan", { account: "workline", networks: ["workline"] }),
  person("Victor", "Lindgren", { account: "friendly", networks: ["friendly"] }),
  person("Wendy", "Zhao", { account: "chirp", networks: ["chirp"] }),
  person("Yusuf", "Demir", { account: "friendly", networks: ["friendly"] }),
  person("Zoe", "Kowalski", { account: "mailbox", online: true }),
];

export interface Comment {
  readonly id: string;
  readonly author: string;
  readonly text: string;
  readonly at: number;
}

export interface Post {
  readonly id: string;
  readonly author: string;
  readonly network: NetworkId;
  readonly at: number;
  readonly text: string;
  readonly photo: PhotoName | null;
  readonly likes: number;
  readonly comments: readonly Comment[];
}

function post(
  id: string,
  author: string,
  network: NetworkId,
  minutes: number,
  text: string,
  extra: { photo?: PhotoName; likes?: number; comments?: readonly Comment[] } = {},
): Post {
  return {
    id,
    author,
    network,
    at: ago(minutes),
    text,
    photo: extra.photo ?? null,
    likes: extra.likes ?? 0,
    comments: extra.comments ?? [],
  };
}

export const posts: readonly Post[] = [
  post(
    "p1",
    "meitan",
    "friendly",
    12,
    "The first tomatoes of the year are in. Seed swap on my porch Saturday at ten.",
    {
      photo: "flowers",
      likes: 14,
      comments: [
        { id: "p1c1", author: "niabrooks", text: "Saving you a jar of the green tomato chutney!", at: ago(8) },
        { id: "p1c2", author: "me", text: "I'll bring the basil starts.", at: ago(5) },
      ],
    },
  ),
  post("p2", "marcusreed", "chirp", 45, "Site visit in the rain. The new library roof is finally on.", {
    photo: "architecture",
    likes: 22,
  }),
  post(
    "p3",
    "jonahellis",
    "friendly",
    140,
    "Fixed eleven bikes at the repair bench today. Who needs a spare bell? I have nine.",
    {
      likes: 6,
      comments: [{ id: "p3c1", author: "bencarter", text: "Me! The kids keep losing theirs.", at: ago(120) }],
    },
  ),
  post(
    "p4",
    "priyashah",
    "workline",
    300,
    "Book club picks for next month are up: two mysteries and a travel memoir. Sign-up sheet at the front desk.",
    { likes: 9 },
  ),
  post("p5", "sofiamoreno", "friendly", 520, "Golden hour on the pier. Prints from the coast series are ready.", {
    photo: "sunrise",
    likes: 41,
    comments: [
      { id: "p5c1", author: "mateocruz", text: "That light is unreal.", at: ago(500) },
      { id: "p5c2", author: "chloenguyen", text: "I need this one for my living room.", at: ago(470) },
      { id: "p5c3", author: "sofiamoreno", text: "Message me and I'll set one aside.", at: ago(455) },
    ],
  }),
  post("p6", "niabrooks", "friendly", 720, "Night shift done. Pancakes for everyone who made it through.", {
    likes: 18,
  }),
  post("p7", "chloenguyen", "chirp", 800, "Rain on the window, tea on the stove, nowhere to be. Perfect Sunday.", {
    photo: "rain",
    likes: 12,
  }),
  post("p8", "danielcho", "chirp", 1500, "Shipped the new sync engine. Time for a very long walk.", {
    photo: "forest",
    likes: 30,
  }),
  post("p9", "leomartins", "chirp", 1700, "Studio session went late. Three songs down, nine to go.", {
    photo: "studio",
    likes: 8,
  }),
  post("p10", "mateocruz", "friendly", 2900, "Cardamom buns are back on Fridays. Come early.", { likes: 52 }),
  post("p11", "emmalindqvist", "friendly", 3100, "Made it to the top! Six hours, two blisters, zero regrets.", {
    photo: "mountain",
    likes: 37,
    comments: [{ id: "p11c1", author: "isabelduarte", text: "Next time I'm coming with you.", at: ago(3000) }],
  }),
  post(
    "p12",
    "biancarossi",
    "workline",
    3600,
    "We're hiring two designers for the patient app team. Send me a note if you know someone great.",
    { likes: 15 },
  ),
  post(
    "p13",
    "amirhaddad",
    "chirp",
    4200,
    "New single-origin beans from the highlands this week. Notes of plum and cocoa.",
    { likes: 11 },
  ),
  post("p14", "oliviahart", "friendly", 4400, "Moved into the new place! Housewarming the 14th, bring a chair.", {
    photo: "interior",
    likes: 26,
    comments: [{ id: "p14c1", author: "me", text: "Bringing two chairs and a cake.", at: ago(4300) }],
  }),
  post("p15", "theolaurent", "chirp", 5100, "Thunder rolling over the bay tonight. Stay dry, everyone.", {
    photo: "storm",
    likes: 19,
  }),
  post(
    "p16",
    "marcusreed",
    "workline",
    6000,
    "Our team is presenting the riverfront plan at the city council on Tuesday. Wish us luck.",
    { likes: 33 },
  ),
  post("p17", "tessamorgan", "friendly", 7200, "Front row at the summer festival. My ears are still ringing.", {
    photo: "concert",
    likes: 21,
  }),
  post("p18", "priyashah", "friendly", 8600, "Found a 1912 atlas in the donation box. The maps are beautiful.", {
    likes: 17,
  }),
  post("p19", "wendyzhao", "chirp", 9800, "City lights from the 40th floor. Not a bad view for a Monday meeting.", {
    photo: "night",
    likes: 13,
  }),
  post("p20", "meitan", "friendly", 11500, "Spent the afternoon in the old forest trail. Moss on everything.", {
    photo: "forest",
    likes: 20,
  }),
  post("p21", "danielcho", "workline", 12800, "Talking about offline-first sync at the Seattle meetup next week.", {
    likes: 24,
  }),
  post("p22", "jonahellis", "friendly", 14000, "Desert ride complete. 180 miles, 3 flat tires, 1 very happy rider.", {
    photo: "desert",
    likes: 29,
  }),
];

export const myPosts: readonly Post[] = [
  post("m1", "me", "chirp", 95, "Sketching tile layouts on the ferry again. Best desk in the city.", { likes: 7 }),
  post("m2", "me", "friendly", 2300, "Weekend on the coast. The water really is that color.", {
    photo: "coast",
    likes: 34,
    comments: [
      { id: "m2c1", author: "sofiamoreno", text: "Gorgeous framing.", at: ago(2200) },
      { id: "m2c2", author: "meitan", text: "Take me with you next time!", at: ago(30) },
    ],
  }),
  post("m3", "me", "workline", 9000, "Proud of the team: our redesign launched today. Thank you all.", { likes: 48 }),
  post("m4", "me", "friendly", 15000, "Record shopping with Olivia. Found the album Dad played every Sunday.", {
    photo: "record",
    likes: 16,
  }),
];

export interface Notification {
  readonly id: string;
  readonly actor: string;
  readonly text: string;
  readonly network: NetworkId;
  readonly at: number;
  readonly post: string;
}

export const notifications: readonly Notification[] = [
  { id: "n1", actor: "meitan", text: "commented on your photo.", network: "friendly", at: ago(30), post: "m2" },
  { id: "n2", actor: "marcusreed", text: "mentioned you in an update.", network: "chirp", at: ago(45), post: "p2" },
  { id: "n3", actor: "sofiamoreno", text: "likes your photo.", network: "friendly", at: ago(180), post: "m2" },
  {
    id: "n4",
    actor: "danielcho",
    text: "endorsed you for interaction design.",
    network: "workline",
    at: ago(400),
    post: "m3",
  },
  {
    id: "n5",
    actor: "oliviahart",
    text: "invited you to Housewarming party.",
    network: "friendly",
    at: ago(1400),
    post: "p14",
  },
  { id: "n6", actor: "priyashah", text: "likes your update.", network: "workline", at: ago(2600), post: "m3" },
  { id: "n7", actor: "jonahellis", text: "shared your post.", network: "friendly", at: ago(4000), post: "m4" },
  { id: "n8", actor: "chloenguyen", text: "started following you.", network: "chirp", at: ago(6200), post: "m1" },
  {
    id: "n9",
    actor: "quinnavery",
    text: "accepted your invitation to connect.",
    network: "workline",
    at: ago(9000),
    post: "m3",
  },
];

export interface Album {
  readonly id: string;
  readonly owner: string;
  readonly title: string;
  readonly photos: readonly PhotoName[];
}

export const albums: readonly Album[] = [
  { id: "a1", owner: "me", title: "Coast weekend", photos: ["coast", "ocean", "sunrise"] },
  { id: "a2", owner: "me", title: "City walks", photos: ["city", "architecture", "night"] },
  { id: "a3", owner: "me", title: "Home", photos: ["interior", "record", "flowers"] },
  { id: "a4", owner: "meitan", title: "Garden diary", photos: ["flowers", "forest", "rain"] },
  { id: "a5", owner: "meitan", title: "Trail days", photos: ["forest", "mountain"] },
  { id: "a6", owner: "sofiamoreno", title: "Coast series", photos: ["sunrise", "coast", "ocean", "storm"] },
  { id: "a7", owner: "sofiamoreno", title: "Night city", photos: ["night", "city"] },
  { id: "a8", owner: "marcusreed", title: "Projects", photos: ["architecture", "interior", "city"] },
  { id: "a9", owner: "jonahellis", title: "Long rides", photos: ["desert", "mountain"] },
  { id: "a10", owner: "niabrooks", title: "Summer", photos: ["concert", "sunrise"] },
  { id: "a11", owner: "danielcho", title: "Walks", photos: ["forest", "rain"] },
  { id: "a12", owner: "mateocruz", title: "Bakery", photos: ["interior", "studio"] },
  { id: "a13", owner: "priyashah", title: "Reading room", photos: ["interior", "rain"] },
];

export { photo };
