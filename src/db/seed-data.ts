import { DEMO_HANDLE } from "@/lib/demo-account";
import { DAY, HOUR, MINUTE } from "@/lib/time";

/* ---------- Seed data ----------
   Demo content for `npm run db:seed`. Users and posts reference each other
   by handle; the seed script turns handles into ids. Post ages are relative
   to when the seed runs. Reactions and comments are real rows, so every
   count in the feed is an aggregate. */

export type SeedUser = { name: string; handle: string; bio: string };

export type SeedComment = {
  by: string;
  body: string;
  /** Time after the post was created. */
  after: number;
};

export type SeedPost = {
  author: string;
  /** Age at seed time, or a fixed ISO date. */
  age: number | { date: string };
  body: string;
  image?: { src: string; alt: string; width: number; height: number };
  likedBy?: string[];
  repostedBy?: string[];
  savedBy?: string[];
  comments?: SeedComment[];
};

/** Every seeded account's password, so the demo accounts can be tried out
 *  (documented in the README). Demo content only, never a real account. */
export const SEED_PASSWORD = "password123";

export const seedUsers: SeedUser[] = [
  {
    name: "Pulse User",
    handle: DEMO_HANDLE,
    bio: "The demo account. Just trying things out, so say hi!",
  },
  { name: "Ada Lovelace", handle: "ada", bio: "Notes on engines, poetical science and coffee." },
  { name: "Grace Hopper", handle: "grace", bio: "Ship it. Then make it better." },
  { name: "Alan Turing", handle: "alan", bio: "Reading group host. Long-distance runner." },
  { name: "Katherine Johnson", handle: "kjohnson", bio: "Numbers first. #mathematics" },
  { name: "Margaret Hamilton", handle: "mhamilton", bio: "Software engineering, on purpose." },
  { name: "Hedy Lamarr", handle: "hedy", bio: "Inventor. Ten years of building in public." },
  {
    name: "Maximilian Alexander Featherstonehaugh-Wolfeschlegelsteinhausen",
    handle: "maximilian_featherstonehaugh",
    bio: "Yes, that's my real name. No, it doesn't fit on forms.\nAmateur typographer.",
  },
  { name: "Radia Perlman", handle: "radia", bio: "Spanning trees and old config files." },
  { name: "Barbara Liskov", handle: "liskov", bio: "Abstractions that hold up." },
  { name: "Frances Allen", handle: "fran", bio: "Compilers, mostly." },
  { name: "Edsger Dijkstra", handle: "edsger", bio: "Shortest path to the point." },
  { name: "Annie Easley", handle: "annie", bio: "Rockets by day, skiing by weekend." },
  { name: "Lynn Conway", handle: "lynn", bio: "Chips, design rules, mountains." },
];

