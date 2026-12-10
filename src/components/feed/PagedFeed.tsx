"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import Feed from "@/components/feed/Feed";
import type { Reactions } from "@/components/feed/PostCard";
import PostSkeleton from "@/components/feed/PostSkeleton";
import { announce } from "@/lib/announce";
import {
  fetchPostsPage,
  PostsPageError,
  type PostsPageErrorCode,
} from "@/lib/load-more";
import {
  POSTS_PAGE_SIZE,
  type FeedSource,
  type Post,
  type PostsPage,
} from "@/lib/posts";
import { loginPath } from "@/lib/safe-redirect";
import { useResetOnHide } from "@/lib/use-reset-on-hide";
import styles from "./PagedFeed.module.css";

/* ---------- Paged feed ----------
   A Feed that starts with the server's first page and loads the pages
   after it from GET /api/posts (fetchPostsPage): automatically when the
   end of the list comes near, or with the "Load more" button, which is
   always there for keyboard and screen reader users (and if the observer
   never fires). Posts loaded here live in client state, so this component
   keeps them current itself: a like, repost or save updates them, and a
   deleted one is dropped. */

/** Start loading this far before the end of the list scrolls into view. */
const PRELOAD_MARGIN = "0px 0px 800px 0px";

type LoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; code: PostsPageErrorCode };

type PagesState = {
  /** The list these pages belong to (and, for kept lists, the visit). */
  key: string;
  /** Counts restarts, so a load in flight for an earlier list is stopped. */
  version: number;
  /** The server's first page as last rendered. */
  server: PostsPage;
  /** The first page as shown: the server's, plus posts kept for the visit. */
  first: Post[];
  /** Pages loaded on the client. */
  more: Post[];
  /** The cursor after `more`; undefined until a page has loaded (the
   *  server page's cursor applies until then). */
  cursor: string | null | undefined;
  /** Deleted by the viewer during this visit. */
  removed: ReadonlySet<string>;
  /** Unsaved by the viewer during this visit, with keepForVisit. */
  kept: ReadonlySet<string>;
  load: LoadState;
};

const IDLE: LoadState = { status: "idle" };
const NONE: ReadonlySet<string> = new Set();

function initialPages(key: string, server: PostsPage, version = 0): PagesState {
  return {
    key,
    version,
    server,
    first: server.posts,
    more: [],
    cursor: undefined,
    removed: NONE,
    kept: NONE,
    load: IDLE,
  };
}

/**
 * The first page after the server re-rendered it as `next`: its posts,
 * then the ones that were at the end of `previous` and have dropped off
 * it (pushed down by new posts at the top). Those come before the pages
 * loaded on the client, so keeping them leaves no gap; a post that left
 * the middle of the page (deleted) is gone.
 */
function mergeFirstPage(previous: Post[], next: Post[]): Post[] {
  const nextIds = new Set(next.map((post) => post.id));
  let lastShared = -1;
  previous.forEach((post, index) => {
    if (nextIds.has(post.id)) lastShared = index;
  });
  return [...next, ...previous.slice(lastShared + 1).filter((post) => !nextIds.has(post.id))];
}

/**
 * The server's posts, with the `kept` posts of `previous` still where they
 * were (after the post that came before them). Their server entries, if
 * any, are ignored: saving a post again moves it to the top of Saved, but
 * it shouldn't jump away from under the pointer.
 */
function keepPosts(previous: Post[], next: Post[], kept: ReadonlySet<string>) {
  const result = next.filter((post) => !kept.has(post.id));
  previous.forEach((post, index) => {
    if (!kept.has(post.id)) return;
    let at = 0;
    for (let before = index - 1; before >= 0; before--) {
      const found = result.findIndex(({ id }) => id === previous[before].id);
      if (found !== -1) {
        at = found + 1;
        break;
      }
    }
    result.splice(at, 0, post);
  });
  return result;
}

/** Identifies a list: two sources with the same key list the same posts. */
function sourceKey(source: FeedSource): string {
  switch (source.kind) {
    case "user":
      return `user:${source.handle}`;
    case "tag":
      return `tag:${source.tag}`;
    case "search":
      return `search:${source.q}`;
    default:
      return source.kind;
  }
}

