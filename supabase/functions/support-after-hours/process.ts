export function acceptedEmailId(result: any): string {
  const id = result.data?.data?.id || result.data?.data?.data?.id;
  if (result.error || result.data?.success !== true || result.data?.skipped || typeof id !== 'string' || !id) {
    throw new Error(result.error?.message || result.data?.error || 'Email service did not confirm acceptance');
  }
  return id;
}
/** Claims serialize duplicate events; only accepted email sends may finish a reply. */
export async function processAcknowledgement(deps: {
  reserve: () => Promise<any>;
  send: (claim: any) => Promise<any>;
  finish: (id: string, provider: string | null, error: string | null) => Promise<boolean>;
}) {
  const claim = await deps.reserve();
  if (!claim || claim.skip) return { success: true, skipped: claim?.skip || 'already_claimed', resolved: claim?.resolved === true };
  try {
    const id = acceptedEmailId(await deps.send(claim));
    const resolved = await deps.finish(claim.id, id, null);
    return { success: true, claimId: claim.id, emailAccepted: true, resolved };
  } catch (error) {
    await deps.finish(claim.id, null, error instanceof Error ? error.message : String(error));
    throw error;
  }
}
