import { supabase } from "@/integrations/supabase/client";
import { relationshipMap } from "@/lib/ptIdentity";

export interface PTBookingPerson {
  id: string;
  email: string;
  name: string;
  isMember: boolean;
  isNonMember?: boolean;
}

export async function searchPTBookingPeople(term: string): Promise<PTBookingPerson[]> {
  const [{ data: profiles }, { data: members }, { data: nonMembers }] = await Promise.all([
    supabase.from("profiles").select("user_id, email, first_name, last_name").is("merged_into_user_id", null)
      .or(`email.ilike.%${term}%,first_name.ilike.%${term}%,last_name.ilike.%${term}%`).limit(10),
    supabase.from("members").select("user_id, email, first_name, last_name, status")
      .or(`email.ilike.%${term}%,first_name.ilike.%${term}%,last_name.ilike.%${term}%`).limit(10),
    supabase.from("non_member_profiles").select("user_id, email, first_name, last_name").is("merged_into_user_id", null)
      .or(`email.ilike.%${term}%,first_name.ilike.%${term}%,last_name.ilike.%${term}%`).limit(10),
  ]);
  // A cancelled membership never counts as a member (pricing or labels).
  const rel = relationshipMap((members ?? []) as any[]);
  const list: PTBookingPerson[] = [
    ...(profiles ?? []).map((p: any) => ({ id: p.user_id, email: p.email, name: [p.first_name, p.last_name].filter(Boolean).join(" ") || p.email, isMember: false })),
    ...(nonMembers ?? []).map((n: any) => ({ id: n.user_id, email: n.email, name: `${n.first_name ?? ""} ${n.last_name ?? ""}`.trim() || n.email, isMember: false, isNonMember: true })),
    ...(members ?? []).map((m: any) => {
      const isMember = rel[m.user_id] === "Member";
      return { id: m.user_id, email: m.email, name: `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim() || m.email, isMember, isNonMember: !isMember };
    }),
  ].filter((u) => u.id);
  return Array.from(new Map(list.map((u) => [u.id, u])).values());
}

