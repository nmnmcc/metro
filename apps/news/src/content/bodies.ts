import type { PhotoName, SectionId } from "./catalog.js";

interface Pool {
  readonly paragraphs: readonly string[];
  readonly quotes: readonly string[];
}

/** Supporting paragraphs and pull quotes written for each section; each article draws its own order from them. */
export const pools: Readonly<Record<SectionId, Pool>> = {
  top: {
    paragraphs: [
      "Officials said they expected the picture to become clearer over the next several days, as more information comes in and the people closest to the situation have time to take stock. A fuller report is due before the end of the month.",
      "Residents who spoke to reporters on Tuesday described a mix of relief and impatience. Several said they had been waiting a long time for news of any kind, and that the hardest part had been not knowing what would happen next.",
      "The decision was not unanimous. Critics argued that the timeline was too ambitious and the costs uncertain, and at least one member of the oversight board said she would ask for an independent review of the figures.",
      'Supporters pointed to what they called years of careful preparation. "None of this happened overnight," one of them said. "It looks sudden from the outside, but people have been working toward this moment for a very long time."',
      "Similar efforts elsewhere have had mixed results. In some places, early progress stalled once public attention moved on; in others, the changes became so ordinary within a few years that people struggled to remember how things had been before.",
      'For now, the people most affected say they are taking things one day at a time. "Ask me again in six months," one of them said, "and I\'ll tell you whether it worked."',
      "Officials have scheduled a public meeting for next Tuesday evening, where residents will be able to ask questions and comment on the next steps. The meeting will also be streamed online.",
    ],
    quotes: [
      "It looks sudden from the outside, but people have been working toward this for years.",
      "Ask me again in six months, and I'll tell you whether it worked.",
      "The hardest part has been not knowing what happens next.",
    ],
  },
  world: {
    paragraphs: [
      "Diplomats from neighboring countries said privately that they were encouraged, if wary. Previous rounds of talks had produced agreements that frayed within weeks, and few observers expected a quick resolution this time either.",
      "The region's economy depends heavily on trade that crosses several borders in a single journey. Every delay at a checkpoint or port, traders say, is felt in market prices within days, and the poorest households feel it first.",
      "International agencies have warned for months that the situation could worsen without coordinated action. A report published in the spring estimated that more than two million people in the region rely on cross-border routes for food and fuel.",
      'On the streets of the capital, daily life went on much as usual. Cafés were busy, buses ran on time, and the evening news led with the weather. "We have learned to wait and see," said a shopkeeper near the central market.',
      "Analysts note that the outcome may depend less on what happens at the negotiating table than on what happens afterward, when promises have to be turned into budgets, laws and changes people can see.",
      "A spokesperson for the regional bloc said member states would meet again early next month to review progress. The meeting is expected to include, for the first time, representatives of local governments along the border.",
      "Observers will be watching closely for signs that the agreement is holding. The first test, many say, will come in the winter, when the weather makes every journey harder and every shortage more serious.",
    ],
    quotes: [
      "We have learned to wait and see.",
      "Every delay at the border is felt in market prices within days.",
      "The first test will come in the winter.",
    ],
  },
  nation: {
    paragraphs: [
      "State and federal officials said they were working together on a plan, though they offered few details on Monday. Lawmakers from both parties called for hearings, and at least two committees have asked agency heads to testify before the end of the year.",
      "The change will be felt most in smaller communities, where a single school, bridge or clinic can shape daily life for thousands of people. Local leaders say they want a seat at the table as decisions are made.",
      "Budget analysts estimate the cost at several hundred million dollars over the next five years, though they caution that the figure could change significantly as plans are finalized and contracts are put out to bid.",
      "Public reaction has been mixed. A survey released last week found that most people supported the general idea but were divided on how it should be paid for, and on how quickly it should happen.",
      'Advocates say the moment has been a long time coming. "We\'ve been raising this at every town hall for a decade," said one community organizer. "It\'s good to finally be talking about how, not whether."',
      "Agency officials said updates will be posted online as work progresses, and that they would hold listening sessions in each affected region over the winter.",
      "Experts say the next year will be critical. Getting the details right, they argue, matters at least as much as the headline decision.",
    ],
    quotes: [
      "It's good to finally be talking about how, not whether.",
      "Getting the details right matters as much as the headline decision.",
      "We've been raising this at every town hall for a decade.",
    ],
  },
  business: {
    paragraphs: [
      "Shares in the companies involved moved modestly on the news, suggesting investors had largely expected it. Trading volumes were about average for a Thursday, and broader market indexes closed slightly higher.",
      "Economists cautioned against reading too much into a single month of data. Seasonal swings, revisions to earlier figures and one-off events can all make short-term numbers look stronger or weaker than the underlying trend.",
      "For small businesses, the effects are already concrete. Owners interviewed this week described adjusting prices, renegotiating with suppliers and, in a few cases, postponing plans to hire.",
      "Executives said they remained confident about the year ahead, though several noted that costs for materials, shipping and labor were still well above where they were three years ago.",
      "Consumer spending, which accounts for most of the economy's growth, has held up better than many forecasters expected. Credit card data suggests shoppers are spending more on experiences and less on goods.",
      "The next set of quarterly results, due in late January, will give a clearer picture of how companies are coping. Analysts will be listening closely to what executives say about hiring and investment plans.",
      '"Nobody is panicking," said one portfolio manager. "But nobody is assuming the good news will last forever either. People are being careful, and that\'s probably healthy."',
    ],
    quotes: [
      "Nobody is panicking, but nobody is assuming the good news will last forever either.",
      "People are being careful, and that's probably healthy.",
      "Costs are still well above where they were three years ago.",
    ],
  },
  technology: {
    paragraphs: [
      "The company said the first products using the technology would arrive in stores next year, though it declined to name partners or give prices. Early reviewers who tested prototypes described the results as impressive but not yet polished.",
      "Privacy advocates said they would watch closely how the new features handle personal data. The company said processing would happen on the device wherever possible, and that users could turn the features off.",
      "Rivals are working on similar ideas, and analysts expect a crowded market within two years. What will matter most, they say, is not the raw specifications but whether people find the features useful in daily life.",
      "Developers who build apps for the platform welcomed the announcement but asked for clearer documentation. Several said they had already begun experimenting with early versions of the tools.",
      "The change also reflects a broader shift in the industry, as companies look for ways to make devices last longer and use less energy rather than simply getting faster each year.",
      'Not everyone is convinced. "We\'ve heard promises like this before," one independent engineer wrote online. "I\'ll believe it when I can buy it, and when it still works the same way a year later."',
      "Support for older devices will continue for at least four more years, the company said, with security updates delivered automatically.",
    ],
    quotes: [
      "I'll believe it when I can buy it, and when it still works the same way a year later.",
      "What matters is whether people find it useful in daily life.",
      "Processing happens on the device wherever possible.",
    ],
  },
  science: {
    paragraphs: [
      "The findings were published this week in a peer-reviewed journal, along with the raw data so that other teams can check the work. The authors stressed that more research is needed before drawing broad conclusions.",
      "Scientists not involved in the study called the work careful and the results intriguing. One noted that the sample was relatively small and that similar experiments in other places would help confirm the pattern.",
      "The research took years of patient fieldwork, much of it in difficult conditions. Team members described long days of measurements, equipment that failed at the worst moments and the occasional unexpected visitor.",
      '"Nature doesn\'t hand you clean answers," said the study\'s lead author. "You go out again and again, and slowly a picture forms. This is one more piece of that picture."',
      "The work builds on decades of earlier observations, some dating back to hand-written field notebooks. Digitizing those records, the team said, was one of the most valuable and least glamorous parts of the project.",
      "Next, the researchers hope to expand their measurements to more sites and to follow them over a longer period. They have applied for funding to continue the work for another five years.",
      "Members of the public can help, the team added. A citizen-science project launched alongside the study invites volunteers to submit their own observations through a simple app.",
    ],
    quotes: [
      "Nature doesn't hand you clean answers.",
      "You go out again and again, and slowly a picture forms.",
      "This is one more piece of that picture.",
    ],
  },
  entertainment: {
    paragraphs: [
      "Fans reacted within minutes, filling social media with old photos, ticket stubs and memories of the first time they heard the music. Some said they had been waiting years for this moment.",
      "Critics have been largely warm, praising the restraint and craft on display. A few found it too familiar, but even they conceded that the familiarity was, for many listeners, the point.",
      'The project came together slowly, its creators said, over many months of false starts. Much of what was recorded or filmed did not make the final cut. "You throw away more than you keep," one said.',
      "Industry watchers say the success reflects a wider appetite for work that feels personal and handmade, at a time when much of what people watch and hear is shaped by algorithms.",
      "Tickets and early copies sold out quickly, and the organizers have hinted that more dates and a wider release may follow. Resale prices online have already climbed well above face value.",
      '"We didn\'t set out to make something big," said one of the people behind it. "We set out to make something true. If people connect with that, it\'s the best thing that could happen."',
      "A documentary about the making of the project is in the works, according to people familiar with the plans, though no release date has been announced.",
    ],
    quotes: [
      "We didn't set out to make something big. We set out to make something true.",
      "You throw away more than you keep.",
      "For many listeners, the familiarity is the point.",
    ],
  },
  sports: {
    paragraphs: [
      'The result moves the winners up two places in the standings with three events left in the season. The coaching staff said they would not be getting carried away. "We celebrate tonight and train tomorrow," the head coach said.',
      "Conditions were far from ideal. Wind, temperature and a surface that changed through the day all played a part, and several competitors said afterward that patience had mattered more than speed.",
      "The crowd, larger than expected, made itself heard throughout. Local businesses reported their busiest day of the year, and organizers said they hoped to make the event an annual fixture.",
      "Veterans of the sport said they could not remember a closer finish. Officials reviewed the timing data for several minutes before confirming the result, which stands as official.",
      "Behind the performance were months of preparation, much of it unseen. Early mornings, long sessions in poor weather and careful attention to rest and recovery all played their part.",
      '"I kept telling myself, one more, one more," the winner said afterward, still catching her breath. "At some point you stop thinking about the finish and just focus on the next step."',
      "The next event is scheduled for the second weekend of next month, and organizers expect another strong field.",
    ],
    quotes: [
      "We celebrate tonight and train tomorrow.",
      "At some point you stop thinking about the finish and just focus on the next step.",
      "Patience mattered more than speed.",
    ],
  },
  health: {
    paragraphs: [
      "Doctors not involved in the research said the results fit with what they see in their own practices, but cautioned that one study is rarely the final word. They encouraged people to talk with their own clinicians before making changes.",
      "The researchers adjusted for age, income and other factors that might explain the difference, and the pattern held. Still, they noted, the study shows an association and cannot prove cause and effect.",
      "Public health officials said the findings could inform guidance for schools, employers and city planners, who make decisions that shape daily habits for millions of people.",
      '"Small changes add up," said one physician. "We often look for a single dramatic fix, but most of what keeps people healthy is ordinary: sleep, movement, food, friends. The basics really do matter."',
      "Participants in the study described the changes as easier to keep up than they had expected. Several said they planned to continue on their own now that the research has ended.",
      "Health insurers and employers are watching the results with interest. Some have begun offering programs that encourage similar habits, though evidence on how well those programs work is still limited.",
      "For people who want to start, experts recommend setting modest goals and building up gradually, and checking with a doctor first if they have an existing condition.",
    ],
    quotes: [
      "Small changes add up. The basics really do matter.",
      "One study is rarely the final word.",
      "It was easier to keep up than I expected.",
    ],
  },
  lifestyle: {
    paragraphs: [
      "Start small, the experts say. One change you will actually keep is worth more than a long list of plans that never leave the notebook, and the satisfaction of a small success makes the next one easier.",
      "You do not need to spend much. Most of the ideas here use things you probably already have, and the rest can be found at a hardware store, a market or a secondhand shop for very little.",
      "Timing helps. Late autumn, with its shorter days and cooler evenings, is a natural moment to slow down, look around and decide what you want the coming months to feel like.",
      '"People think they need permission to do things the slow way," said one of the people we spoke to. "You don\'t. The slow way is often the one you end up remembering."',
      "Ask friends and neighbors, too. Some of the best suggestions we heard came not from professionals but from people who had simply tried something, liked it and kept going.",
      "Above all, make it yours. There is no single right way to do any of this, and the version that fits your home, your budget and your week is the right one.",
      "We would love to hear what works for you. Share your own ideas and photos, and we may feature them in a future edition.",
    ],
    quotes: [
      "The slow way is often the one you end up remembering.",
      "One change you will actually keep is worth more than a long list of plans.",
      "There is no single right way to do any of this.",
    ],
  },
};

/** Captions for the shared photos, written to describe what each picture shows. */
export const captions: Readonly<Record<PhotoName, string>> = {
  architecture: "Concrete steps climb between two walls in a city building.",
  city: "The city skyline on a clear, bright day.",
  coast: "Turquoise waves break against a rocky stretch of coastline, seen from above.",
  concert: "A crowd gathers in front of the stage under colored lights.",
  desert: "Wind-shaped dunes stretch toward the horizon.",
  flowers: "Flowers in close-up, their petals catching the light.",
  forest: "Mist hangs among evergreen trees on a hillside.",
  interior: "A living room furnished with simple modern pieces.",
  mountain: "A hiker looks out over a wide valley as the sun sets.",
  night: "City streets and towers glow after dark, seen from above.",
  ocean: "Deep blue waves roll across the surface of the open sea.",
  rain: "Raindrops on a window blur the view of a lake beyond.",
  record: "A vinyl record spins on a turntable.",
  storm: "Lightning forks across a dark sky.",
  studio: "An engineer works at a mixing desk in a recording studio.",
  sunrise: "The sun rises over the sea, laying a golden path across the water.",
};
