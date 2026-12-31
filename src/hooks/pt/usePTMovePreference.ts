import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export function usePTMovePreference() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ['pt-move-preference', user?.id];
  const query = useQuery({ queryKey: key, enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('pt_move_preference');
      if (error) throw error;
      return data as { owner: boolean; remember: boolean };
    },
  });
  const save = useMutation({ mutationFn: async (remember: boolean) => {
    const { data, error } = await (supabase as any).rpc('pt_move_preference', { p_remember: remember });
    if (error) throw error;
    return data;
  }, onMutate: async (remember) => {
    await qc.cancelQueries({ queryKey: key });
    const previous = qc.getQueryData(key);
    qc.setQueryData(key, { owner: true, remember });
    return { previous };
  }, onError: (_error, _remember, context) => qc.setQueryData(key, context?.previous),
  onSuccess: (data) => qc.setQueryData(key, data) });
  return { ...query, save };
}