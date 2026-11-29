"use server";

import { Resend } from "resend";
import { getPublicClient } from "@/lib/supabase/public";
import type { EnquiryType } from "@/lib/types";

export type LeadFormState = { ok: boolean; message: string } | null;

const ENQUIRY_TYPES: EnquiryType[] = ["share_enquiry", "sell_esop", "contact"];
const ENQUIRY_LABELS: Record<EnquiryType, string> = {
  share_enquiry: "Share enquiry / callback",
  sell_esop: "Sell ESOP enquiry",
  contact: "General contact",
};

const field = (fd: FormData, key: string, max = 500) => String(fd.get(key) ?? "").trim().slice(0, max);

export async function submitLead(_prev: LeadFormState, fd: FormData): Promise<LeadFormState> {
  // Honeypot: bots fill hidden fields; pretend success.
  if (field(fd, "website")) return { ok: true, message: "Thank you! We'll call you back shortly." };

  const enquiryType = field(fd, "enquiry_type") as EnquiryType;
  const lead = {
    enquiry_type: enquiryType,
    name: field(fd, "name", 120),
    phone: field(fd, "phone", 20),
    email: field(fd, "email", 200) || null,
    share_id: field(fd, "share_id", 36) || null,
    company_name: field(fd, "company_name", 200) || null,
    quantity: field(fd, "quantity", 50) || null,
    message: field(fd, "message", 2000) || null,
    source: field(fd, "source", 100) || null,
    page_path: field(fd, "page_path", 300) || null,
    side: ["buy", "sell"].includes(field(fd, "side", 4)) ? field(fd, "side", 4) : null,
  };

  if (!ENQUIRY_TYPES.includes(enquiryType)) return { ok: false, message: "Invalid enquiry type." };
  if (!lead.name) return { ok: false, message: "Please enter your name." };
  if (!/^[+\d][\d\s-]{6,18}$/.test(lead.phone)) return { ok: false, message: "Please enter a valid phone number." };
  if (lead.email && !/^\S+@\S+\.\S+$/.test(lead.email)) return { ok: false, message: "Please enter a valid email." };

  const supabase = getPublicClient();
  if (!supabase) return { ok: false, message: "Service not configured. Please contact us by phone or WhatsApp." };

  const { error } = await supabase.from("leads").insert(lead);
  if (error) {
    console.error("Lead insert failed", error);
    return { ok: false, message: "Something went wrong. Please try again or reach us on WhatsApp." };
  }

  await notifyAdmin(lead, ENQUIRY_LABELS[enquiryType]);
  return { ok: true, message: "Thank you! Our team will call you back shortly." };
}

async function notifyAdmin(lead: Record<string, string | null>, typeLabel: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !to || !from) {
    console.warn("Lead saved but email alert skipped: RESEND_API_KEY / ADMIN_NOTIFICATION_EMAIL / RESEND_FROM_EMAIL not set.");
    return;
  }

  const fields: [string, string | null][] = [
    ["Name", lead.name],
    ["Phone", lead.phone],
    ["Email", lead.email],
    ["Wants to", lead.side ? lead.side.toUpperCase() : null],
    ["Company / share", lead.company_name],
    ["Quantity", lead.quantity],
    ["Message", lead.message],
    ["Source", lead.source],
    ["Page", lead.page_path],
  ];
  const filled = fields.filter((f): f is [string, string] => !!f[1]);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const leadsUrl = `${site}/admin/leads`;
  // Visitor-supplied text goes into HTML, so escape it.
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;color:#0f172a">
  <h2 style="margin:0 0 4px;color:#0b3d91">${esc(typeLabel)}</h2>
  <p style="margin:0 0 16px;color:#5b6474">New enquiry from the website</p>
  <table style="border-collapse:collapse;width:100%;font-size:14px">
    ${filled
      .map(
        ([k, v]) =>
          `<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;color:#5b6474;width:140px;vertical-align:top">${esc(k)}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;white-space:pre-wrap">${k === "Phone" ? `<a href="tel:${esc(v.replace(/\s/g, ""))}">${esc(v)}</a>` : esc(v)}</td></tr>`,
      )
      .join("")}
  </table>
  <p style="margin:20px 0"><a href="${esc(leadsUrl)}" style="background:#0b3d91;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">View all leads</a></p>
  <p style="font-size:12px;color:#5b6474">${lead.email ? "Reply to this email to respond to the visitor directly." : "No email given — call the visitor back."}</p>
</div>`;
  const text = `${typeLabel}\n\n${filled.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nView all leads: ${leadsUrl}`;

  try {
    const { error } = await new Resend(apiKey).emails.send({
      from,
      to,
      replyTo: lead.email ?? undefined,
      subject: `New ${lead.side ? `${lead.side.toUpperCase()} ` : ""}enquiry: ${lead.name}${lead.company_name ? ` — ${lead.company_name}` : ""}`,
      html,
      text,
    });
    if (error) console.error("Lead email failed", error);
  } catch (e) {
    // The lead is already saved; never fail the visitor's submission on email errors.
    console.error("Lead email failed", e);
  }
}
