"use client";

import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { siteConfig } from "@/config/site";
import { Logo } from "./Logo";
import { ShareSearch } from "./ShareSearch";

type NavProps = { mobile?: boolean; onNavigate?: () => void };

function NavItems({ mobile, onNavigate, pathname }: NavProps & { pathname: string | null }) {
  const isActive = (href: string) =>
    pathname !== null && (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return siteConfig.nav.map((item) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={onNavigate}
      className={
        mobile
          ? `block rounded-2xl px-4 py-3 text-base font-medium ${isActive(item.href) ? "bg-brand-light text-brand" : "text-foreground"}`
          : `rounded-full px-3 py-2 text-sm font-medium ${isActive(item.href) ? "bg-brand-light text-brand" : "text-muted hover:text-foreground"}`
      }
    >
      {item.label}
    </Link>
  ));
}

// The pathname is runtime data, so active highlighting streams in behind Suspense.
function ActiveNavItems(props: NavProps) {
  return <NavItems {...props} pathname={usePathname()} />;
}

function Nav(props: NavProps) {
  return (
    <Suspense fallback={<NavItems {...props} pathname={null} />}>
      <ActiveNavItems {...props} />
    </Suspense>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="sticky top-3 z-40 mx-3 mt-3 sm:mx-auto sm:w-[calc(100%-2rem)] sm:max-w-page">
      <div className="flex h-14 items-center justify-between gap-3 rounded-full border border-border bg-surface/85 pl-3 pr-2 shadow-lg shadow-brand/5 backdrop-blur-md">
        <Link href="/" onClick={close} className="shrink-0">
          <Logo />
        </Link>

        <div className="hidden min-w-0 max-w-xs flex-1 md:block">
          <ShareSearch />
        </div>

        <nav className="hidden shrink-0 gap-1 lg:flex">
          <Nav />
        </nav>

        <Link href="/contact" className="btn-primary hidden shrink-0 xl:inline-flex">
          Get a callback
        </Link>

        <button
          type="button"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-light text-brand lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {open && (
        <nav className="mt-2 rounded-3xl border border-border bg-surface p-2 shadow-lg lg:hidden">
          <div className="p-2 md:hidden">
            <ShareSearch onNavigate={close} />
          </div>
          <Nav mobile onNavigate={close} />
        </nav>
      )}
    </header>
  );
}
