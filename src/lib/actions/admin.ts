"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getAdmin, getServerClient } from "@/lib/supabase/server";
import { parseShareInput } from "@/lib/share-input";
import { slugify } from "@/lib/format";

export type ActionState = { ok: boolean; message: string } | null;

async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin.supabase;
}

const dbError = (e: { code?: string; message: string }) =>
  e.code === "23505" ? "A record with this slug or ISIN already exists." : e.message;

// --- Auth ------------------------------------------------------------------

export async function signIn(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await getServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(fd.get("email") ?? ""),
    password: String(fd.get("password") ?? ""),
  });
  if (error) return { ok: false, message: "Invalid email or password." };
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) {
    await supabase.auth.signOut();
    return { ok: false, message: "This account does not have admin access." };
  }
  redirect("/admin");
}

export async function signOut() {
  const supabase = await getServerClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// --- Shares ----------------------------------------------------------------

export async function saveShare(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const parsed = parseShareInput(Object.fromEntries(fd));
  if ("error" in parsed) return { ok: false, message: parsed.error };

  // Price changes are appended to share_price_history by a DB trigger.
  const { error } = id
    ? await supabase.from("shares").update(parsed.data).eq("id", id)
    : await supabase.from("shares").insert(parsed.data);
  if (error) return { ok: false, message: dbError(error) };

  updateTag("shares");
  redirect("/admin/shares");
}

export async function deleteShare(id: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from("shares").delete().eq("id", id);
  if (error) throw new Error(error.message);
  updateTag("shares");
  redirect("/admin/shares");
}

/** Show or hide shares on the public site. */
export async function setSharesEnabled(ids: string[], enabled: boolean): Promise<{ ok: boolean; message: string }> {
  const supabase = await requireAdmin();
  if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== "string")) {
    return { ok: false, message: "No shares selected." };
  }
  const { data, error } = await supabase.from("shares").update({ enabled: enabled === true }).in("id", ids).select("id");
  if (error) return { ok: false, message: error.message };
  updateTag("shares");
  const n = data?.length ?? 0;
  return { ok: true, message: `${n} share${n === 1 ? "" : "s"} ${enabled ? "enabled" : "disabled"}.` };
}

/** Show or hide shares in the home page's Featured section. */
export async function setSharesFeatured(ids: string[], featured: boolean): Promise<{ ok: boolean; message: string }> {
  const supabase = await requireAdmin();
  if (!Array.isArray(ids) || ids.length === 0 || ids.some((id) => typeof id !== "string")) {
    return { ok: false, message: "No shares selected." };
  }
  const { data, error } = await supabase.from("shares").update({ featured: featured === true }).in("id", ids).select("id");
  if (error) return { ok: false, message: error.message };
  updateTag("shares");
  const n = data?.length ?? 0;
  return { ok: true, message: `${n} share${n === 1 ? "" : "s"} ${featured ? "featured" : "unfeatured"}.` };
}

export type PriceUpdateResult = { ok: boolean; message: string; errors: string[]; updated: string[] };

/** Today's date in India (YYYY-MM-DD). */
const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/**
 * Bulk indicative-price update. Each change is logged to price history by the DB trigger.
 * With a past `date` (YYYY-MM-DD, IST) the prices are recorded as that day's history entry instead,
 * replacing any entry already on that day. The current price only changes if that day is now the
 * share's most recent entry.
 */
export async function updatePrices(updates: { id: string; price: number }[], date?: string): Promise<PriceUpdateResult> {
  const supabase = await requireAdmin();
  const today = todayIST();
  const day = date || today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || day > today || day < "2000-01-01") {
    return { ok: false, message: "Pick a valid date that is not in the future.", errors: [], updated: [] };
  }
  if (day !== today) return updateHistoricPrices(updates, day);

  if (!Array.isArray(updates) || updates.length === 0) {
    return { ok: false, message: "No price changes to save.", errors: [], updated: [] };
  }
  if (updates.length > 500) return { ok: false, message: "Too many updates at once.", errors: [], updated: [] };

  const errors: string[] = [];
  const valid = updates.filter((u) => {
    const ok = typeof u.id === "string" && Number.isFinite(u.price) && u.price > 0 && u.price < 1e9;
    if (!ok) errors.push(`Invalid price for one row (${String(u.price)}).`);
    return ok;
  });

  const results = await Promise.all(
    valid.map(async (u) => {
      const { data, error } = await supabase
        .from("shares")
        .update({ indicative_price: Math.round(u.price * 100) / 100 })
        .eq("id", u.id)
        .select("id, name")
        .maybeSingle();
      if (error) errors.push(error.message);
      else if (!data) errors.push("A share was not found (it may have been deleted).");
      return data?.id as string | undefined;
    }),
  );
  const updated = results.filter((id): id is string => !!id);

  if (updated.length) updateTag("shares");
  return {
    ok: errors.length === 0,
    message: updated.length
      ? `Saved ${updated.length} price${updated.length === 1 ? "" : "s"}. The public pages and charts are updated.`
      : "No prices were saved.",
    errors,
    updated,
  };
}

