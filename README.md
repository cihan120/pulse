# Pulse

Pulse is a social posting app: share short posts and follow what other people are sharing. It's at an early stage. The home feed, post cards, header, theme switching, user menu and post creation are built. The feed is loaded from a SQLite database (libSQL, via Drizzle ORM), with like, comment and repost counts computed from real rows. Posts you create are saved to the database through a Server Action and appear at the top of the feed right away. Accounts, sign-up and log-in are built in (see [Authentication](#authentication)): anyone can read the feed, and posting needs an account.

Creating a post opens a modal over the current page when you click a Create button, and a full page when `/create` is opened directly or refreshed (intercepting and parallel routes: `src/app/@modal/(.)create` and `src/app/create`).

Built with Next.js (App Router, Cache Components, React Compiler), React, TypeScript and CSS Modules, with Drizzle ORM over SQLite/libSQL. Icons are from `lucide-react`.

## Getting started

```bash
npm install
npm run db:setup
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

`db:setup` creates a local database at `data/pulse.db` (gitignored), applies the migrations and fills it with demo content. Run `npm run db:seed` any time to reset the demo content.

No `.env` is needed for local development. To use a hosted libSQL database such as Turso, copy `.env.example` to `.env.local` and set `DATABASE_URL` and `DATABASE_AUTH_TOKEN`.

## Authentication

Sign up at `/signup` or log in at `/login`. To look around without an account, use **Try the demo account** on the login page, which signs you in as the seeded Pulse User (@pulseuser).

Every seeded account uses the same demo password, so you can also log in as any of them:

| Handle                                       | Password      |
| -------------------------------------------- | ------------- |
| `pulseuser` (the demo account)               | `password123` |
| `ada`, `grace`, `alan`, ... (all seed users) | `password123` |

How it works:

- **Passwords** are hashed with scrypt from `node:crypto` (N=2^15, r=8, p=1, 16-byte random salt) and compared in constant time. Each hash records its own parameters (`scrypt$N=…,r=…,p=…$salt$key`), so the cost can be raised later without invalidating existing hashes. Log-in with an unknown handle still runs a hash, and the error is the same, so neither the message nor the timing reveals which handles exist.
- **Sessions** are rows in the `sessions` table. The browser gets a random 32-byte token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production); the database stores only its SHA-256 hash. Sessions last 30 days and are extended to a fresh 30 days when used with less than half of that left. An expired session is deleted when it's next used, and all expired rows are cleared whenever someone logs in.
- **Access checks** run on the server, next to the data: `getCurrentUser()` in `src/server/current-user.ts` reads the session, Server Actions check it before writing, and `/create` redirects to `/login?next=/create` when signed out. The proxy (`src/proxy.ts`) only does cookie-level work: an early redirect for visitors without a session cookie, and renewing the cookie's lifetime.
- **Redirects after log-in** follow the `next` parameter only when it's a local path (no `//`, backslashes or other origins).
- **Rate limits** cover log-in attempts (10 per 5 minutes per IP, including the demo button, and 20 per 15 minutes per handle from any IP), sign-ups (5 per hour per IP) and posts (10 per minute per user). The counters live in memory, so each server instance counts on its own and restarts reset them; a deployment with several instances would use a shared store or the host's rate limiting instead. The IP comes from the last `X-Forwarded-For` entry, which is only trustworthy behind a proxy or host that sets it.

Auth needs no extra environment variables.

## Scripts

| Script                | What it does                             |
| --------------------- | ---------------------------------------- |
| `npm run dev`         | Start the development server             |
| `npm run build`       | Build for production                     |
| `npm run start`       | Serve the production build               |
| `npm run lint`        | Run ESLint                               |
| `npm run typecheck`   | Type-check the project (`tsc --noEmit`)  |
| `npm run db:generate` | Generate a migration from schema changes |
| `npm run db:migrate`  | Apply pending migrations                 |
| `npm run db:seed`     | Replace all data with the demo content   |
| `npm run db:setup`    | `db:migrate`, then `db:seed`             |
| `npm run db:studio`   | Browse the database in Drizzle Studio    |

## Demo states

The home page has two query-string switches for checking the feed's other states:

- `/?state=loading` shows the loading skeleton
- `/?state=empty` shows the empty feed

## Project layout

```
src/
  app/                 Routes, root layout, global styles (design tokens) and the app icon
    @modal/            Modal slot: (.)create shows the composer over the current page;
                       [...catchAll] closes it on navigation to any other page
    create/            Full-page composer at /create (signed in only)
    login/, signup/    Log-in and sign-up pages
  components/
    header/            Site header: Header, HeaderAccount, Logo, ThemeToggle, UserMenu
    auth/              Log-in and sign-up pages: AuthCard, LoginForm, SignupForm,
                       DemoLoginForm, AuthField, AuthFormSkeleton
    feed/              Home feed: Feed, FeedSkeleton, PostCard, PostSkeleton, EmptyFeed
    composer/          Create post: Composer, ModalShell, PageShell, ComposerSkeleton
    ui/                Shared building blocks: Avatar, CreateButton, RelativeTime,
                       InlineScript, LiveAnnouncer
  db/
    schema.ts          Tables: users, sessions, posts, likes, reposts, bookmarks,
                       comments, follows
    config.ts          Connection settings (DATABASE_URL, local file fallback)
    client.ts          Creates a Drizzle client
    migrations/        SQL migrations generated by drizzle-kit
    seed.ts            Seed script (npm run db:seed); data in seed-data.ts
  proxy.ts             Session cookie renewal and an early redirect for /create
  server/              Server-only code
    db.ts              Shared database connection
    auth/              Passwords (scrypt), database sessions, the session cookie
    current-user.ts    The signed-in user (getCurrentUser, requireCurrentUser)
    auth-actions.ts    Server Actions: signUp, logIn, logInAsDemo, logOut
    rate-limit.ts      In-memory, per-instance rate limiting
    posts.ts           Feed and post queries (getFeedPosts, getPost, insertPost)
    post-actions.ts    Server Actions: createPost
  lib/
    posts.ts           Post type
    post-validation.ts Rules for new posts, shared by server and client
    new-post-highlight.ts  One-time highlight of a just-published post in the feed
    users.ts           UserSummary: what client components know about the user
    auth-validation.ts Sign-up and log-in rules, shared by server and client
    safe-redirect.ts   Keeps the post-login `next` path on this site
    demo-account.ts    Handle of the demo account
    post-body.tsx      Turns @mentions, #hashtags and URLs in post text into links
    post-length.ts     Character counting for the post limit
    post-image.ts      Image checks and downscaling for attached images
    draft.ts           Unsent post text kept for the browser session
    announce.ts        Screen reader announcements (used by LiveAnnouncer)
    focus-composer.ts  Lets the Create button focus the composer on /create
    use-hydrated.ts    Hook: true once the page has hydrated
    use-reset-on-hide.ts  Hook: remount a subtree after the router hides it
    theme.ts           Theme storage key and the pre-paint theme script
    time.ts            Shared time constants
public/
  mock/                Images used by the demo posts
```

Components live next to their CSS Module (`PostCard.tsx` + `PostCard.module.css`) and are imported through the `@/` alias, e.g. `@/components/feed/PostCard`.
