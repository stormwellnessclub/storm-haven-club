import { beforeEach, describe, expect, it, vi } from "vitest";
import { searchPTBookingPeople } from "./ptBookingPeople";

const mock = vi.hoisted(() => ({ rows: {} as Record<string, any[]>, filters: [] as string[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => {
    let unmerged = false;
    const query = {
      select: () => query,
      or: () => query,
      is: (column: string, value: unknown) => {
        if (column === "merged_into_user_id" && value === null) { unmerged = true; mock.filters.push(table); }
        return query;
      },
      limit: () => Promise.resolve({ data: (mock.rows[table] ?? []).filter((r) => !unmerged || r.merged_into_user_id == null) }),
    };
    return query;
  },
} }));

describe("PT booking canonical customer search", () => {
  beforeEach(() => { mock.rows = {}; mock.filters = []; });
  it("shows Ammanee once under her real login while preserving duplicate history", async () => {
    const person = { user_id: "actual-login", email: "ammohamm@umich.edu", first_name: "Ammanee", last_name: "Mohammad" };
    mock.rows.profiles = [person];
    mock.rows.non_member_profiles = [person, { ...person, user_id: "profile-record-id", merged_into_user_id: "actual-login" }];
    expect((await searchPTBookingPeople("ammane")).map((p) => p.id)).toEqual(["actual-login"]);
    expect(mock.filters).toEqual(["profiles", "non_member_profiles"]);
    expect(mock.rows.non_member_profiles).toHaveLength(2);
  });
  it("excludes merged profile fallbacks without combining different accounts by email", async () => {
    mock.rows.profiles = [
      { user_id: "old", email: "shared@example.test", merged_into_user_id: "new" },
      { user_id: "new", email: "shared@example.test" },
      { user_id: "other", email: "shared@example.test" },
    ];
    expect((await searchPTBookingPeople("shared")).map((p) => p.id)).toEqual(["new", "other"]);
  });
  it("preserves membership labels including cancelled-member non-member pricing", async () => {
    mock.rows.members = [{ user_id: "active", status: "active" }, { user_id: "cancelled", status: "cancelled" }];
    const people = await searchPTBookingPeople("client");
    expect(people.find((p) => p.id === "active")?.isMember).toBe(true);
    expect(people.find((p) => p.id === "cancelled")?.isMember).toBe(false);
  });
});