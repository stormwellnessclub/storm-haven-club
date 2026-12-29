import { describe, expect, it } from "vitest";
import { checkPassword, checkPerson, fingerprint, newToken, TOKEN } from "./rules";

describe("the assistant's invitation", () => {
  it("makes a long secret and stores only a fingerprint", async () => {
    const a = newToken(), b = newToken();
    expect(a).toMatch(TOKEN); expect(a).not.toBe(b);
    expect(await fingerprint(a)).toMatch(TOKEN); expect(await fingerprint(a)).not.toBe(a); expect(await fingerprint(a)).toBe(await fingerprint(a));
  });
  it("tidies the name and email, and refuses bad ones", () => {
    expect(checkPerson("  Test   Person ", " Test@Example.COM ")).toEqual({ name: "Test Person", email: "test@example.com" });
    for (const [n, e] of [["", "a@b.co"], ["A", "nope"], ["A", "a@b"], ["A", null]]) expect(checkPerson(n, e)).toHaveProperty("problem");
  });
  it("asks for a real password", () => { expect(checkPassword("short")).toMatch(/10/); expect(checkPassword("three quiet words")).toBeNull(); expect(checkPassword(undefined)).toBeTruthy(); });
});
