"use client";

import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { siteConfig } from "@/config/site";
import { Logo } from "./Logo";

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
    <header className="sticky top-3 z-40 mx-3 mt-3 sm:mx-auto sm:w-[calc(100%-2rem)] sm:max-w-6xl">
      <div className="flex h-14 items-center justify-between rounded-full border border-border bg-surface/85 pl-3 pr-2 shadow-lg shadow-brand/5 backdrop-blur-md">
        <Link href="/" onClick={close}>
          <Logo />
        </Link>

        <nav className="hidden gap-1 lg:flex">
          <Nav />
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {/* /admin sends signed-out visitors to the login page, then back to the dashboard. */}
          <Link href="/admin" className="btn-outline px-4 py-2 text-sm">
            Admin login
          </Link>
          <Link href="/contact" className="btn-primary hidden xl:inline-flex">
            Get a callback
          </Link>
        </div>

        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-light text-brand lg:hidden"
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
          <Nav mobile onNavigate={close} />
          <Link href="/admin" onClick={close} className="btn-outline mt-2 w-full">
            Admin login
          </Link>
        </nav>
      )}
    </header>
  );
}
