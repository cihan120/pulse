"use client";

import { useEffect, useRef, type Ref } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { SEARCH_QUERY_MAX_LENGTH } from "@/lib/search";
import styles from "./Header.module.css";

type SearchInputProps = {
  defaultValue?: string;
  ref?: Ref<HTMLInputElement>;
};

/** The header's search input (the form is the Header's). Also the
 *  stand-in while the current query is read. */
export function SearchInput({ defaultValue, ref }: SearchInputProps) {
  return (
    <input
      ref={ref}
      id="site-search"
      className={styles.searchInput}
      type="search"
      name="q"
      placeholder="Search..."
      autoComplete="off"
      required
      maxLength={SEARCH_QUERY_MAX_LENGTH}
      defaultValue={defaultValue}
    />
  );
}

/**
 * The search input, showing the query on /search so it can be refined.
 * Elsewhere it's cleared when the page changes. Uncontrolled: updating it
 * on navigation keeps focus and the caret where they are.
 */
export default function SearchField() {
  const pathname = usePathname();
  const q = useSearchParams().get("q");
  const value = pathname === "/search" ? (q ?? "") : "";
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = inputRef.current;
    if (input && input.value !== value) input.value = value;
  }, [value]);

  return <SearchInput ref={inputRef} defaultValue={value} />;
}
