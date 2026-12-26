import { describe, expect, it } from "vitest";
import { likeLiteral, pickApplicationCustomer, publicConfirmationDecision } from "./applicationCustomer";

const formMade = { id: "cus_form", metadata: { source: "membership_application" } };
const members = { id: "cus_member", metadata: {} };

describe("application card step", () => {
  it("never attaches to an existing member's payment record", () => {
    expect(pickApplicationCustomer([members], [], false)).toBeNull();
    expect(pickApplicationCustomer([formMade], ["cus_form"], false)).toBeNull();
  });
  it("never reuses a record for the public form, even one an earlier form created", () => {
    expect(pickApplicationCustomer([members, formMade], ["cus_member"], false)).toBeNull();
    expect(pickApplicationCustomer([formMade], [], false)).toBeNull();
  });
  it("lets staff reuse the applicant's existing record", () => {
    expect(pickApplicationCustomer([members], ["cus_member"], true)).toBe("cus_member");
  });
  it("ignores deleted records", () => {
    expect(pickApplicationCustomer([{ ...formMade, deleted: true }], [], false)).toBeNull();
  });
});

describe("application confirmation email", () => {
  it("sends once per application", () => {
    expect(publicConfirmationDecision(true, false)).toBe("send");
    expect(publicConfirmationDecision(true, true)).toBe("quiet");
  });
  it("stays quiet when nobody applied", () => {
    expect(publicConfirmationDecision(false, false)).toBe("quiet");
  });
  it("matches an email literally", () => {
    expect(likeLiteral("a_b%c@x.com")).toBe("a\\_b\\%c@x.com");
  });
});
