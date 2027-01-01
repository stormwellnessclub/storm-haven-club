import { describe, expect, it } from "vitest";
import { sendTeamLogin } from "./teamLogin.ts";

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
function fake(person: Row | null, accounts: Record<string, string> = {}, emailFails = false) {
  const log = { roles: [] as Row[], updates: [] as Row[], emails: [] as Row[], created: [] as Row[] };
  const supabase = {
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: person, error: null }) }) }),
      update: (v: Row) => ({ eq: async () => { log.updates.push({ table, ...v }); return { error: null }; } }),
      upsert: async (v: Row) => { log.roles.push(v); return { error: null }; },
    }),
    auth: { admin: {
      generateLink: async ({ email, options }: Row) => accounts[email]
        ? { data: { user: { id: accounts[email] }, properties: { action_link: `link:${options.redirectTo}` } }, error: null }
        : { data: null, error: new Error("User not found") },
      createUser: async (u: Row) => { log.created.push(u); accounts[u.email] = "new"; return { error: null }; },
    } },
    functions: { invoke: async (_: string, { body }: Row) => { log.emails.push(body); return { data: {}, error: emailFails ? new Error("x") : null }; } },
  };
  return { supabase, log };
}
const trainer = { id: "t", first_name: "Ana", last_name: "Lee", email: " Ana@X.com ", is_active: true, user_id: null };

describe("sending a team login", () => {
  it("creates the account, links it and emails a link to the page where a password is chosen", async () => {
    const { supabase, log } = fake(trainer);
    expect(await sendTeamLogin(supabase, "instructor", "t")).toEqual({ email: "ana@x.com", created: true });
    expect(log.updates).toEqual([{ table: "instructors", user_id: "new" }]);
    expect(log.roles).toEqual([{ user_id: "new", role: "class_instructor" }]);
    expect(log.emails[0]).toMatchObject({ type: "team_login_ready", to: "ana@x.com", data: { passwordUrl: "link:https://stormwellnessclub.com/update-password" } });
  });
  it("uses an existing account without creating or resetting it", async () => {
    const { supabase, log } = fake(trainer, { "ana@x.com": "old" });
    expect((await sendTeamLogin(supabase, "instructor", "t")).created).toBe(false);
    expect(log.created).toEqual([]);
    expect(log.emails).toHaveLength(1);
  });
  it("gives a therapist no staff role", async () => {
    const { supabase, log } = fake({ id: "s", full_name: "Bea Kay", email: "b@x.com", is_active: true, user_id: null });
    await sendTeamLogin(supabase, "therapist", "s");
    expect(log.roles).toEqual([]);
    expect(log.emails[0].data).toMatchObject({ firstName: "Bea", signInUrl: "https://stormwellnessclub.com/team" });
  });
  it("stops for no email, an inactive person, or a different linked account", async () => {
    for (const [change, message] of [[{ email: null }, "valid email"], [{ is_active: false }, "inactive"], [{ user_id: "other" }, "different email"]] as const) {
      const { supabase, log } = fake({ ...trainer, ...change }, { "ana@x.com": "old" });
      await expect(sendTeamLogin(supabase, "instructor", "t")).rejects.toThrow(message);
      expect(log.emails).toEqual([]);
      expect(log.roles).toEqual([]);
    }
  });
  it("says so when the email does not send", async () => {
    const { supabase } = fake(trainer, {}, true);
    await expect(sendTeamLogin(supabase, "instructor", "t")).rejects.toThrow("did not send");
  });
});
