import { supabase } from "@/integrations/supabase/client";
import { MEMBERSHIP_AGREEMENT_VERSION_ID } from "./membershipAgreement";

// Staff pre-check: require saved acceptance for the application or its activation target.
export async function applicationHasCurrentAgreement(applicationId: string): Promise<boolean> {
  const { data: acceptance, error } = await supabase
    .from("membership_agreement_acceptances")
    .select("id")
    .eq("application_id", applicationId)
    .eq("version_id", MEMBERSHIP_AGREEMENT_VERSION_ID)
    .eq("source", "application")
    .limit(1);
  if (error) throw error;
  if (acceptance?.length) return true;

  const { data: application, error: applicationError } = await supabase
    .from("membership_applications").select("user_id, email").eq("id", applicationId).single();
  if (applicationError) throw applicationError;

  const { data: linked, error: linkedError } = await supabase
    .from("members").select("id")
    .eq("agreement_source_application_id", applicationId);
  if (linkedError) throw linkedError;
  const memberIds = (linked ?? []).map(member => member.id);

  // Older approved applications may predate the stored application link.
  // Use their linked account, never a shared email or a different application.
  if (application?.user_id) {
    const { data: legacy, error: legacyError } = await supabase
      .from("members").select("id")
      .eq("user_id", application.user_id)
      .is("agreement_source_application_id", null)
      .eq("status", "pending_activation");
    if (legacyError) throw legacyError;
    memberIds.push(...(legacy ?? []).map(member => member.id));
  }
  // This helper is used only by explicit staff activation actions. For older
  // unlinked approvals, resolve the same unique member the activation flow
  // targets. Email is not acceptance: a saved signature on that member is still
  // required, and the database retains its authoritative activation guard.
  if (!memberIds.length && application?.email) {
    const { data: target, error: targetError } = await supabase
      .from("members").select("id")
      .ilike("email", application.email).maybeSingle();
    if (targetError) throw targetError;
    if (target) memberIds.push(target.id);
  }
  if (!memberIds.length) return false;

  const { data: memberAcceptance, error: memberError } = await supabase
    .from("membership_agreement_acceptances").select("id")
    .in("member_id", memberIds)
    .eq("version_id", MEMBERSHIP_AGREEMENT_VERSION_ID).limit(1);
  if (memberError) throw memberError;
  return !!memberAcceptance?.length;
}