import styles from "./page.module.css";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import UserMenu from "@/components/UserMenu";

export default function Home() {
  return (
    <div className={styles.header}>
      <nav className={styles.navigations}>
        <Link className={styles.brand} href={"/"}>
          <Logo size={35} />
        </Link>
        <form role="search" className={styles.search}>
          <label htmlFor="site-search" className={styles.visuallyHidden}>
            Search
          </label>
          <Search className={styles.searchIcon} size={18} aria-hidden="true" />
          <input
            id="site-search"
            className={styles.searchInput}
            type="search"
            name="q"
            placeholder="Search..."
            autoComplete="off"
          />
        </form>
        <div className={styles.actions}>
          <ThemeToggle />
          <UserMenu />
          <Link className={styles.createPost} href={"/create"}>
            <Plus size={18} aria-hidden="true" />
            <span className={styles.createLabel}>Create</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
