// The only details about a person that go to Meta with a booking or purchase.
// Never a phone number: the texting programme promises mobile information is
// not shared with third parties for marketing, and carriers check that promise.

export async function sha256(v: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function buildMetaUserData(input: {
  /** Absent for a guest booking without an account. */
  userId?: string | null;
  email?: string | null;
  fbp?: string;
  fbc?: string;
  userAgent?: string | null;
  ip?: string | null;
}): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  if (input.userId) out.external_id = [await sha256(input.userId)];
  if (input.email) out.em = [await sha256(input.email.trim().toLowerCase())];
  if (input.fbp) out.fbp = input.fbp;
  if (input.fbc) out.fbc = input.fbc;
  if (input.userAgent) out.client_user_agent = input.userAgent;
  if (input.ip) out.client_ip_address = input.ip;
  return out;
}
