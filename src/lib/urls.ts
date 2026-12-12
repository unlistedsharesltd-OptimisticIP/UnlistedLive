// Public URL patterns for share and sector pages. Share URLs carry a keyword suffix;
// next.config.ts 301-redirects the old /shares/{slug} form to it. Never change these once live.

export const SHARE_URL_SUFFIX = "-unlisted-share-price";

export const shareUrl = (slug: string) => `/shares/${slug}${SHARE_URL_SUFFIX}`;

/** The share slug inside a /shares/[slug] route param, or null if the param lacks the suffix. */
export const slugFromParam = (param: string) =>
  param.endsWith(SHARE_URL_SUFFIX) ? param.slice(0, -SHARE_URL_SUFFIX.length) : null;

export const sectorSlug = (sector: string) =>
  sector
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const sectorUrl = (sector: string) => `/sectors/${sectorSlug(sector)}`;
