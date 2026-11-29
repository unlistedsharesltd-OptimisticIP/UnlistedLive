import { getPublicClient } from "@/lib/supabase/public";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor/i;
const DEVICES = ["mobile", "tablet", "desktop"];

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Country code from Netlify's edge geo headers (absent locally). */
function countryOf(req: Request): string | null {
  const geo = req.headers.get("x-nf-geo");
  if (geo) {
    try {
      const code = JSON.parse(Buffer.from(geo, "base64").toString("utf8"))?.country?.code;
      if (typeof code === "string") return code.slice(0, 2).toUpperCase();
    } catch {
      // fall through
    }
  }
  const header = req.headers.get("x-country");
  return header ? header.slice(0, 2).toUpperCase() : null;
}

/** Records one page view. Always answers 204 so tracking never affects visitors. */
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  if (BOT.test(req.headers.get("user-agent") ?? "")) return done;

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return done;
  }

  const path = clean(body.path, 300);
  const visitorId = clean(body.visitorId, 40);
  if (!path.startsWith("/") || path.startsWith("/admin") || !visitorId) return done;

  const device = clean(body.device, 10);
  const supabase = getPublicClient();
  if (!supabase) return done;

  const { error } = await supabase.from("page_views").insert({
    path,
    visitor_id: visitorId,
    source: clean(body.source, 100) || null,
    referrer_host: clean(body.referrerHost, 120) || null,
    country: countryOf(req),
    device: DEVICES.includes(device) ? device : null,
  });
  if (error) console.error("page view insert failed", error.message);
  return done;
}
