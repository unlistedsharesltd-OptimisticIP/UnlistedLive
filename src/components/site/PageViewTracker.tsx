"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { getStoredSource } from "./SourceTracker";

const KEY = "oip_daily_visitor";

/** Random ID that changes every day: counts daily unique visitors without cookies. */
function dailyVisitorId(): string {
  // Rotate on the IST calendar day, matching how the dashboard buckets visits.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved?.day === today && typeof saved.id === "string") return saved.id;
    const id = crypto.randomUUID();
    localStorage.setItem(KEY, JSON.stringify({ day: today, id }));
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

function externalReferrer(): string {
  try {
    const host = document.referrer ? new URL(document.referrer).hostname : "";
    return host && host !== window.location.hostname ? host.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
}

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor/i;

// Rough country from the browser's time zone (no IP lookup needed).
const TZ_COUNTRY: Record<string, string> = {
  "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Dubai": "AE", "Asia/Singapore": "SG",
  "Asia/Riyadh": "SA", "Asia/Qatar": "QA", "Asia/Kuwait": "KW", "Asia/Muscat": "OM",
  "Europe/London": "GB", "America/New_York": "US", "America/Chicago": "US",
  "America/Denver": "US", "America/Los_Angeles": "US", "America/Toronto": "CA",
  "Australia/Sydney": "AU", "Australia/Melbourne": "AU",
};

/**
 * Sends one page view per route change straight to Supabase (anon insert,
 * allowed by RLS), so tracking uses no hosting requests. Render inside <Suspense>.
 */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    // Don't let local development visits pollute the live analytics.
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key || navigator.webdriver || BOT.test(navigator.userAgent)) return;
    const width = window.innerWidth;
    fetch(`${url}/rest/v1/page_views`, {
      method: "POST",
      keepalive: true,
      headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        path: pathname.slice(0, 300),
        visitor_id: dailyVisitorId(),
        source: getStoredSource() || null,
        referrer_host: externalReferrer().slice(0, 120) || null,
        country: TZ_COUNTRY[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? null,
        device: width < 768 ? "mobile" : width < 1024 ? "tablet" : "desktop",
      }),
    }).catch(() => {});
  }, [pathname]);

  return null;
}
