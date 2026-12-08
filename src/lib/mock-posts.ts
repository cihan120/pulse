export type Post = {
  id: string;
  author: { name: string; handle: string }; // handle without "@"
  createdAt: string; // ISO 8601
  body: string;
  image?: { src: string; alt: string; width: number; height: number };
  counts: { likes: number; comments: number; reposts: number };
  liked: boolean;
  reposted: boolean;
  saved: boolean;
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// Mock data only: ages are relative to when this module is first loaded on
// the server, so they drift for as long as the server process runs. Only the
// server imports this file; client components receive posts as props, so
// server and client always agree on the timestamps.
const loadedAt = Date.now();
const ago = (ms: number) => new Date(loadedAt - ms).toISOString();

export const mockPosts: Post[] = [
  {
    id: "1",
    author: { name: "Ada Lovelace", handle: "ada" },
    createdAt: ago(2 * MINUTE),
    body: "Morning coffee, fresh notebook, big plans.",
    counts: { likes: 24, comments: 3, reposts: 1 },
    liked: false,
    reposted: false,
    saved: false,
  },
  {
    id: "2",
    author: { name: "Grace Hopper", handle: "grace" },
    createdAt: ago(3 * HOUR),
    body: "Caught the last light over the ridge on the drive home. Worth the detour.",
    image: {
      src: "/mock/landscape-sunset.svg",
      alt: "A pink and orange sunset sky above two layers of dark mountain silhouettes, with a pale sun sinking behind the ridge.",
      width: 1600,
      height: 900,
    },
    counts: { likes: 1234, comments: 87, reposts: 312 },
    liked: true,
    reposted: false,
    saved: false,
  },
  {
    id: "3",
    author: { name: "Alan Turing", handle: "alan" },
    createdAt: ago(5 * HOUR),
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
    counts: { likes: 342, comments: 41, reposts: 27 },
    liked: false,
    reposted: false,
    saved: true,
  },
  {
    id: "4",
    author: { name: "Katherine Johnson", handle: "kjohnson" },
    createdAt: ago(9 * HOUR),
    body: "Huge thanks to @grace for the walkthrough today. Slides and recording are up for anyone who missed it #mathematics https://example.com/talks/2026/orbital-mechanics-for-everyone/recording?part=1",
    counts: { likes: 88, comments: 12, reposts: 9 },
    liked: false,
    reposted: false,
    saved: false,
  },
  {
    id: "5",
    author: { name: "Margaret Hamilton", handle: "mhamilton" },
    createdAt: ago(1 * DAY + 2 * HOUR),
    body: "The view from the 40th floor never gets old.",
    image: {
      src: "/mock/portrait-tower.svg",
      alt: "A tall, narrow tower with lit yellow windows against a blue evening sky and a pale moon.",
      width: 1080,
      height: 1920,
    },
    counts: { likes: 56, comments: 4, reposts: 2 },
    liked: false,
    reposted: false,
    saved: false,
  },
  {
    id: "6",
    author: { name: "Hedy Lamarr", handle: "hedy" },
    createdAt: ago(3 * DAY),
    body: "Ten years ago today I shipped my first project. Thank you all for being here for every step since.",
    counts: { likes: 1_250_000, comments: 48_200, reposts: 999 },
    liked: true,
    reposted: true,
    saved: false,
  },
  {
    id: "7",
    author: {
      name: "Maximilian Alexander Featherstonehaugh-Wolfeschlegelsteinhausen",
      handle: "maximilian_featherstonehaugh",
    },
    createdAt: ago(12 * DAY),
    body: "First post, be nice!",
    counts: { likes: 0, comments: 0, reposts: 0 },
    liked: false,
    reposted: false,
    saved: false,
  },
  {
    id: "8",
    author: { name: "Radia Perlman", handle: "radia" },
    // Fixed date (midday UTC) so it always reads "Mar 4, 2025".
    createdAt: "2025-03-04T12:00:00.000Z",
    body: "Found this in an old config file: aaaaaaaaaabbbbbbbbbbccccccccccddddddddddeeeeeeeeeeffffffffffgggggggggghhhhhhhhhh",
    image: {
      src: "/mock/square-pattern.svg",
      alt: "Concentric purple and pink rings on a pale lavender background.",
      width: 1080,
      height: 1080,
    },
    counts: { likes: 17, comments: 2, reposts: 0 },
    liked: false,
    reposted: false,
    saved: false,
  },
];