/** `post` after the viewer's reaction `change`, with its counts adjusted. */
function withReaction(post: Post, change: Partial<Reactions>): Post {
  const next = { ...post, ...change };
  return {
    ...next,
    counts: {
      ...post.counts,
      likes: post.counts.likes + Number(next.liked) - Number(post.liked),
      reposts: post.counts.reposts + Number(next.reposted) - Number(post.reposted),
    },
  };
}

function patchPost(posts: Post[], id: string, change: Partial<Reactions>) {
  return posts.map((post) => (post.id === id ? withReaction(post, change) : post));
}

const ERROR_MESSAGES: Record<PostsPageErrorCode, string> = {
  signedOut: "You've been signed out. Log in to see more posts.",
  rateLimited: "You're loading posts too fast. Wait a moment, then try again.",
  badCursor: "Couldn't load more posts.",
  badRequest: "Couldn't load more posts.",
  network: "Couldn't load more posts. Check your connection and try again.",
};

type PagedFeedProps = {
  /** The list, for loading the pages after the first. */
  source: FeedSource;
  /** The first page, rendered on the server. */
  page: PostsPage;
  /** There's a viewer; signed-out reactions go to log-in. */
  signedIn: boolean;
  /** As in Feed. */
  bare?: boolean;
  /** As in Feed: shown when there are no posts. */
  empty?: ReactNode;
  /**
   * Keep posts the viewer unsaves here until the next visit. For Saved:
   * unsaving drops a post from the server's list, but it stays in place
   * (shown as unsaved) so the save can be undone.
   */
  keepForVisit?: boolean;
};

/**
 * The posts of `source`, the server's first page followed by the pages
 * loaded after it. Starts over when the source changes (and, with
 * keepForVisit, on the next visit). When the server re-renders the first
 * page (after a post, like, save or delete), new posts join at the top and
 * everything already loaded stays (see mergeFirstPage).
 */
