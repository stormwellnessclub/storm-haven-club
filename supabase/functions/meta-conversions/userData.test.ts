import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { buildMetaUserData, sha256 } from "./userData.ts";

Deno.test("Meta receives a scrambled email and account reference, never a phone number", async () => {
  const data = await buildMetaUserData({
    userId: "user-1",
    email: " Guest@Example.com ",
    fbp: "fb.1.1.1",
    userAgent: "UA",
    ip: "203.0.113.5",
    // A caller passing a phone by mistake must not get it through.
    ...({ phone: "2485550100" } as Record<string, string>),
  });
  assertEquals(Object.keys(data).sort(), ["client_ip_address", "client_user_agent", "em", "external_id", "fbp"]);
  assertEquals(data.em, [await sha256("guest@example.com")]);
  assertEquals("ph" in data, false);
});
