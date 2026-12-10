import Link from "next/link";
import { CalendarDays, Pencil } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import FollowButton from "@/components/ui/FollowButton";
import { formatCount, formatMonthYear } from "@/lib/format";
import type { Profile } from "@/lib/users";
import tag from "@/components/ui/Tag.module.css";
import styles from "./ProfileHeader.module.css";

type ProfileHeaderProps = {
  profile: Profile;
  signedIn: boolean;
};

/**
 * Who the person is: avatar, name, handle, bio, join date and follow
 * counts, with Follow (or Edit profile on your own). In the DOM the
 * identity comes before the action, so screen readers hear who this is
 * first; the grid puts the button beside the avatar.
 */
export default function ProfileHeader({ profile, signedIn }: ProfileHeaderProps) {
  const { handle, counts } = profile;
  const nameId = `profile-${handle}-name`;

  return (
    <section className={styles.profile} aria-labelledby={nameId}>
      <div className={styles.avatar}>
        <Avatar name={profile.name} handle={handle} size="lg" />
      </div>

      <div className={styles.identity}>
        <h1 id={nameId} className={styles.name}>
          {profile.name}
        </h1>
        <p className={styles.handleRow}>
          <span className={styles.handle}>@{handle}</span>
          {profile.followsYou && !profile.isSelf && (
            <span className={tag.tag}>Follows you</span>
          )}
        </p>
        {profile.bio ? (
          <p className={styles.bio}>{profile.bio}</p>
        ) : (
          profile.isSelf && (
            <p className={styles.addBio}>
              <Link href="/settings" className={styles.addBioLink}>
                Add a bio
              </Link>
            </p>
          )
        )}
        <p className={styles.joined}>
          <CalendarDays size={16} aria-hidden="true" />
          <span>
            Joined{" "}
            <time dateTime={profile.joinedAt}>{formatMonthYear(profile.joinedAt)}</time>
          </span>
        </p>
      </div>

      <div className={styles.action}>
        {profile.isSelf ? (
          <Link href="/settings" className={styles.edit}>
            <Pencil size={16} aria-hidden="true" />
            Edit profile
          </Link>
        ) : (
          <FollowButton
            handle={handle}
            initialFollowing={profile.isFollowing}
            signedIn={signedIn}
            size="md"
          />
        )}
      </div>

      <p className={styles.stats}>
        <Link href={`/u/${handle}/following`} className={styles.stat}>
          <strong className={styles.statCount}>{formatCount(counts.following)}</strong>{" "}
          following
        </Link>
        <Link href={`/u/${handle}/followers`} className={styles.stat}>
          <strong className={styles.statCount}>{formatCount(counts.followers)}</strong>{" "}
          {counts.followers === 1 ? "follower" : "followers"}
        </Link>
      </p>
    </section>
  );
}
