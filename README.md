# Pulse

Pulse is a social posting app: share short posts and follow what other people are sharing. It's at an early stage. The home feed, post cards, header, theme switching, user menu and post creation are built. Until there's a backend, the feed shows mock data (`src/lib/mock-posts.ts`), and posts you create are saved in your browser's localStorage and shown at the top of the feed.

Creating a post opens a modal over the current page when you click a Create button, and a full page when `/create` is opened directly or refreshed (intercepting and parallel routes: `src/app/@modal/(.)create` and `src/app/create`).

Built with Next.js (App Router, Cache Components, React Compiler), React, TypeScript and CSS Modules. Icons are from `lucide-react`.

## Getting started

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Scripts

| Script              | What it does                            |
| ------------------- | --------------------------------------- |
| `npm run dev`       | Start the development server            |
| `npm run build`     | Build for production                    |
| `npm run start`     | Serve the production build              |
| `npm run lint`      | Run ESLint                              |
| `npm run typecheck` | Type-check the project (`tsc --noEmit`) |

## Demo states

The home page has two query-string switches for checking the feed's other states:

- `/?state=loading` shows the loading skeleton
- `/?state=empty` shows the empty feed

## Project layout

```
src/
  app/                 Routes, root layout, global styles (design tokens) and the app icon
    @modal/            Modal slot: (.)create shows the composer over the current page
    create/            Full-page composer at /create
  components/
    header/            Site header: Header, Logo, ThemeToggle, UserMenu
    feed/              Home feed: Feed, FeedSkeleton, PostCard, PostSkeleton, EmptyFeed
    composer/          Create post: Composer, ModalShell, PageShell
    ui/                Shared building blocks: Avatar, CreateButton, RelativeTime,
                       InlineScript, LiveAnnouncer
  lib/
    posts.ts           Post type and feed data access (getFeedPosts)
    mock-posts.ts      Mock post data
    local-posts.ts     Posts created in this browser (localStorage store)
    current-user.ts    Placeholder signed-in user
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
  mock/                Images used by the mock posts
```

Components live next to their CSS Module (`PostCard.tsx` + `PostCard.module.css`) and are imported through the `@/` alias, e.g. `@/components/feed/PostCard`.
