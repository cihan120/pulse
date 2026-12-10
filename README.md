# Pulse

Pulse is a social posting app: share short posts and follow what other people are sharing. It's at an early stage. The home feed, post cards, header, theme switching, user menu, post creation, post pages and comments are built. The feed is loaded from a SQLite database (libSQL, via Drizzle ORM), with like, comment and repost counts computed from real rows. Posts you create are saved to the database through a Server Action and appear at the top of the feed right away. Accounts, sign-up and log-in are built in (see [Authentication](#authentication)): anyone can read the feed, and posting needs an account. Signed-in users can like, repost and save posts, comment, and delete their own posts and comments (Server Actions, see [Posts, reactions and comments](#posts-reactions-and-comments)); signed-out visitors who try are sent to log in. Each post has its own page at `/post/<id>` with its comments. Every user has a profile at `/u/<handle>`, and signed-in users can follow each other, edit their name and bio, and read a Following feed (see [Profiles and following](#profiles-and-following)). Every post list is paged, hashtags have their own pages at `/tag/<tag>`, posts and people can be searched at `/search`, and signed-in users find what they saved at `/saved` (see [Discovery: paging, tags and search](#discovery-paging-tags-and-search)).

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
- **Access checks** run on the server, next to the data: `getCurrentUser()` in `src/server/current-user.ts` reads the session, Server Actions check it before writing, and `/create`, `/settings` and `/saved` redirect to log-in (e.g. `/login?next=/create`) when signed out. The proxy (`src/proxy.ts`) only does cookie-level work: an early redirect for visitors without a session cookie, and renewing the cookie's lifetime.
- **Redirects after log-in** follow the `next` parameter only when it's a local path (no `//`, backslashes or other origins).
- **Rate limits** cover log-in attempts (10 per 5 minutes per IP, including the demo button, and 20 per 15 minutes per handle from any IP), sign-ups (5 per hour per IP), posts and comments (10 per minute per user each), likes, reposts and saves (120 per minute per user, together), deletions (30 per minute per user for posts, and the same for comments), follows and unfollows (60 per minute per user), profile edits (10 per minute per user) and loading more posts (120 pages per minute per user, or per IP when signed out). The counters live in memory, so each server instance counts on its own and restarts reset them; a deployment with several instances would use a shared store or the host's rate limiting instead. The IP comes from the last `X-Forwarded-For` entry, which is only trustworthy behind a proxy or host that sets it.

Auth needs no extra environment variables.

## Posts, reactions and comments

**Data model.** `posts` holds the text and, for a post with an image, its URL, alt text and size. Likes, reposts and saves (`bookmarks`) are one row per user and post, keyed by both, so liking twice is the same as liking once. Counts are computed from those rows (and from `comments`) when the feed is loaded, never stored. Deleting a post deletes its image, reactions and comments through foreign key cascades.

**Server Actions** (all check the session; each returns `{ ok: true }` or `{ ok: false, error }` with a reason the UI can show):

| Module                              | Actions                                             | Who may                              |
| ----------------------------------- | --------------------------------------------------- | ------------------------------------ |
| `src/server/interaction-actions.ts` | `setLiked`, `setReposted`, `setSaved` (idempotent) | Any signed-in user                   |
| `src/server/post-actions.ts`        | `createPost`, `deletePost`                          | Deleting: the post's author           |
| `src/server/comment-actions.ts`     | `addComment`, `deleteComment`                       | Deleting: the comment's or post's author |

User ids never reach the browser: a post carries `isOwn` and a comment carries `canDelete`, worked out for the viewer on the server, so the UI knows when to offer Delete. The server checks again when the action runs.

**Caching.** The home feed is cached per viewer (`"use cache"`) with two tags: `posts`, shared by every viewer, and `posts:viewer:<id>` for one viewer's copy. Creating or deleting a post expires `posts` immediately (`updateTag`). A like, repost or comment expires only the acting viewer's copy immediately, so they see their own change (also after a reload), and marks everyone else's as stale (`revalidateTag("posts", "max")`): other viewers get the updated count on their next visit, without a burst of feed queries after every like. Saves change nothing other viewers can see, so they only expire the viewer's copy. The post page (`getPostPageData` in `src/server/post-page.ts`) is read fresh on each request.

**In the UI.** Like, repost and save update at once (`useOptimistic`): the card shows the new state and count while the action runs, then takes the server's values from the page the action re-renders, or falls back to the old ones and announces the problem if it fails. Each post's ⋯ menu has Copy link, and Delete post (after a confirmation) on your own posts; deleting a post on its own page returns to the feed. On the post page, comments are listed oldest first with the form below them (Ctrl/Cmd+Enter sends); a new comment appears at the end, and you can delete your own comments and any comment on your posts.

