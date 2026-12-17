// Guest personalization form for an event reservation. Public: every action is
// checked against the private token on the guest's own form. No sign-in needed.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import {
  fileBlockReason, isClosed, isDirectImageLink, isLinkExpired, ownsPath, printCopyBlockReason, safeFileName,
  type IntakeFile,
} from "./rules.ts";
import { HOROSCOPE_SIGNS } from "./rules.ts";

const BUCKET = "event-intake-uploads";
const PREVIEW_SECONDS = 3600;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Token = z.string().regex(/^[a-f0-9]{48}$/);
const Answers = z.object({
  favorite_colors: z.string().trim().max(300).default(""),
  color_no_preference: z.boolean().default(false),
  horoscope: z.enum(["", ...HOROSCOPE_SIGNS]).default(""),
  words: z.string().trim().max(4000).default(""),
  something_specific: z.string().trim().max(4000).default(""),
  links: z.array(z.string().trim().max(600).refine(isDirectImageLink, "Please use a direct link to a JPEG or PNG image, or upload the image instead.")).max(10).default([]),
  no_materials: z.boolean().default(false),
});
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("get"), token: Token }),
  z.object({ action: z.literal("save"), token: Token, answers: Answers }),
  z.object({ action: z.literal("upload_url"), token: Token, name: z.string().min(1).max(200), type: z.string().max(100), size: z.number().int().positive(), print_copy: z.boolean().default(false) }),
  z.object({ action: z.literal("add_file"), token: Token, path: z.string().max(400), print_path: z.string().max(400).nullish() }),
  z.object({ action: z.literal("remove_file"), token: Token, path: z.string().max(400) }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.issues[0]?.message || "Invalid request", fields: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;
    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
      auth: { persistSession: false },
    });

    const { data: form } = await admin
      .from("event_intake_forms")
      .select("id, answers, files, submitted_at, first_opened_at, event_tickets!inner(id, status, attendee_first_name, attendee_email, buyer_first_name, buyer_email, is_gift, stripe_payment_intent_id, event_id), events!inner(title, starts_at, intake_closes_at, intake_max_images, intake_max_links)")
      .eq("access_token", body.token)
      .maybeSingle();
    const ticket: any = form?.event_tickets;
    const event: any = form?.events;
    if (!form || !["paid", "checked_in"].includes(ticket?.status) || isLinkExpired(event?.starts_at, Date.now())) {
      return json({ error: "This link is not active." }, 404);
    }

    const closed = isClosed(event.intake_closes_at, Date.now());
    const files: IntakeFile[] = Array.isArray(form.files) ? (form.files as IntakeFile[]) : [];
    const maxImages = Number(event.intake_max_images ?? 5);
    const maxLinks = Number(event.intake_max_links ?? 2);

    // Other seats in the same purchase that have no email of their own, so the
    // person who reserved them can fill in (or pass on) each guest's form.
    const party = async () => {
      if (!ticket.stripe_payment_intent_id) return [];
      const { data: rows } = await admin
        .from("event_intake_forms")
        .select("access_token, created_at, event_tickets!inner(status, attendee_first_name, attendee_email, buyer_first_name, buyer_email, is_gift, stripe_payment_intent_id, created_at)")
        .eq("event_tickets.stripe_payment_intent_id", ticket.stripe_payment_intent_id)
        .eq("event_tickets.event_id", ticket.event_id)
        .in("event_tickets.status", ["paid", "checked_in"]);
      const own = (ticket.attendee_email || "").trim().toLowerCase();
      const buyer = (ticket.buyer_email || "").trim().toLowerCase();
      // A guest who has her own email sees only her own form.
      if (own && own !== buyer) return [];
      const seats = (rows ?? [])
        .filter((r: any) => {
          const e = (r.event_tickets.attendee_email || "").trim().toLowerCase();
          return !e || e === buyer;
        })
        .sort((a: any, b: any) => Number(a.event_tickets.is_gift) - Number(b.event_tickets.is_gift)
          || String(a.event_tickets.created_at).localeCompare(String(b.event_tickets.created_at)));
      if (seats.length < 2) return [];
      return seats.map((r: any, i: number) => ({
        token: r.access_token,
        label: r.event_tickets.attendee_first_name || (r.event_tickets.is_gift ? `Guest ${i + 1}` : r.event_tickets.buyer_first_name) || `Guest ${i + 1}`,
      }));
    };

    const view = async (f: IntakeFile[] = files, answers = form.answers, submitted = form.submitted_at) => {
      const previewPaths = f.map((x) => x.print_path || (/hei[cf]$/i.test(x.type) ? null : x.path));
      const wanted = previewPaths.filter(Boolean) as string[];
      const signed = new Map<string, string>();
      if (wanted.length) {
        const { data } = await admin.storage.from(BUCKET).createSignedUrls(wanted, PREVIEW_SECONDS);
        for (const s of data ?? []) if (s.path && s.signedUrl) signed.set(s.path, s.signedUrl);
      }
      return {
        // A guest seat bought by someone else shows no name the buyer did not give.
        first_name: ticket.attendee_first_name || (ticket.is_gift ? "" : ticket.buyer_first_name) || "",
        event_title: event.title,
        starts_at: event.starts_at,
        closes_at: event.intake_closes_at,
        closed,
        max_images: maxImages,
        max_links: maxLinks,
        answers,
        submitted_at: submitted,
        files: f.map((x, i) => ({ path: x.path, name: x.name, preview_url: previewPaths[i] ? signed.get(previewPaths[i] as string) ?? null : null })),
        party: await party(),
      };
    };

    if (body.action === "get") {
      if (!form.first_opened_at) {
        await admin.from("event_intake_forms").update({ first_opened_at: new Date().toISOString() }).eq("id", form.id).is("first_opened_at", null);
      }
      return json(await view());
    }
    if (closed) return json({ error: "Requests are closed.", closed: true }, 409);
    const now = new Date().toISOString();

    if (body.action === "save") {
      if (body.answers.links.length > maxLinks) return json({ error: `You can add up to ${maxLinks} image links.` }, 400);
      const { error } = await admin.from("event_intake_forms")
        .update({ answers: body.answers, submitted_at: now, guest_updated_at: now, updated_at: now }).eq("id", form.id);
      if (error) throw error;
      return json(await view(files, body.answers, now));
    }

    if (body.action === "upload_url") {
      const reason = body.print_copy
        ? printCopyBlockReason({ type: body.type, size: body.size })
        : fileBlockReason(files.length, maxImages, { type: body.type, size: body.size });
      if (reason) return json({ error: reason }, 400);
      const path = `${form.id}/${body.print_copy ? "print/" : ""}${crypto.randomUUID()}-${safeFileName(body.name)}`;
      const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error) throw error;
      return json({ path, upload_token: data.token });
    }

    // Paths must sit inside this guest's own folder.
    if (!ownsPath(form.id, body.path)) return json({ error: "Invalid file" }, 400);
    const name = body.path.slice(form.id.length + 1);
    const stored = async (folder: string, objectName: string) => {
      const { data: found } = await admin.storage.from(BUCKET).list(folder, { search: objectName, limit: 5 });
      return (found ?? []).find((o: any) => o.name === objectName) ?? null;
    };

    if (body.action === "add_file") {
      if (files.some((f) => f.path === body.path)) return json(await view());
      const obj: any = await stored(form.id, name);
      if (!obj) return json({ error: "That image did not finish uploading. Please try again." }, 400);
      const meta: any = obj.metadata ?? {};
      let reason = fileBlockReason(files.length, maxImages, { type: String(meta.mimetype ?? ""), size: Number(meta.size ?? 0) });
      let printPath: string | null = null;
      if (!reason && body.print_path) {
        if (!ownsPath(form.id, body.print_path, true)) return json({ error: "Invalid file" }, 400);
        const copy: any = await stored(`${form.id}/print`, body.print_path.slice(form.id.length + 7));
        const cm: any = copy?.metadata ?? {};
        reason = copy ? printCopyBlockReason({ type: String(cm.mimetype ?? ""), size: Number(cm.size ?? 0) }) : "That image did not finish uploading. Please try again.";
        printPath = body.print_path;
      }
      if (reason) {
        await admin.storage.from(BUCKET).remove([body.path, ...(body.print_path && ownsPath(form.id, body.print_path, true) ? [body.print_path] : [])]);
        return json({ error: reason }, 400);
      }
      const next = [...files, { path: body.path, name: name.slice(37), size: Number(meta.size), type: String(meta.mimetype), print_path: printPath }];
      const { error } = await admin.from("event_intake_forms")
        .update({ files: next, guest_updated_at: now, updated_at: now }).eq("id", form.id);
      if (error) throw error;
      return json(await view(next));
    }

    // remove_file
    const gone = files.find((f) => f.path === body.path);
    const next = files.filter((f) => f.path !== body.path);
    await admin.storage.from(BUCKET).remove([body.path, ...(gone?.print_path ? [gone.print_path] : [])]);
    const { error } = await admin.from("event_intake_forms")
      .update({ files: next, guest_updated_at: now, updated_at: now }).eq("id", form.id);
    if (error) throw error;
    return json(await view(next));
  } catch (e) {
    console.error("event-intake error", (e as Error).message);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
