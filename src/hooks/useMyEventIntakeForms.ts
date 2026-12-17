import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MyEventForm } from "@/lib/eventGuestPrep";

/** The signed-in person's own event guest forms (paid reservations only; decided by the database). */
export function useMyEventIntakeForms() {
  return useQuery({
    queryKey: ["my-event-intake-forms"],
    queryFn: async (): Promise<MyEventForm[]> => {
      const { data, error } = await supabase.rpc("my_event_intake_forms");
      if (error) throw error;
      return (data ?? []) as MyEventForm[];
    },
  });
}
