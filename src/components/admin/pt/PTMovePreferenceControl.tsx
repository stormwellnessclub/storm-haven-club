import { usePTMovePreference } from '@/hooks/pt/usePTMovePreference';
import { toast } from 'sonner';

export function PTMovePreferenceControl() {
  const preference = usePTMovePreference();
  if (!preference.data?.owner) return null;
  return <label className="flex items-center gap-2 text-xs text-pt-muted">
    <input type="checkbox" checked={preference.data.remember} disabled={preference.save.isPending}
      onChange={(e) => preference.save.mutate(e.target.checked, { onError: (error: any) => toast.error(error.message ?? 'Could not save your choice') })} />
    Don’t show again — allow my moves outside trainer hours (booking clashes still blocked)
  </label>;
}