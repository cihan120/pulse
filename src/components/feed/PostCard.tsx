"use client";

import {
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  Heart,
  MessageCircle,
  Repeat2,
  type LucideIcon,
} from "lucide-react";
import PostMenu from "@/components/feed/PostMenu";
import Avatar from "@/components/ui/Avatar";
import FullTime from "@/components/ui/FullTime";
import RelativeTime from "@/components/ui/RelativeTime";
import { announce } from "@/lib/announce";
import { renderPostBody } from "@/lib/post-body";
import type { Post } from "@/lib/posts";
import { loginPath } from "@/lib/safe-redirect";
import {
  setLiked,
  setReposted,
  setSaved,
  type InteractionResult,
} from "@/server/interaction-actions";
import styles from "./PostCard.module.css";

/* ---------- Helpers ---------- */

const compactNumber = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** "Like", "Like, 1 like", "Like, 1,234 likes". */
function actionLabel(action: string, count: number, noun: string) {
  if (count <= 0) return action;
  return `${action}, ${count.toLocaleString("en")} ${noun}${count === 1 ? "" : "s"}`;
}

/* ---------- Reactions ---------- */

export type Reactions = Pick<Post, "liked" | "reposted" | "saved">;
type Reaction = keyof Reactions;

const REACTION_ACTIONS: Record<
  Reaction,
  (postId: string, on: boolean) => Promise<InteractionResult>
> = {
  liked: setLiked,
  reposted: setReposted,
  saved: setSaved,
};

/** Announced when a toggle fails, by reaction and direction. */
const REACTION_FAILURES: Record<Reaction, { on: string; off: string }> = {
  liked: { on: "Couldn't like the post.", off: "Couldn't remove your like." },
  reposted: { on: "Couldn't repost.", off: "Couldn't undo your repost." },
  saved: {
    on: "Couldn't save the post.",
    off: "Couldn't remove the post from your saved posts.",
  },
};

function reactionFailure(
  reaction: Reaction,
  on: boolean,
  error: "notFound" | "rateLimited" | null,
) {
  if (error === "notFound") return "This post is no longer available.";
  if (error === "rateLimited") {
    return "You're doing that too fast. Wait a moment and try again.";
  }
  const { on: onText, off: offText } = REACTION_FAILURES[reaction];
  return `${on ? onText : offText} Try again.`;
}

/* ---------- Actions ---------- */

type ToggleActionProps = {
  variant: "like" | "repost" | "save";
  icon: LucideIcon;
  label: string;
  pressed: boolean;
  count?: number;
  onToggle: () => void;
};

function ToggleAction({
  variant,
  icon: Icon,
  label,
  pressed,
  count = 0,
  onToggle,
}: ToggleActionProps) {
  // Only animate after the user has interacted, so posts that are already
  // liked/saved/reposted don't animate on load.
  const [animate, setAnimate] = useState(false);

  return (
    <button
      type="button"
      className={`${styles.action} ${styles[variant]} ${count > 0 ? "" : styles.iconOnly}`}
      aria-label={label}
      aria-pressed={pressed}
      data-animate={animate || undefined}
      onClick={() => {
        setAnimate(true);
        onToggle();
      }}
    >
      <Icon className={styles.icon} size={18} strokeWidth={2} aria-hidden="true" />
      {count > 0 && (
        <span className={styles.count} aria-hidden="true">
          {compactNumber.format(count)}
        </span>
      )}
    </button>
  );
}

/* ---------- Media ---------- */

