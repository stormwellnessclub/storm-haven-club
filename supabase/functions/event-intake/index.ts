// Guest print-request form for an event reservation. Public: every action is
// checked against the private token on the guest's own form. No sign-in needed.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { fileBlockReason, isClosed, isWebLink, MAX_LINKS, safeFileName, SIGNS, type IntakeFile } from "./rules.ts";

const BUCKET = "event-intake-uploads";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Token = z.string().regex(/^[a-f0-9]{48}$/);
const Answers = z.object({
  favorite_color: z.string().trim().max(200).default(""),
  horoscope: z.union([z.enum(SIGNS), z.literal("")]).default(""),
  links: z.array(z.string().trim().max(500).refine(isWebLink, "Please enter a full web link")).max(MAX_LINKS).default([]),
  notes: z.string().trim().max(2000).default(""),
});
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("get"), token: Token }),
  z.object({ action: z.literal("save"), token: Token, answers: Answers }),
  z.object({ action: z.literal("upload_url"), token: Token, name: z.string().min(1).max(200), type: z.string().max(100), size: z.number().int().positive() }),
  z.object({ action: z.literal("add_file"), token: Token, path: z.string().max(400) }),
  z.object({ action: z.literal("remove_file"), token: Token, path: z.string().max(400) }),
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid request", fields: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;
    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
      auth: { persistSession: false },
    });

    const { data: form } = await admin
      .from("event_intake_forms")
      .select("id, answers, files, submitted_at, event_tickets!inner(status, attendee_first_name, buyer_first_name, is_gift), events!inner(title, starts_at, intake_closes_at)")
      .eq("access_token", body.token)
      .maybeSingle();
    const ticket: any = form?.event_tickets;
    const event: any = form?.events;
    if (!form || ticket?.status !== "paid") return json({ error: "This link is not active." }, 404);

    const closed = isClosed(event.intake_closes_at, Date.now());
    const files: IntakeFile[] = Array.isArray(form.files) ? (form.files as IntakeFile[]) : [];
    const view = (f: IntakeFile[] = files, answers = form.answers, submitted = form.submitted_at) => ({
      // A guest seat bought by someone else shows no name the buyer did not give.
      first_name: ticket.attendee_first_name || (ticket.is_gift ? "" : ticket.buyer_first_name) || "",
      event_title: event.title,
      starts_at: event.starts_at,
      closes_at: event.intake_closes_at,
      closed,
      answers,
      submitted_at: submitted,
      files: f.map((x) => ({ path: x.path, name: x.name })),
    });

    if (body.action === "get") return json(view());
    if (closed) return json({ error: "Requests are closed.", closed: true }, 409);

    if (body.action === "save") {
      const now = new Date().toISOString();
      const { error } = await admin.from("event_intake_forms")
        .update({ answers: body.answers, submitted_at: now, updated_at: now }).eq("id", form.id);
      if (error) throw error;
      return json(view(files, body.answers, now));
    }

    if (body.action === "upload_url") {
      const reason = fileBlockReason(files.length, { type: body.type, size: body.size });
      if (reason) return json({ error: reason }, 400);
      const path = `${form.id}/${crypto.randomUUID()}-${safeFileName(body.name)}`;
      const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error) throw error;
      return json({ path, upload_token: data.token });
    }

    // Paths must sit inside this guest's own folder.
    if (!body.path.startsWith(`${form.id}/`) || body.path.includes("..")) return json({ error: "Invalid file" }, 400);
    const name = body.path.slice(form.id.length + 1);

    if (body.action === "add_file") {
      if (files.some((f) => f.path === body.path)) return json(view());
      const { data: found } = await admin.storage.from(BUCKET).list(form.id, { search: name, limit: 5 });
      const obj = (found ?? []).find((o: any) => o.name === name);
      if (!obj) return json({ error: "That file did not finish uploading. Please try again." }, 400);
      const meta: any = obj.metadata ?? {};
      const reason = fileBlockReason(files.length, { type: String(meta.mimetype ?? ""), size: Number(meta.size ?? 0) });
      if (reason) {
        await admin.storage.from(BUCKET).remove([body.path]);
        return json({ error: reason }, 400);
      }
      const next = [...files, { path: body.path, name: name.slice(37), size: Number(meta.size), type: String(meta.mimetype) }];
      const { error } = await admin.from("event_intake_forms")
        .update({ files: next, updated_at: new Date().toISOString() }).eq("id", form.id);
      if (error) throw error;
      return json(view(next));
    }

    // remove_file
    const next = files.filter((f) => f.path !== body.path);
    await admin.storage.from(BUCKET).remove([body.path]);
    const { error } = await admin.from("event_intake_forms")
      .update({ files: next, updated_at: new Date().toISOString() }).eq("id", form.id);
    if (error) throw error;
    return json(view(next));
  } catch (e) {
    console.error("event-intake error", (e as Error).message);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
