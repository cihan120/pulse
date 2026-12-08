import Link from "next/link";
import { Search } from "lucide-react";
import Logo from "@/components/header/Logo";
import ThemeToggle from "@/components/header/ThemeToggle";
import UserMenu from "@/components/header/UserMenu";
import CreateButton from "@/components/ui/CreateButton";
import styles from "./Header.module.css";

export default function Header() {
  return (
    <header>
      <nav className={styles.nav}>
        <Link className={styles.brand} href="/">
          <Logo size={35} />
        </Link>
        <form role="search" className={styles.search}>
          <label htmlFor="site-search" className="visuallyHidden">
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
          <CreateButton compact className={styles.create} />
        </div>
      </nav>
    </header>
  );
}