function PostMedia({
  image,
  eager,
}: {
  image: NonNullable<Post["image"]>;
  eager: boolean;
}) {
  const [failed, setFailed] = useState(false);
  // Clamp between 4:5 (portrait) and 2:1 (panorama); the image is cropped to fit.
  const ratio = Math.min(2, Math.max(0.8, image.width / image.height));

  return (
    <div className={styles.media} style={{ aspectRatio: ratio }}>
      {failed ? (
        <span className={styles.mediaError}>Image unavailable</span>
      ) : (
        <Image
          className={styles.image}
          src={image.src}
          alt={image.alt}
          fill
          sizes="(max-width: 599px) 100vw, 536px"
          // SVGs skip the optimizer (Next's recommended alternative to
          // images.dangerouslyAllowSVG); raster images are still optimized.
          unoptimized={image.src.endsWith(".svg")}
          // First image in the feed is a likely LCP candidate: don't lazy-load it.
          // (`priority` is deprecated in Next 16; `preload` isn't used because the
          // LCP element differs by viewport.)
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

/* ---------- Card ---------- */

type PostCardProps = {
  post: Post;
  /** Load this post's image eagerly (first image in the feed). */
  eagerImage?: boolean;
  /** Just published by the user: tint the card once. */
  isNew?: boolean;
  /** There's a viewer. When false, reacting or commenting goes to log-in. */
  signedIn?: boolean;
  /**
   * "feed": clamped body, the whole card opens the post. "detail": the
   * post's own page: full text, larger type, full timestamp, not clickable
   * as a whole; deleting it goes back to the feed.
   */
  variant?: "feed" | "detail";
  /** Called once the viewer has deleted this post (feed variant; the
   *  detail variant goes back to the feed). */
  onDeleted?: () => void;
  /** Called once a like, repost or save has been stored. A post the
   *  server page doesn't re-render (one loaded with "Load more") keeps its
   *  new state through this; see PagedFeed. */
  onReacted?: (change: Partial<Reactions>) => void;
};

export default function PostCard({
  post,
  eagerImage = false,
  isNew = false,
  signedIn = false,
  variant = "feed",
  onDeleted,
  onReacted,
}: PostCardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { id, author, counts } = post;
  const detail = variant === "detail";

  // Shown in place of the server values while a toggle is in flight. When
  // the action's re-rendered page arrives with fresh props, these fall back
  // to them; on a failure (no re-render), they fall back to the old ones.
  const [reactions, setOptimisticReactions] = useOptimistic<
    Reactions,
    Partial<Reactions>
  >(
    { liked: post.liked, reposted: post.reposted, saved: post.saved },
    (current, change) => ({ ...current, ...change }),
  );
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const bodyRef = useRef<HTMLParagraphElement>(null);

  // Optimistic counts: the server count adjusted by the pending toggle. Both
  // come from the same props, so a fresh render never counts a toggle twice.
  const likes = counts.likes + Number(reactions.liked) - Number(post.liked);
  const reposts =
    counts.reposts + Number(reactions.reposted) - Number(post.reposted);

  const nameId = `post-${id}-name`;
  const timeId = `post-${id}-time`;
  const bodyId = `post-${id}-body`;
  const postHref = `/post/${id}`;
  const commentsHref = `${postHref}#comments`;
  const profileHref = `/u/${author.handle}`;
  const clamped = !detail && !expanded;

  // Show "Show more" only when the clamped body actually overflows. Measured
  // after mount, whenever the box resizes (viewport width) and once web fonts
  // have loaded (a font swap can change line count without resizing the
  // clamped box). Only measured while clamped: when expanded nothing overflows,
  // and updating then would unmount "Show less" and drop keyboard focus.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    let active = true;
    const measure = () => {
      if (!active || !body.classList.contains(styles.clamped)) return;
      setOverflows(body.scrollHeight > body.clientHeight + 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    document.fonts?.ready.then(measure);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);

  function goToLogin() {
    router.push(loginPath(pathname));
  }

  // Rapid toggles each start their own transition; the last one decides
  // the optimistic value, and Server Actions run one at a time in order, so
  // the final server state matches the last click.
  function toggle(reaction: Reaction) {
    if (!signedIn) {
      goToLogin();
      return;
    }
    const next = !reactions[reaction];
    startTransition(async () => {
      setOptimisticReactions({ [reaction]: next });
      let result: InteractionResult | null;
      try {
        result = await REACTION_ACTIONS[reaction](id, next);
      } catch {
        result = null;
      }
      if (result?.ok) {
        if (onReacted) startTransition(() => onReacted({ [reaction]: next }));
        return;
      }
      if (result?.error === "signedOut") {
        goToLogin();
        return;
      }
      announce(reactionFailure(reaction, next, result?.error ?? null));
    });
  }

  function isFromInteractive(target: EventTarget) {
    // The menu panel and the delete dialog render inside the card.
    return (
      target instanceof Element &&
      target.closest("a, button, [role='menu'], dialog") !== null
    );
  }

  function openInNewTab() {
    window.open(postHref, "_blank", "noopener");
  }

  // Whole-card click: a pointer convenience only. Keyboard and screen reader
  // users reach the post through the timestamp link.
  function onClick(event: MouseEvent<HTMLElement>) {
    if (isFromInteractive(event.target)) return;
    if (window.getSelection()?.toString()) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      openInNewTab();
      return;
    }
    router.push(postHref);
  }

  function onAuxClick(event: MouseEvent<HTMLElement>) {
    if (event.button !== 1 || isFromInteractive(event.target)) return;
    openInNewTab();
  }

  const name = (
    <h2 className={styles.name} id={nameId}>
      <Link href={profileHref} className={styles.nameLink}>
        {author.name}
      </Link>
    </h2>
  );
  const handle = <span className={styles.handle}>@{author.handle}</span>;

  return (
    <article
      className={`${styles.post} ${detail ? styles.detail : ""}`}
      aria-labelledby={`${nameId} ${timeId}`}
      data-new={isNew || undefined}
      onClick={detail ? undefined : onClick}
      onAuxClick={detail ? undefined : onAuxClick}
    >
      <Link
        href={profileHref}
        className={styles.avatarLink}
        tabIndex={-1}
        aria-hidden="true"
      >
        <Avatar name={author.name} handle={author.handle} size="post" />
      </Link>

      <div className={styles.content}>
        <header className={styles.meta}>
          {detail ? (
            <div className={styles.identity}>
              {name}
              {handle}
            </div>
          ) : (
            <>
              {name}
              {handle}
              <span className={styles.dot} aria-hidden="true">
                ·
              </span>
              <Link href={postHref} className={styles.timeLink}>
                <RelativeTime id={timeId} dateTime={post.createdAt} />
              </Link>
            </>
          )}
          <PostMenu
            postId={id}
            authorName={author.name}
            isOwn={post.isOwn}
            // On its own page the post is gone: back to the feed.
            onDeleted={detail ? () => router.replace("/") : onDeleted}
          />
        </header>

        <p
          ref={bodyRef}
          id={bodyId}
          className={`${styles.body} ${clamped ? styles.clamped : ""}`}
        >
          {renderPostBody(post.body, styles.link)}
        </p>

        {!detail && (overflows || expanded) && (
          <button
            type="button"
            className={styles.showMore}
            aria-expanded={expanded}
            aria-controls={bodyId}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}

        {post.image && <PostMedia image={post.image} eager={eagerImage} />}

        {detail && (
          <p className={styles.timestamp}>
            <FullTime id={timeId} dateTime={post.createdAt} />
          </p>
        )}

        <div className={styles.actions} role="group" aria-label="Post actions">
          <ToggleAction
            variant="like"
            icon={Heart}
            label={actionLabel("Like", likes, "like")}
            pressed={reactions.liked}
            count={likes}
            onToggle={() => toggle("liked")}
          />
          <Link
            // Signed out: log in first, then land on the comments.
            href={signedIn ? commentsHref : loginPath(commentsHref)}
            className={`${styles.action} ${styles.comment} ${counts.comments > 0 ? "" : styles.iconOnly}`}
            aria-label={actionLabel("Comment", counts.comments, "comment")}
          >
            <MessageCircle
              className={styles.icon}
              size={18}
              strokeWidth={2}
              aria-hidden="true"
            />
            {counts.comments > 0 && (
              <span className={styles.count} aria-hidden="true">
                {compactNumber.format(counts.comments)}
              </span>
            )}
          </Link>
          <ToggleAction
            variant="repost"
            icon={Repeat2}
            label={actionLabel("Repost", reposts, "repost")}
            pressed={reactions.reposted}
            count={reposts}
            onToggle={() => toggle("reposted")}
          />
          <ToggleAction
            variant="save"
            icon={Bookmark}
            label="Save"
            pressed={reactions.saved}
            onToggle={() => toggle("saved")}
          />
        </div>
      </div>
    </article>
  );
}
