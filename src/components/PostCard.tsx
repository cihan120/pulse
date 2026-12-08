"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  type LucideIcon,
} from "lucide-react";
import Avatar from "@/components/Avatar";
import RelativeTime from "@/components/RelativeTime";
import type { Post } from "@/lib/mock-posts";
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

// Mentions/hashtags must not start mid-word (emails, "issue#12"), and a
// mention longer than 30 chars isn't a mention at all. One capture group, so
// split() still interleaves text and tokens.
const TOKEN_PATTERN =
  /((?<![\w@])@\w{1,30}(?!\w)|(?<![\w&])#\w+|https?:\/\/\S+)/;
const TRAILING_PUNCTUATION = ".,!?;:)]}'\"";
const URL_DISPLAY_LENGTH = 30;

/** Splits sentence punctuation off a URL, keeping balanced ")" as in
 *  https://en.wikipedia.org/wiki/Foo_(bar). */
function splitTrailing(part: string): [url: string, trailing: string] {
  let end = part.length;
  while (end > 0 && TRAILING_PUNCTUATION.includes(part[end - 1])) {
    if (part[end - 1] === ")") {
      const head = part.slice(0, end);
      const opens = head.split("(").length - 1;
      const closes = head.split(")").length - 1;
      if (opens >= closes) break;
    }
    end--;
  }
  return [part.slice(0, end), part.slice(end)];
}

/** Turns @mentions, #hashtags and URLs in plain text into links. */
function renderBody(body: string): ReactNode[] {
  // With a capture group, odd indexes are the matched tokens.
  return body.split(TOKEN_PATTERN).flatMap((part, index): ReactNode[] => {
    if (index % 2 === 0) return part ? [part] : [];

    if (part.startsWith("@")) {
      const handle = part.slice(1);
      return [
        <Link key={index} href={`/u/${handle}`} className={styles.link}>
          {part}
        </Link>,
      ];
    }

    if (part.startsWith("#")) {
      return [
        <Link
          key={index}
          href={`/search?q=${encodeURIComponent(part)}`}
          className={styles.link}
        >
          {part}
        </Link>,
      ];
    }

    // URL: keep sentence punctuation after it as plain text.
    const [url, trailing] = splitTrailing(part);
    const display = url.replace(/^https?:\/\//, "");
    // Nothing after the scheme (e.g. "https://..."): not a real link.
    if (!display) return [part];
    return [
      <a
        key={index}
        href={url}
        className={styles.link}
        target="_blank"
        rel="noopener noreferrer"
        title={url}
      >
        {display.length > URL_DISPLAY_LENGTH
          ? `${display.slice(0, URL_DISPLAY_LENGTH)}…`
          : display}
      </a>,
      trailing,
    ].filter(Boolean);
  });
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
};

export default function PostCard({ post, eagerImage = false }: PostCardProps) {
  const router = useRouter();
  const { id, author, counts } = post;

  const [liked, setLiked] = useState(post.liked);
  const [reposted, setReposted] = useState(post.reposted);
  const [saved, setSaved] = useState(post.saved);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const bodyRef = useRef<HTMLParagraphElement>(null);

  // Optimistic counts: adjust the server count by the local toggle.
  const likes = counts.likes + Number(liked) - Number(post.liked);
  const reposts = counts.reposts + Number(reposted) - Number(post.reposted);

  const nameId = `post-${id}-name`;
  const timeId = `post-${id}-time`;
  const bodyId = `post-${id}-body`;
  const postHref = `/post/${id}`;
  const profileHref = `/u/${author.handle}`;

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

  function isFromInteractive(target: EventTarget) {
    return target instanceof Element && target.closest("a, button") !== null;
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

  return (
    <article
      className={styles.post}
      aria-labelledby={`${nameId} ${timeId}`}
      onClick={onClick}
      onAuxClick={onAuxClick}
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
          <h2 className={styles.name} id={nameId}>
            <Link href={profileHref} className={styles.nameLink}>
              {author.name}
            </Link>
          </h2>
          <span className={styles.handle}>@{author.handle}</span>
          <span className={styles.dot} aria-hidden="true">
            ·
          </span>
          <Link href={postHref} className={styles.timeLink}>
            <RelativeTime id={timeId} dateTime={post.createdAt} />
          </Link>
          {/* Menu not built yet; aria-haspopup is added once it exists. */}
          <button
            type="button"
            className={styles.more}
            aria-label={`More options for ${author.name}'s post`}
          >
            <MoreHorizontal size={18} aria-hidden="true" />
          </button>
        </header>

        <p
          ref={bodyRef}
          id={bodyId}
          className={`${styles.body} ${expanded ? "" : styles.clamped}`}
        >
          {renderBody(post.body)}
        </p>

        {(overflows || expanded) && (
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

        <div className={styles.actions} role="group" aria-label="Post actions">
          <ToggleAction
            variant="like"
            icon={Heart}
            label={actionLabel("Like", likes, "like")}
            pressed={liked}
            count={likes}
            onToggle={() => setLiked((value) => !value)}
          />
          <Link
            href={`${postHref}#comments`}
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
            pressed={reposted}
            count={reposts}
            onToggle={() => setReposted((value) => !value)}
          />
          <ToggleAction
            variant="save"
            icon={Bookmark}
            label="Save"
            pressed={saved}
            onToggle={() => setSaved((value) => !value)}
          />
        </div>
      </div>
    </article>
  );
}
