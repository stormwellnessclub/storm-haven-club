import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
export interface StaffSpaSetup {
  appointment_id: string; has_account: boolean; needs_card: boolean; needs_waiver: boolean; needs_intake: boolean;
  card_brand: string | null; card_last4: string | null;
  candidates: { user_id: string; name: string; email: string; card_brand: string | null; card_last4: string | null }[];
}
export function useStaffSpaSetup(ids: string[]) {
  const key = [...ids].sort();
  return useQuery({ queryKey: ['staff-spa-setup', key], enabled: key.length > 0,
    queryFn: async () => {
      const result: Record<string, StaffSpaSetup> = {};
      for (let i=0;i<key.length;i+=250) {
        const {data,error} = await supabase.rpc('staff_spa_booking_setup', {p_ids:key.slice(i,i+250)});
        if(error) throw error;
        for(const row of (data ?? []) as unknown as StaffSpaSetup[]) result[row.appointment_id]=row;
      }
      return result;
    }, staleTime:0 });
}
export function useLinkSpaAccount() {
  const qc=useQueryClient();
  return useMutation({mutationFn:async (args:{appointmentId:string; userId:string}) => {
    const {error}=await supabase.rpc('staff_link_spa_appointment_account',{p_appointment_id:args.appointmentId,p_user_id:args.userId});
    if(error) throw error;
  },onSuccess:async()=>{await Promise.all(['staff-spa-setup','admin-spa-appointments','spa-holds-at-risk','spa-service-requests'].map(key=>qc.invalidateQueries({queryKey:[key]})));}});
}