async function updateHistoricPrices(updates: { id: string; price: number }[], day: string): Promise<PriceUpdateResult> {
  const supabase = await requireAdmin();
  if (!Array.isArray(updates) || updates.length === 0) {
    return { ok: false, message: "No price changes to save.", errors: [], updated: [] };
  }
  if (updates.length > 500) return { ok: false, message: "Too many updates at once.", errors: [], updated: [] };

  const dayStart = new Date(`${day}T00:00:00+05:30`);
  const nextDay = new Date(dayStart.getTime() + 86_400_000);
  const recordedAt = new Date(`${day}T12:00:00+05:30`).toISOString(); // midday IST on the chosen day
  const errors: string[] = [];
  let currentChanged = 0;

  const results = await Promise.all(
    updates.map(async (u): Promise<string | undefined> => {
      if (typeof u.id !== "string" || !Number.isFinite(u.price) || u.price <= 0 || u.price >= 1e9) {
        errors.push(`Invalid price for one row (${String(u.price)}).`);
        return;
      }
      const price = Math.round(u.price * 100) / 100;
      const { data: share } = await supabase.from("shares").select("id, name, indicative_price").eq("id", u.id).maybeSingle();
      if (!share) {
        errors.push("A share was not found (it may have been deleted).");
        return;
      }
      const fail = (e: { message: string } | null) => {
        if (e) errors.push(`${share.name}: ${e.message}`);
        return !!e;
      };

      // One entry per day: replace whatever was recorded on that day.
      const del = await supabase
        .from("share_price_history")
        .delete()
        .eq("share_id", u.id)
        .gte("recorded_at", dayStart.toISOString())
        .lt("recorded_at", nextDay.toISOString());
      if (fail(del.error)) return;

      const { count } = await supabase
        .from("share_price_history")
        .select("id", { count: "exact", head: true })
        .eq("share_id", u.id)
        .gte("recorded_at", nextDay.toISOString());
      const isLatest = (count ?? 0) === 0;

      if (isLatest && Number(share.indicative_price) !== price) {
        // Becomes the newest entry, so it is also the current price. The trigger logs it "now";
        // move that entry back to the chosen day.
        const upd = await supabase.from("shares").update({ indicative_price: price }).eq("id", u.id);
        if (fail(upd.error)) return;
        const { data: logged } = await supabase
          .from("share_price_history")
          .select("id")
          .eq("share_id", u.id)
          .order("recorded_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (logged && fail((await supabase.from("share_price_history").update({ recorded_at: recordedAt }).eq("id", logged.id)).error)) return;
        currentChanged++;
      } else {
        const ins = await supabase.from("share_price_history").insert({ share_id: u.id, price, recorded_at: recordedAt });
        if (fail(ins.error)) return;
      }
      return u.id;
    }),
  );
  const updated = results.filter((id): id is string => !!id);

  if (updated.length) updateTag("shares");
  const label = new Date(`${day}T12:00:00+05:30`).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  return {
    ok: errors.length === 0,
    message: updated.length
      ? `Saved ${updated.length} price${updated.length === 1 ? "" : "s"} for ${label}.` +
        (currentChanged ? ` ${currentChanged} became the current price because no later price exists.` : " Current prices are unchanged.")
      : "No prices were saved.",
    errors,
    updated,
  };
}

export type ImportResult = { ok: boolean; message: string; errors: string[] };

export async function importShares(rows: Record<string, unknown>[]): Promise<ImportResult> {
  const supabase = await requireAdmin();
  if (!Array.isArray(rows) || rows.length === 0) return { ok: false, message: "No rows found.", errors: [] };
  if (rows.length > 200) return { ok: false, message: "Import at most 200 rows at a time.", errors: [] };

  const errors: string[] = [];
  const valid = rows.flatMap((row, i) => {
    const r = parseShareInput(row);
    if ("error" in r) {
      errors.push(`Row ${i + 1}: ${r.error}`);
      return [];
    }
    return [r.data];
  });
  if (errors.length) return { ok: false, message: "Nothing imported — fix these rows and retry.", errors };

  const { error } = await supabase.from("shares").upsert(valid, { onConflict: "slug" });
  if (error) return { ok: false, message: dbError(error), errors: [] };

  updateTag("shares");
  return { ok: true, message: `Imported ${valid.length} share(s). Existing slugs were updated.`, errors: [] };
}

// --- Articles --------------------------------------------------------------

export async function saveArticle(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const title = String(fd.get("title") ?? "").trim();
  if (!title) return { ok: false, message: "Title is required." };
  const published = fd.get("published") === "on";
  const existingPublishedAt = String(fd.get("published_at") ?? "") || null;

  const article = {
    title,
    slug: slugify(String(fd.get("slug") ?? "") || title),
    excerpt: String(fd.get("excerpt") ?? "").trim(),
    content: String(fd.get("content") ?? ""),
    cover_image_url: String(fd.get("cover_image_url") ?? "").trim() || null,
    published,
    published_at: published ? (existingPublishedAt ?? new Date().toISOString()) : existingPublishedAt,
  };

  const { error } = id
    ? await supabase.from("articles").update(article).eq("id", id)
    : await supabase.from("articles").insert(article);
  if (error) return { ok: false, message: dbError(error) };

  updateTag("articles");
  redirect("/admin/articles");
}

export async function deleteArticle(id: string) {
  const supabase = await requireAdmin();
  const { error } = await supabase.from("articles").delete().eq("id", id);
  if (error) throw new Error(error.message);
  updateTag("articles");
  redirect("/admin/articles");
}