**Images.** Uploaded images are stored as bytes in the `post_images` table (one row per post), separate from `posts`, so feed queries never load them. The browser sends the image as a validated `data:` URL; the server decodes it and serves it from `GET /images/posts/<post id>` (`src/app/images/posts/[id]/route.ts`) with its own `Content-Type`, `X-Content-Type-Options: nosniff`, a sandboxing `Content-Security-Policy`, and a short `Cache-Control: public, max-age=300, must-revalidate`. A post's `image.src` is that URL, or a static file under `/mock/` for the demo content, and `next/image` optimizes both (`images.localPatterns` in `next.config.ts` allows only these two paths). The short lifetime (also the optimizer's `minimumCacheTTL`) means a deleted post's image stops being served within about five minutes.

**Upgrading an existing database (images).** Migration `0002_post_images` adds the `post_images` table. Posts created before it keep their image inline as a `data:` URL in `posts.image_src`; they still display, but are sent with every feed. To move to the new layout, reset the demo content with `npm run db:seed` after `npm run db:migrate` (or just run `npm run db:setup`).

## Profiles and following

**Data model.** A user has a `name`, a lowercase `handle` and a `bio`. `follows` has one row per follower and followed user, keyed by both (so following twice is the same as following once), with a `CHECK` that rules out following yourself. Post, follower and following counts are computed from rows when a profile loads, never stored.

**Reading** (`src/server/users.ts` and `src/server/posts.ts`, all for one viewer, who may be signed out):

| Function                                     | Returns                                                                          |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| `getProfile(handle, viewerId)`               | `Profile` (name, handle, bio, join date, counts, `isSelf`, `isFollowing`, `followsYou`) or null |
| `getUserPosts(handle, viewerId, cursor?)`    | A page of the user's posts, newest first (paged like the home feed)              |
| `getFollowers` / `getFollowing(handle, viewerId)` | `UserListItem[]`, most recent first, at most 100                          |
| `getFollowingFeed(viewerId, cursor?)`       | A page of posts by people the viewer follows, plus their own, newest first (no reposts) |
| `getSuggestedUsers(viewerId, limit = 3)`     | "Who to follow": users the viewer doesn't follow, not themselves, most followed first |

As with posts, user ids never reach the browser: profiles and list rows carry `isSelf` and `isFollowing` instead. Handles are case-insensitive everywhere: `/u/Ada`, `/u/@ada` and `/u/ada` are the same page (with `/u/ada` as its canonical URL), and unknown handles get a not-found page.

**Server Actions** (`src/server/profile-actions.ts`, signed in only):

- `setFollowing(handle, follow)` follows or unfollows, idempotently, and returns `{ ok: true }` or `{ ok: false, error }` with `"signedOut"`, `"notFound"`, `"self"` or `"rateLimited"`.
- `updateProfile(prevState, formData)` (for `useActionState`) saves the `name` (the sign-up rules) and `bio` (up to 160 characters and 4 lines; line endings are normalized, trailing spaces dropped and blank lines collapsed to one). Problems come back as field errors, like the auth forms. Handles can't be changed.

**Caching.** Profiles, user lists and suggestions are cached per viewer like the feed, with `users` as the shared tag and `users:viewer:<id>` for one viewer's copies; a profile also carries `posts`, since it shows a post count. The Following feed and profile post lists use the feed's tags (`posts` and `posts:viewer:<id>`), so a new or deleted post reaches them the same way. Every write follows the rule the feed already uses: the person acting sees the result right away (`updateTag` on their own tags), and everyone else on their next visit (`revalidateTag(tag, "max")` on the shared tag):

