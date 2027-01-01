// Gives a trainer, class instructor or spa therapist a working sign-in and emails them
// a link to choose their own password. The link goes only to the address on their staff
// record, and an existing account keeps its password until they choose a new one.

export type TeamKind = "instructor" | "therapist";

const SITE = "https://stormwellnessclub.com";

// deno-lint-ignore no-explicit-any
type Client = any;

export class TeamLoginError extends Error {}

export async function sendTeamLogin(supabase: Client, kind: TeamKind, id: string) {
  const table = kind === "therapist" ? "spa_therapists" : "instructors";
  const { data: person, error } = await supabase.from(table).select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!person) throw new TeamLoginError("That team member could not be found.");
  if (!person.is_active) throw new TeamLoginError("This person is marked inactive. Make them active first.");
  const email = String(person.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new TeamLoginError("Add a valid email address for this person first.");
  const firstName = String(person.first_name ?? person.full_name ?? "").trim().split(/\s+/)[0] || "there";

  const passwordLink = () => supabase.auth.admin.generateLink({
    type: "recovery", email, options: { redirectTo: `${SITE}/update-password` },
  });
  let link = await passwordLink();
  let created = false;
  if (link.error) {
    const { error: createError } = await supabase.auth.admin.createUser({
      email,
      password: `${crypto.randomUUID()}!Aa1`,
      email_confirm: true,
      user_metadata: { first_name: firstName, last_name: person.last_name ?? "", source: "team_login" },
    });
    if (createError) throw createError;
    created = true;
    link = await passwordLink();
  }
  const userId = link.data?.user?.id;
  const url = link.data?.properties?.action_link;
  if (link.error || !userId || !url) throw link.error ?? new Error("The password link could not be created.");

  if (person.user_id && person.user_id !== userId) {
    throw new TeamLoginError("This person is already linked to an account with a different email. Change their email back, or turn off the old login first.");
  }
  if (!person.user_id) {
    const { error: linkError } = await supabase.from(table).update({ user_id: userId }).eq("id", id);
    if (linkError) {
      if (linkError.code === "23505") throw new TeamLoginError("That email's account is already linked to another team member.");
      throw linkError;
    }
  }
  // Therapists get their own page only. spa_staff would show them every appointment.
  if (kind === "instructor") {
    const { error: roleError } = await supabase.from("user_roles")
      .upsert({ user_id: userId, role: "class_instructor" }, { onConflict: "user_id,role", ignoreDuplicates: true });
    if (roleError) throw roleError;
  }

  const { data: sent, error: emailError } = await supabase.functions.invoke("send-email", {
    body: {
      type: "team_login_ready", to: email,
      data: { firstName, passwordUrl: url, signInUrl: `${SITE}/team` },
    },
  });
  if (emailError || sent?.error) {
    throw new TeamLoginError("Their login is on, but the email did not send. Press the button again to resend it.");
  }
  return { email, created };
}