export const seedPosts: SeedPost[] = [
  {
    author: "ada",
    age: 2 * MINUTE,
    body: "Morning coffee, fresh notebook, big plans.",
    likedBy: ["grace", "alan", "hedy"],
    comments: [
      { by: "grace", body: "What's the first entry?", after: 1 * MINUTE },
    ],
  },
  {
    author: "grace",
    age: 3 * HOUR,
    body: "Caught the last light over the ridge on the drive home. Worth the detour.",
    image: {
      src: "/mock/landscape-sunset.svg",
      alt: "A pink and orange sunset sky above two layers of dark mountain silhouettes, with a pale sun sinking behind the ridge.",
      width: 1600,
      height: 900,
    },
    likedBy: [
      "pulseuser",
      "ada",
      "alan",
      "kjohnson",
      "mhamilton",
      "hedy",
      "radia",
      "liskov",
      "fran",
      "edsger",
      "annie",
      "lynn",
    ],
    repostedBy: ["ada", "hedy", "lynn", "annie"],
    savedBy: ["kjohnson", "annie"],
    comments: [
      { by: "ada", body: "Those colours!", after: 12 * MINUTE },
      { by: "lynn", body: "Which ridge is this? Adding it to the list.", after: 40 * MINUTE },
      { by: "grace", body: "@lynn the one past the old fire road. Go at golden hour.", after: 55 * MINUTE },
      { by: "annie", body: "Worth every minute of the detour, clearly.", after: 1 * HOUR },
    ],
  },
  {
    author: "alan",
    age: 5 * HOUR,
    body: [
      "Some notes from this week's reading group:",
      "",
      "1. Start with the question, not the tool.",
      "2. Write down what you expect before you run anything.",
      "3. When the result surprises you, believe the result.",
      "4. Small, boring steps beat clever leaps.",
      "5. Name things after what they do, not how they do it.",
      "6. Delete more than you add.",
      "7. If you can't explain it simply, keep working on it.",
      "8. Take breaks. The answer often shows up on a walk.",
      "9. Ask the newest person in the room what confused them.",
      "10. Keep a log. Future you will be grateful.",
      "",
      "Next week we're picking up chapter four. Bring questions!",
    ].join("\n"),
    likedBy: ["ada", "grace", "liskov", "edsger", "fran", "radia", "mhamilton"],
    repostedBy: ["liskov", "edsger"],
    savedBy: ["pulseuser", "fran", "ada"],
    comments: [
      { by: "edsger", body: "Number 6 should be number 1.", after: 20 * MINUTE },
      { by: "liskov", body: "Saving this for the next onboarding doc.", after: 45 * MINUTE },
      { by: "fran", body: "Can I join for chapter four?", after: 2 * HOUR },
    ],
  },
  {
    author: "kjohnson",
    age: 9 * HOUR,
    body: "Huge thanks to @grace for the walkthrough today. Slides and recording are up for anyone who missed it #mathematics https://example.com/talks/2026/orbital-mechanics-for-everyone/recording?part=1",
    likedBy: ["grace", "annie", "mhamilton", "ada"],
    repostedBy: ["annie"],
    comments: [
      { by: "annie", body: "Watching the recording tonight!", after: 30 * MINUTE },
      { by: "grace", body: "Thanks for having me.", after: 1 * HOUR },
    ],
  },
  {
    author: "mhamilton",
    age: 1 * DAY + 2 * HOUR,
    body: "The view from the 40th floor never gets old.",
    image: {
      src: "/mock/portrait-tower.svg",
      alt: "A tall, narrow tower with lit yellow windows against a blue evening sky and a pale moon.",
      width: 1080,
      height: 1920,
    },
    likedBy: ["kjohnson", "lynn", "hedy"],
    comments: [{ by: "lynn", body: "Jealous of that view.", after: 3 * HOUR }],
  },
  {
    author: "hedy",
    age: 3 * DAY,
    body: "Ten years ago today I shipped my first project. Thank you all for being here for every step since.",
    likedBy: [
      "pulseuser",
      "ada",
      "grace",
      "alan",
      "kjohnson",
      "mhamilton",
      "radia",
      "liskov",
      "fran",
      "annie",
      "lynn",
    ],
    repostedBy: ["pulseuser", "grace", "lynn"],
    savedBy: ["mhamilton"],
    comments: [
      { by: "grace", body: "Ten years! Congratulations.", after: 10 * MINUTE },
      { by: "lynn", body: "Here's to ten more.", after: 25 * MINUTE },
      { by: "ada", body: "Still remember the first demo. 🎉", after: 2 * HOUR },
    ],
  },
  {
    author: "pulseuser",
    age: 4 * DAY,
    body: "Hello, Pulse! Setting up my profile and looking around.",
    likedBy: ["hedy", "ada"],
    comments: [{ by: "hedy", body: "Welcome aboard!", after: 1 * HOUR }],
  },
  {
    author: "maximilian_featherstonehaugh",
    age: 12 * DAY,
    body: "First post, be nice!",
  },
  {
    author: "radia",
    // Fixed date (midday UTC) so it always reads "Mar 4, 2025".
    age: { date: "2025-03-04T12:00:00.000Z" },
    body: "Found this in an old config file: aaaaaaaaaabbbbbbbbbbccccccccccddddddddddeeeeeeeeeeffffffffffgggggggggghhhhhhhhhh",
    image: {
      src: "/mock/square-pattern.svg",
      alt: "Concentric purple and pink rings on a pale lavender background.",
      width: 1080,
      height: 1080,
    },
    likedBy: ["edsger", "liskov"],
    comments: [{ by: "edsger", body: "Clearly a placeholder nobody replaced.", after: 1 * DAY }],
  },
];

/** [follower, following] pairs. Grace is the most followed; the demo
 *  account follows a few people, so its Following feed and "Who to follow"
 *  suggestions both have something to show. */
export const seedFollows: [string, string][] = [
  ["ada", "grace"],
  ["kjohnson", "grace"],
  ["mhamilton", "grace"],
  ["annie", "grace"],
  ["pulseuser", "grace"],
  ["liskov", "grace"],
  ["hedy", "grace"],
  ["lynn", "grace"],
  ["radia", "grace"],
  ["alan", "grace"],
  ["pulseuser", "ada"],
  ["grace", "ada"],
  ["alan", "ada"],
  ["fran", "ada"],
  ["hedy", "ada"],
  ["edsger", "ada"],
  ["liskov", "ada"],
  ["pulseuser", "alan"],
  ["ada", "alan"],
  ["fran", "alan"],
  ["edsger", "alan"],
  ["liskov", "alan"],
  ["radia", "alan"],
  ["mhamilton", "alan"],
  ["alan", "edsger"],
  ["liskov", "edsger"],
  ["fran", "edsger"],
  ["radia", "edsger"],
  ["kjohnson", "edsger"],
  ["maximilian_featherstonehaugh", "edsger"],
  ["radia", "liskov"],
  ["fran", "liskov"],
  ["edsger", "liskov"],
  ["alan", "liskov"],
  ["mhamilton", "liskov"],
  ["grace", "kjohnson"],
  ["annie", "kjohnson"],
  ["mhamilton", "kjohnson"],
  ["ada", "kjohnson"],
  ["pulseuser", "hedy"],
  ["grace", "hedy"],
  ["lynn", "hedy"],
  ["annie", "hedy"],
  ["hedy", "lynn"],
  ["mhamilton", "lynn"],
  ["annie", "lynn"],
  ["lynn", "mhamilton"],
  ["grace", "mhamilton"],
  ["kjohnson", "mhamilton"],
  ["kjohnson", "annie"],
  ["grace", "annie"],
  ["lynn", "annie"],
  ["liskov", "radia"],
  ["edsger", "radia"],
  ["liskov", "fran"],
  ["alan", "fran"],
  ["ada", "pulseuser"],
  ["hedy", "pulseuser"],
  ["lynn", "maximilian_featherstonehaugh"],
];
