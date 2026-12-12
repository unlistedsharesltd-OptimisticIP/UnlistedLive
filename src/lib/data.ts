import { cacheLife, cacheTag } from "next/cache";
import { getPublicClient } from "./supabase/public";
import type { Article, PricePoint, Share } from "./types";

// Public, cached reads. CMS server actions call updateTag("shares"/"articles")
// so edits show immediately; cacheLife ("hours") is a backstop for changes
// made directly in Supabase, kept long so cached pages are rarely rebuilt.

function client() {
  const supabase = getPublicClient();
  if (!supabase) console.warn("Supabase env vars missing — public pages render without data.");
  return supabase;
}

export async function getShares(): Promise<Share[]> {
  "use cache";
  cacheTag("shares");
  cacheLife("hours");
  const supabase = client();
  if (!supabase) return [];
  const { data, error } = await supabase.from("shares").select("*").eq("enabled", true).order("name");
  if (error) throw error;
  return data as Share[];
}

export async function getShareBySlug(slug: string): Promise<Share | null> {
  "use cache";
  cacheTag("shares");
  cacheLife("hours");
  const supabase = client();
  if (!supabase) return null;
  const { data, error } = await supabase.from("shares").select("*").eq("slug", slug).eq("enabled", true).maybeSingle();
  if (error) throw error;
  return data as Share | null;
}

/** Where a slug that is no longer live should go: a share's new slug, "" for a removed
 * share (send to /shares), or null if the slug was never used. */
export async function getShareRedirect(slug: string): Promise<string | null> {
  "use cache";
  cacheTag("shares");
  cacheLife("hours");
  const supabase = client();
  if (!supabase) return null;
  const { data, error } = await supabase.from("share_redirects").select("new_slug").eq("old_slug", slug).maybeSingle();
  // Missing table (SQL not run yet) behaves like "no redirect".
  if (error || !data) return null;
  return data.new_slug ?? "";
}

export async function getPriceHistory(shareId: string): Promise<PricePoint[]> {
  "use cache";
  cacheTag("shares");
  cacheLife("hours");
  const supabase = client();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("share_price_history")
    .select("price, recorded_at")
    .eq("share_id", shareId)
    .order("recorded_at");
  if (error) throw error;
  return (data ?? []).map((p) => ({ price: Number(p.price), recorded_at: p.recorded_at }));
}

export async function getPublishedArticles(): Promise<Article[]> {
  "use cache";
  cacheTag("articles");
  cacheLife("hours");
  const supabase = client();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .eq("published", true)
    .order("published_at", { ascending: false });
  if (error) throw error;
  return data as Article[];
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  "use cache";
  cacheTag("articles");
  cacheLife("hours");
  const supabase = client();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("articles")
    .select("*")
    .eq("slug", slug)
    .eq("published", true)
    .maybeSingle();
  if (error) throw error;
  return data as Article | null;
}
