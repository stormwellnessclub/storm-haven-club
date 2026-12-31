/** Merged records remain saved, but must not reappear as selectable clients. */
export function isUnmergedAccount(row: { merged_into_user_id?: string | null }): boolean {
  return row.merged_into_user_id == null;
}