| Write                     | Expires now (the actor's copies)                     | Marks stale (everyone's)  |
| ------------------------- | ---------------------------------------------------- | ------------------------- |
| Follow or unfollow        | `users:viewer:<id>`, `posts:viewer:<id>` (Following feed) | `users` (e.g. the other user's follower count) |
| Edit bio                  | `users:viewer:<id>`                                  | `users`                   |
| Edit name                 | Also `posts:viewer:<id>`, since posts show their author's name | Also `posts`     |

**Indexes.** Follower counts and the followers list read `follows_following_id_created_at_idx` (in order, so a popular account's list is never sorted in full); following counts and the Following feed's "who does the viewer follow" use the primary key; profile posts and the Following feed read `posts_author_id_created_at_id_idx`, one range per author, then merge. Suggestions count every user's followers, which suits a small community; a large one would keep a stored follower count.

**Upgrading an existing database (follows index).** Migration `0003_follows_followers_index` replaces `follows_following_id_idx` with `follows_following_id_created_at_idx`; run `npm run db:migrate`. No data changes.

## Discovery: paging, tags and search

**Paging.** Every post list (For you, Following, a profile, a tag, search results and Saved) is read 20 posts at a time (`POSTS_PAGE_SIZE`) and returns a `PostsPage`: `{ posts: Post[]; nextCursor: string | null }`, with `nextCursor` null on the last page. Pages are keyset-based, not offsets: a cursor is the sort position of the last post on a page, its time and id (base64url of `<ms>.<id>`, opaque to the browser), and the next page is everything strictly after it in (time, id) order, newest first. New or deleted posts between page loads never cause a post to be repeated or skipped. Lists are ordered by when a post was published, except Saved, which is ordered by when it was saved. Each order is a range read on an index ending in (time, id), so no page sorts the whole list (`posts_created_at_idx`, `posts_author_id_created_at_id_idx`, `post_tags_tag_created_at_post_id_idx`, `bookmarks_user_id_created_at_post_id_idx`).

Pages render the first page on the server. The browser loads the ones after it from `GET /api/posts` (`src/app/api/posts/route.ts`), through `fetchPostsPage(source, cursor)` in `src/lib/load-more.ts`:

| Source (`FeedSource`)          | Query string                         | Needs an account |
| ------------------------------ | ------------------------------------ | ---------------- |
| `{ kind: "forYou" }`           | `?source=forYou`                     | No               |
| `{ kind: "following" }`        | `?source=following`                  | Yes              |
| `{ kind: "user", handle }`     | `?source=user&handle=ada`            | No               |
| `{ kind: "tag", tag }`         | `?source=tag&tag=design`             | No               |
| `{ kind: "saved" }`            | `?source=saved`                      | Yes              |
| `{ kind: "search", q }`        | `?source=search&q=coffee`            | No               |

Each takes an optional `&cursor=…`. The response is a `PostsPage` as JSON (`Cache-Control: private, no-store`), or `{ error }` with 400 `badRequest` (unknown source, a missing, invalid, repeated or unexpected parameter), 400 `badCursor` (a cursor the server didn't issue), 401 `signedOut` or 429 `rateLimited` (with `Retry-After`). This is a Route Handler rather than a Server Action because it's a read: Next.js runs a client's Server Actions one at a time, so loading a page would wait behind (and hold up) likes and saves.

In the browser, `PagedFeed` (`src/components/feed/PagedFeed.tsx`) shows a list: the server's first page, then each page after it as the end of the list comes near (an `IntersectionObserver`), or with the **Load more** button, which is always there for keyboard and screen reader users. Loading shows placeholder posts; a failed load shows what went wrong with **Try again** (or **Log in** if the session ended), and the end of a list says so. Loaded pages are announced ("Loaded 20 more posts."), and when the button was focused, focus moves to the first new post. Posts are deduplicated by id. Loaded posts live in client state, so their likes, reposts and saves are applied there, and a deleted one is dropped. The list starts over only when its source changes. When the server re-renders the first page (after a new post, a like or a save), new posts join at the top and nothing already loaded is dropped: posts pushed off the end of the first page stay where they were, so there's no gap before the pages loaded after it. On Saved, a post you unsave stays where it is, shown as unsaved, until your next visit, so the save can be undone.

**Hashtags.** What counts as a hashtag is decided in one place, `src/lib/post-tokens.ts`, used both to render post text (`#tag` links to `/tag/<tag>`) and to index it, so a word is on a tag page exactly when it shows as a tag link. A tag is `#` followed by up to 50 letters, digits or `_` in any script, with at least one letter, not in the middle of a word (`issue#12`) or a URL. Tags are compared in a normalized form (Unicode NFC, lowercase), so `#Café` and `#CAFÉ` are one tag. `post_tags` holds one row per post and distinct tag, written in the same transaction as the post, with the post's time copied in so a tag page reads newest first straight from the index. `getTagPosts(tag, viewerId, cursor?)` reads it, and `getTrendingTags(limit = 5)` returns `{ period: "week" | "allTime"; tags: { tag, count }[] }`: the most used tags in the last 7 days, or of all time if nothing was tagged that week.

**Search.** `/search?q=…` (the header's search box) looks at the first character: `#design` lists the tag's posts, `@ada` lists people first (up to 10) and then posts with the word, and anything else lists a few people (up to 3) and the posts containing every word. `getSearchResults(q, viewerId)` returns all of that for the page, `searchPosts(q, viewerId, cursor?)` a page of posts, and `searchUsers(q, viewerId, limit)` people whose handle, name or a word of their name starts with `q`. Queries are 1 to 100 characters. The page is rate limited like `GET /api/posts` (120 searches a minute per viewer or IP, counted separately).

Post text is searched with SQLite's FTS5 full-text index (`posts_fts`, created in migration `0005_posts_search` and kept in step with `posts` by triggers), newest first. Matching folds case and accents (`cafe` finds "Café") and treats each word as a prefix (`photo` finds "photography"), except one-letter words, which match whole words only. The words are pulled out of the query and each one is quoted, so nothing typed is read as FTS5 syntax (quotes, `*`, `-`, parentheses, `AND`/`OR`/`NOT`/`NEAR`). People are matched with `LIKE`, with `%` and `_` escaped. Both scan more than a large site would want: deleting a post looks its row up in the search index by scanning it, and people search reads every user. At this size that's fine.

**Caching.** Every paged list is cached per viewer and per cursor, with the same tags as the home feed: `posts` for everyone and `posts:viewer:<id>` for one viewer. The first page is the one pages render; a later page is keyed by its cursor, a fixed position in the list, so a cached later page stays right until a write expires the tags, just like the first. Because tag pages, search results and trending tags all carry `posts`, a new or deleted post shows up in them right away (`updateTag`). Saving or unsaving a post expires the viewer's own `posts:viewer:<id>` tag, so their Saved list is current on the next request, while nobody else's cache is touched. People search is cached like the other user lists (`users` and `users:viewer:<id>`).

**Upgrading an existing database (tags and search).** Migration `0004_discovery` adds `post_tags` and widens two indexes for paging (`posts_author_id_created_at_id_idx`, `bookmarks_user_id_created_at_post_id_idx`). Migration `0005_posts_search` adds the search index and fills it from the existing posts. Hashtags are found with the same code that renders them, so they're filled by a script rather than in SQL: run `npm run db:migrate`, then `npm run db:reindex-tags` (or reset the demo content with `npm run db:setup`). Nothing existing is deleted.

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
| `npm run db:reindex-tags` | Rebuild the hashtag index from post text |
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
    post/[id]/         Post page: the post and its comments, loading skeleton, not-found page
    u/[handle]/        Profile page: profile header and the user's posts, not-found page;
                       followers/ and following/ list who follows whom
    settings/          Settings: edit your name and bio (signed in only)
    tag/[tag]/         A hashtag's posts
    search/            Search results for ?q=: people, then posts (a #tag search lists the tag's posts)
    saved/             The viewer's saved posts, newest save first (signed in only)
    api/posts/         Route handler: the next page of any post list (GET /api/posts)
    images/posts/[id]/ Route handler serving uploaded post images
    login/, signup/    Log-in and sign-up pages
    not-found.tsx      Page for unknown URLs
  components/
    header/            Site header: Header, SearchField (shows the query on /search),
                       HeaderAccount, Logo, ThemeToggle, UserMenu
    auth/              Log-in and sign-up pages: AuthCard, LoginForm, SignupForm,
                       DemoLoginForm, AuthField, AuthFormSkeleton
    feed/              Post lists: Feed, PagedFeed (loads the pages after the first: infinite
                       scroll and a Load more button), FeedSkeleton, PostCard (also the
                       expanded post on its page), PostMenu (Copy link, Delete post),
                       PostSkeleton, EmptyFeed
    post/              Post page: CommentsSection, CommentItem, CommentForm, PostPageSkeleton
    layout/            ColumnLayout: the main column, and the sidebar column from 1080px;
                       Sidebar: Who to follow over trending tags
    tags/              TrendingTags (sidebar card: this week's most used tags), TrendingSkeleton
    profile/           Profile page: ProfileHeader, ProfileSkeleton
    users/             People: UserRow, UserList, WhoToFollow (sidebar card),
                       SuggestionsBox and LatchedEmptyState (empty states that list
                       people to follow), ConnectionsPage (follower and
                       following lists), UserListSkeleton, SuggestionsSkeleton
    settings/          Settings page: ProfileForm, SettingsSkeleton
    composer/          Create post: Composer, ModalShell, PageShell, ComposerSkeleton
    ui/                Shared building blocks: Avatar, CreateButton, FollowButton, TabNav,
                       RelativeTime, FullTime, InlineScript, LiveAnnouncer, ConfirmDialog,
                       CharacterCounter, NotFoundState, and shared styles: PageCard (the
                       page card and title bar), GhostButton, Tag, Skeleton, Menu
  db/
    schema.ts          Tables: users, sessions, posts, post_images, post_tags, likes,
                       reposts, bookmarks, comments, follows (posts_fts, the search
                       index, is created by migration 0005)
    config.ts          Connection settings (DATABASE_URL, local file fallback)
    client.ts          Creates a Drizzle client
    migrations/        SQL migrations generated by drizzle-kit
    seed.ts            Seed script (npm run db:seed); data in seed-data.ts
    post-tags.ts       The post_tags rows for a post (its hashtags)
    reindex-tags.ts    Rebuilds post_tags from post text (npm run db:reindex-tags)
  proxy.ts             Session cookie renewal and an early redirect for /create, /settings and /saved
  server/              Server-only code
    db.ts              Shared database connection
    auth/              Passwords (scrypt), database sessions, the session cookie
    current-user.ts    The signed-in user (getCurrentUser, requireCurrentUser)
    auth-actions.ts    Server Actions: signUp, logIn, logInAsDemo, logOut
    rate-limit.ts      In-memory, per-instance rate limiting
    posts.ts           Paged post lists (feed, Following, profile, tag, saved), trending tags,
                       post queries, post images, feed cache tags
    cursor.ts          Page cursors: encoding and checking
    search.ts          Post search (FTS5) and the /search page's results
    feed-source.ts     Which list GET /api/posts reads, from its query string
    post-actions.ts    Server Actions: createPost, deletePost
    interaction-actions.ts  Server Actions: setLiked, setReposted, setSaved
    comments.ts        Comment queries (getComments, insertComment, deleteCommentAs)
    comment-actions.ts Server Actions: addComment, deleteComment
    post-page.ts       Data for /post/[id] (getPostPageData), 404 for unknown posts
    users.ts           Profiles, follower lists, suggestions, people search, follows, user cache tags
    profile-actions.ts Server Actions: setFollowing, updateProfile
    profile-page.ts    Data for /u/[handle] (getProfilePageData), 404 for unknown handles
    ids.ts             Id shape check for ids that come from the client
    sql.ts             Shared query helpers (viewer-dependent boolean columns)
  lib/
    posts.ts           Post, PostsPage and FeedSource types, page size
    post-tokens.ts     What counts as a @mention, #hashtag or URL in post text; tag normalizing
    search.ts          Search query parsing, search and trending result types
    load-more.ts       Loads the next page of a post list in the browser (fetchPostsPage)
    comments.ts        Comment type
    post-validation.ts Rules for new posts, shared by server and client
    comment-validation.ts  Rules for new comments, shared by server and client
    new-post-highlight.ts  One-time highlight of a just-published post in the feed
    users.ts           UserSummary, Profile, UserListItem: what client components know about users
    profile-validation.ts  Rules for profile edits (name, bio), shared by server and client
    auth-validation.ts Sign-up and log-in rules, shared by server and client
    safe-redirect.ts   Keeps the post-login `next` path on this site
    demo-account.ts    Handle of the demo account
    post-body.tsx      Turns @mentions, #hashtags and URLs in post text into links (rules in post-tokens.ts)
    post-length.ts     Character counting for the post limit
    post-image.ts      Image checks and downscaling for attached images
    draft.ts           Unsent post text kept for the browser session
    announce.ts        Screen reader announcements (used by LiveAnnouncer)
    follow-sync.ts     Keeps every Follow button for the same person in step
    suggestions-in-view.ts  Hides the sidebar's suggestions while the page lists its own
    format.ts          Follower and post counts ("1,204", "12.4K"), join dates
    focus-composer.ts  Lets the Create button focus the composer on /create
    use-hydrated.ts    Hook: true once the page has hydrated
    use-reset-on-hide.ts  Hook: remount a subtree after the router hides it
    use-menu.ts        Hook: dropdown menu keyboard and dismiss behaviour (UserMenu, PostMenu)
    theme.ts           Theme storage key and the pre-paint theme script
    time.ts            Shared time constants
public/
  mock/                Images used by the demo posts
```

Components live next to their CSS Module (`PostCard.tsx` + `PostCard.module.css`) and are imported through the `@/` alias, e.g. `@/components/feed/PostCard`.
