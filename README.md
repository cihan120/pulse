# Pulse

Pulse is a social posting app: share short posts and follow what other people are sharing. It's at an early stage. The home feed, post cards, header, theme switching and user menu are built; posts come from mock data (`src/lib/mock-posts.ts`) until there's a backend.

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
  components/
    header/            Site header: Header, Logo, ThemeToggle, UserMenu
    feed/              Home feed: Feed, FeedSkeleton, PostCard, PostSkeleton, EmptyFeed
    ui/                Shared building blocks: Avatar, CreateButton, RelativeTime, InlineScript
  lib/
    posts.ts           Post type and feed data access (getFeedPosts)
    mock-posts.ts      Mock post data
    post-body.tsx      Turns @mentions, #hashtags and URLs in post text into links
    theme.ts           Theme storage key and the pre-paint theme script
    time.ts            Shared time constants
public/
  mock/                Images used by the mock posts
```

Components live next to their CSS Module (`PostCard.tsx` + `PostCard.module.css`) and are imported through the `@/` alias, e.g. `@/components/feed/PostCard`.
