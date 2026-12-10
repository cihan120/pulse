import { Suspense } from "react";
import Form from "next/form";
import Link from "next/link";
import { Search } from "lucide-react";
import Logo from "@/components/header/Logo";
import SearchField, { SearchInput } from "@/components/header/SearchField";
import ThemeToggle from "@/components/header/ThemeToggle";
import HeaderAccount, {
  AccountPlaceholder,
} from "@/components/header/HeaderAccount";
import CreateButton from "@/components/ui/CreateButton";
import styles from "./Header.module.css";

export default function Header() {
  return (
    <header>
      <nav className={styles.nav}>
        <Link className={styles.brand} href="/">
          <Logo size={35} />
        </Link>
        {/* GET /search?q=…, navigating client-side. */}
        <Form action="/search" role="search" className={styles.search}>
          <label htmlFor="site-search" className="visuallyHidden">
            Search
          </label>
          <Search className={styles.searchIcon} size={18} aria-hidden="true" />
          {/* Reads the URL: the query shows on /search. */}
          <Suspense fallback={<SearchInput />}>
            <SearchField />
          </Suspense>
        </Form>
        <div className={styles.actions}>
          <ThemeToggle />
          {/* Session-dependent: streams in; the rest of the header is static. */}
          <Suspense fallback={<AccountPlaceholder />}>
            <HeaderAccount />
          </Suspense>
          <CreateButton compact className={styles.create} />
        </div>
      </nav>
    </header>
  );
}
