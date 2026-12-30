/** A promotion is successful only when the server saved an actual booking. */
export function requireWaitlistSave(response: { data: unknown; error: { message: string } | null }) {
  if (response.error) throw new Error(response.error.message);
  const result = response.data as { success?: boolean; booking_id?: string; already_existed?: boolean; error?: string } | null;
  if (!result?.success || !result.booking_id) {
    throw new Error(result?.error || "The class booking was not saved. This person has not been promoted.");
  }
  return { booking_id: result.booking_id, already_existed: result.already_existed === true };
}