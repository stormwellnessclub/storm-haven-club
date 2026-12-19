import { useQuery } from '@tanstack/react-query';
import { useUserRoles } from '@/hooks/useUserRoles';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

type Source = { label: string; evidence?: string; campaign?: string; landing?: string; referrer?: string };
export function BookingSourceDetails({ appointmentId }: { appointmentId: string }) {
  const { roles } = useUserRoles();
  const { user } = useAuth();
  const admin = roles.includes('admin') || roles.includes('super_admin');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['spa-booking-source', user?.id, appointmentId], enabled: admin && !!appointmentId,
    queryFn: async () => {
      const { data, error } = await (supabase.from as any)('spa_booking_sources').select('first_source,latest_source').eq('appointment_id', appointmentId).maybeSingle();
      if (error) throw error;
      return data as { first_source: Source; latest_source: Source } | null;
    },
  });
  if (!admin) return null;
  const source = data?.latest_source;
  return <section className="rounded-md border border-border p-3 text-sm space-y-1" aria-label="Booking source">
    <h3 className="font-medium">Booking source</h3>
    {isLoading ? <p>Loading source…</p> : isError ? <p>Source unavailable. Try reopening the appointment.</p> : <>
      <p>{source?.label || 'Unknown / not recorded'}</p>
      {source?.campaign && <p>Campaign: {source.campaign}</p>}
      {source?.landing && <p className="break-all">Landing page: {source.landing}</p>}
      {source?.referrer && <p className="break-all">Referring site: {source.referrer}</p>}
      {source?.evidence && <p className="text-xs text-muted-foreground">{source.evidence}</p>}
      {data && JSON.stringify(data.first_source) !== JSON.stringify(data.latest_source) && <p className="text-xs text-muted-foreground">First entry: {data.first_source.label}{data.first_source.campaign ? ` · ${data.first_source.campaign}` : ''}</p>}
    </>}
  </section>;
}
