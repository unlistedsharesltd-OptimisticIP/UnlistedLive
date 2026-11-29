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

/** Sends one page view per route change to /api/track. Render inside <Suspense>. */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    // Don't let local development visits pollute the live analytics.
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) return;
    const width = window.innerWidth;
    const payload = JSON.stringify({
      path: pathname,
      visitorId: dailyVisitorId(),
      source: getStoredSource(),
      referrerHost: externalReferrer(),
      device: width < 768 ? "mobile" : width < 1024 ? "tablet" : "desktop",
    });
    if (!navigator.sendBeacon?.("/api/track", new Blob([payload], { type: "application/json" }))) {
      fetch("/api/track", { method: "POST", body: payload, keepalive: true }).catch(() => {});
    }
  }, [pathname]);

  return null;
}