export default function PagedFeed({
  source,
  page,
  signedIn,
  bare = false,
  empty,
  keepForVisit = false,
}: PagedFeedProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const generation = useResetOnHide();
  const key = `${sourceKey(source)}${keepForVisit ? `#${generation}` : ""}`;

  const [state, setState] = useState(() => initialPages(key, page));
  const controllerRef = useRef<AbortController | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);
  /** After a load the viewer asked for: the post (or "end") to focus. */
  const focusAfterLoadRef = useRef<string | null>(null);

  // Starting over for another list (or visit), or taking in a re-rendered
  // first page (adjusting state while rendering, so a stale list is never
  // shown). A re-render follows every like or save, so it must never lose
  // the pages loaded so far: new posts go on top and nothing is dropped.
  let pages = state;
  if (state.key !== key) {
    pages = initialPages(key, page, state.version + 1);
  } else if (state.server !== page) {
    const first = mergeFirstPage(state.first, page.posts);
    pages = {
      ...state,
      server: page,
      first: keepForVisit ? keepPosts(state.first, first, state.kept) : first,
    };
  }
  if (pages !== state) setState(pages);

  const seen = new Set<string>();
  const posts = [...pages.first, ...pages.more].filter((post) => {
    if (seen.has(post.id) || pages.removed.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });
  const nextCursor = pages.cursor === undefined ? pages.server.nextCursor : pages.cursor;
  const loading = pages.load.status === "loading";
  const failed = pages.load.status === "error" ? pages.load.code : null;
  const canLoad = nextCursor !== null && !loading && failed === null;

  // A load in flight belongs to this list: stop it when the list starts
  // over, unmounts, or is hidden (a page kept in the background).
  useEffect(() => {
    return () => {
      const controller = controllerRef.current;
      if (!controller) return;
      controllerRef.current = null;
      controller.abort();
      setState((current) =>
        current.load.status === "loading" ? { ...current, load: IDLE } : current,
      );
    };
  }, [pages.version]);

  async function loadMore() {
    if (controllerRef.current || nextCursor === null) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    // A page for this list only: dropped if the list starts over meanwhile.
    const { version } = pages;
    setState((current) => ({ ...current, load: { status: "loading" } }));

    try {
      const result = await fetchPostsPage(source, nextCursor, {
        signal: controller.signal,
      });
      if (controllerRef.current !== controller) return;
      controllerRef.current = null;

      const fresh = result.posts.filter((post) => !seen.has(post.id));
      // Keyboard and screen reader users asked for these posts: take them
      // to the first one (the button is now below all of them).
      if (document.activeElement === buttonRef.current) {
        focusAfterLoadRef.current = fresh[0]?.id ?? "end";
      }
      setState((current) =>
        current.version !== version
          ? current
          : {
              ...current,
              more: [...current.more, ...fresh],
              cursor: result.nextCursor,
              load: IDLE,
            },
      );
      if (fresh.length > 0) {
        announce(`Loaded ${fresh.length} more ${fresh.length === 1 ? "post" : "posts"}.`);
      } else if (result.nextCursor === null) {
        announce("You're all caught up.");
      }
    } catch (error) {
      if (controllerRef.current !== controller) return;
      controllerRef.current = null;
      const code = error instanceof PostsPageError ? error.code : "network";
      setState((current) =>
        current.version !== version ? current : { ...current, load: { status: "error", code } },
      );
      announce(ERROR_MESSAGES[code]);
    }
  }

  const onNearEnd = useEffectEvent(() => {
    loadMore();
  });

  // Infinite scroll: load the next page as the end of the list comes near.
  // A new observer after each page reports right away, so a short page
  // that leaves the end in view loads the next one too. Not after an
  // error: that waits for "Try again".
  useEffect(() => {
    const footer = footerRef.current;
    if (!canLoad || !footer) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onNearEnd();
      },
      { rootMargin: PRELOAD_MARGIN },
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, [canLoad, nextCursor]);

  // Move focus once the posts the viewer asked for are on the page.
  useEffect(() => {
    const target = focusAfterLoadRef.current;
    if (!target) return;
    focusAfterLoadRef.current = null;
    if (target === "end") {
      (endRef.current ?? buttonRef.current)?.focus();
      return;
    }
    const list = footerRef.current?.closest("section") ?? document;
    list.querySelector<HTMLElement>(`a[href="/post/${target}"]`)?.focus();
  }, [posts.length]);

  function onPostDeleted(id: string) {
    setState((current) => ({ ...current, removed: new Set(current.removed).add(id) }));
  }

  /** Loaded and kept posts don't get fresh props from the server: apply
   *  the change to them. (The server's own posts already have it, or will
   *  be replaced with ones that do.) */
  function onPostReacted(id: string, change: Partial<Reactions>) {
    setState((current) => ({
      ...current,
      first: patchPost(current.first, id, change),
      more: patchPost(current.more, id, change),
      kept:
        keepForVisit && change.saved === false
          ? new Set(current.kept).add(id)
          : current.kept,
    }));
  }

  const query = searchParams.toString();
  const here = query ? `${pathname}?${query}` : pathname;
  const reachedEnd =
    nextCursor === null &&
    posts.length > 0 &&
    (pages.cursor !== undefined || posts.length >= POSTS_PAGE_SIZE);

  let footer: ReactNode = null;
  if (failed !== null || nextCursor !== null || reachedEnd) {
    footer = (
      <>
        {loading && (
          <>
            <PostSkeleton />
            <PostSkeleton />
          </>
        )}
        <div ref={footerRef} className={styles.footer}>
          {failed !== null && <p className={styles.error}>{ERROR_MESSAGES[failed]}</p>}
          {failed === "signedOut" ? (
            <Link href={loginPath(here)} className={styles.button}>
              Log in
            </Link>
          ) : nextCursor !== null ? (
            // One button for every state, so keyboard focus stays on it.
            // Not `disabled` while loading: that would drop focus.
            <button
              ref={buttonRef}
              type="button"
              className={styles.button}
              aria-disabled={loading || undefined}
              onClick={loadMore}
            >
              {loading && (
                <Loader2 className={styles.spinner} size={18} aria-hidden="true" />
              )}
              {loading ? "Loading…" : failed !== null ? "Try again" : "Load more"}
            </button>
          ) : (
            <p ref={endRef} className={styles.end} tabIndex={-1}>
              You&apos;re all caught up
            </p>
          )}
        </div>
      </>
    );
  }

  return (
    <Feed
      bare={bare}
      posts={posts}
      signedIn={signedIn}
      empty={empty}
      footer={footer}
      onPostDeleted={onPostDeleted}
      onPostReacted={onPostReacted}
    />
  );
}
