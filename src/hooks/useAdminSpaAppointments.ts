import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { SpaAppointment } from "./useSpaBooking";

export interface SpaCustomer {
  type: "member" | "non_member" | "guest";
  id: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  phone?: string | null;
  stripe_customer_id?: string | null;
  card_last4?: string | null;
  card_brand?: string | null;
}

export interface AdminSpaAppointment extends SpaAppointment {
  member?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    stripe_customer_id?: string | null;
    card_last4?: string | null;
    card_brand?: string | null;
  } | null;
  user?: {
    id: string;
    email: string;
  } | null;
  staff?: {
    id: string;
    full_name: string;
  } | null;
  /** Unified customer info — works for members, non-members, and walk-in guests */
  customer?: SpaCustomer | null;
  /** Who actually performed the booking (member self-serve vs admin on behalf) */
  bookedBy?: {
    name: string;
    role: "self" | "admin" | "walk_in" | "unknown";
  } | null;
}

interface AdminSpaAppointmentsFilters {
  status?: string;
  memberId?: string;
  staffId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  appointmentDate?: Date;
}

export function useAdminSpaAppointments(filters?: AdminSpaAppointmentsFilters) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["admin-spa-appointments", filters],
    queryFn: async (): Promise<AdminSpaAppointment[]> => {
      if (!user) return [];

      try {
        let query = (supabase.from as any)("spa_appointments")
          .select(`
            *,
            member:members(id, first_name, last_name, email, stripe_customer_id, card_last4, card_brand),
            staff:spa_therapists(id, full_name)
          `)
          .order("appointment_date", { ascending: true })
          .order("appointment_time", { ascending: true });

        if (filters?.status) {
          query = query.eq("status", filters.status);
        }

        if (filters?.memberId) {
          query = query.eq("member_id", filters.memberId);
        }

        if (filters?.staffId) {
          query = query.eq("staff_id", filters.staffId);
        }

        if (filters?.appointmentDate) {
          const d = filters.appointmentDate;
          const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          query = query.eq("appointment_date", dateStr);
        }

        if (filters?.dateFrom) {
          const d = filters.dateFrom;
          const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          query = query.gte("appointment_date", dateStr);
        }

        if (filters?.dateTo) {
          const d = filters.dateTo;
          const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          query = query.lte("appointment_date", dateStr);
        }

        const { data, error } = await query;

        if (error) {
          if (error.code === "42P01" || error.message?.includes("does not exist")) {
            console.warn("spa_appointments table not found, returning empty array");
            return [];
          }
          throw error;
        }

        const rawRows = (data || []).map((apt: any) => ({
          ...apt,
          member: apt.member ? (Array.isArray(apt.member) ? apt.member[0] : apt.member) : null,
          user: null,
          staff: apt.staff ? (Array.isArray(apt.staff) ? apt.staff[0] : apt.staff) : null,
        }));

        // For appointments without a member but with a user_id, fetch non_member_profiles
        const nonMemberUserIds = Array.from(
          new Set(
            rawRows
              .filter((r: any) => !r.member && r.user_id)
              .map((r: any) => r.user_id)
          )
        );

        let nonMemberMap: Record<string, any> = {};
        if (nonMemberUserIds.length > 0) {
          try {
            const { data: nmData } = await (supabase.from as any)("non_member_profiles")
              .select("user_id, first_name, last_name, email, stripe_customer_id, card_brand, card_last4")
              .in("user_id", nonMemberUserIds);
            (nmData || []).forEach((nm: any) => {
              nonMemberMap[nm.user_id] = nm;
            });
          } catch (e) {
            console.warn("Failed to fetch non_member_profiles fallback", e);
          }
        }

        // Last-resort fallback: any user_id still unresolved → look up profiles table
        const stillUnresolvedUserIds = nonMemberUserIds.filter(
          (uid: string) => !nonMemberMap[uid]
        );
        let profilesMap: Record<string, any> = {};
        if (stillUnresolvedUserIds.length > 0) {
          try {
            const { data: profData } = await supabase
              .from("profiles")
              .select("user_id, first_name, last_name, email")
              .in("user_id", stillUnresolvedUserIds as string[]);
            (profData || []).forEach((p: any) => {
              profilesMap[p.user_id] = p;
            });
          } catch (e) {
            console.warn("Failed to fetch profiles fallback for spa appointments", e);
          }
        }

        // Resolve booking attribution: created_by_user_id → display name
        const creatorUserIds = Array.from(
          new Set(
            rawRows
              .map((r: any) => r.created_by_user_id)
              .filter(Boolean)
          )
        );
        let creatorMap: Record<string, string> = {};
        if (creatorUserIds.length > 0) {
          try {
            const { data: creatorProfiles } = await supabase
              .from("profiles")
              .select("user_id, first_name, last_name, email")
              .in("user_id", creatorUserIds as string[]);
            (creatorProfiles || []).forEach((p: any) => {
              const fn = p.first_name || "";
              const ln = p.last_name || "";
              const composed = `${fn} ${ln}`.trim();
              creatorMap[p.user_id] = composed || p.email || "Unknown";
            });
          } catch (e) {
            console.warn("Failed to fetch creator profiles", e);
          }
        }

        return rawRows.map((apt: any): AdminSpaAppointment => {
          let customer: SpaCustomer | null = null;
          if (apt.member) {
            customer = {
              type: "member",
              id: apt.member.id,
              first_name: apt.member.first_name,
              last_name: apt.member.last_name,
              email: apt.member.email,
              stripe_customer_id: apt.member.stripe_customer_id ?? null,
              card_brand: apt.member.card_brand ?? null,
              card_last4: apt.member.card_last4 ?? null,
            };
          } else if (apt.user_id && nonMemberMap[apt.user_id]) {
            const nm = nonMemberMap[apt.user_id];
            customer = {
              type: "non_member",
              id: nm.user_id,
              first_name: nm.first_name || "",
              last_name: nm.last_name || "",
              email: nm.email || null,
              stripe_customer_id: nm.stripe_customer_id ?? null,
              card_brand: nm.card_brand ?? null,
              card_last4: nm.card_last4 ?? null,
            };
          } else if (apt.user_id && profilesMap[apt.user_id]) {
            // Last-resort: profiles table fallback so we never show "Guest" for a real account
            const p = profilesMap[apt.user_id];
            customer = {
              type: "non_member",
              id: p.user_id,
              first_name: p.first_name || "",
              last_name: p.last_name || "",
              email: p.email || null,
            };
          } else {
            // Walk-in guest — try to extract from staff_notes header lines:
            //   "Guest: Name <email>"
            //   "Phone: 555-555-5555"
            const notes: string = apt.staff_notes || "";
            const nameMatch = notes.match(/^Guest:\s*([^<\n]+?)(?:\s*<([^>]+)>)?\s*$/m);
            const phoneMatch = notes.match(/^Phone:\s*(.+?)\s*$/m);
            if (apt.guest_name || apt.guest_email) {
              const fullName = String(apt.guest_name || apt.guest_email).trim();
              const parts = fullName.split(" ");
              customer = {
                type: "guest",
                id: null,
                first_name: parts[0] || "Guest",
                last_name: parts.slice(1).join(" ") || "",
                email: apt.guest_email || (nameMatch?.[2] ?? null),
                phone: apt.guest_phone || (phoneMatch ? phoneMatch[1].trim() : null),
              };
            } else if (nameMatch) {
              const fullName = nameMatch[1].trim();
              const parts = fullName.split(" ");
              customer = {
                type: "guest",
                id: null,
                first_name: parts[0] || "Guest",
                last_name: parts.slice(1).join(" ") || "",
                email: nameMatch[2] || null,
                phone: phoneMatch ? phoneMatch[1].trim() : null,
              };
            } else {
              // Unknown walk-in — still show something useful instead of "Name unavailable"
              customer = {
                type: "guest",
                id: null,
                first_name: "Walk-in",
                last_name: "guest",
                email: null,
                phone: phoneMatch ? phoneMatch[1].trim() : null,
              };
            }
          }

          // Build bookedBy attribution
          let bookedBy: AdminSpaAppointment["bookedBy"] = null;
          if (apt.created_via === "member_portal" || apt.created_via === "non_member_portal") {
            bookedBy = { name: "Customer (self-booked)", role: "self" };
          } else if (apt.created_via === "admin_booking") {
            const adminName =
              apt.created_by_admin_name ||
              (apt.created_by_user_id ? creatorMap[apt.created_by_user_id] : null) ||
              "Admin";
            bookedBy = { name: adminName, role: "admin" };
          } else if (apt.created_via === "walk_in_guest") {
            const adminName =
              apt.created_by_admin_name ||
              (apt.created_by_user_id ? creatorMap[apt.created_by_user_id] : null) ||
              "Front desk";
            bookedBy = { name: `Walk-in (booked by ${adminName})`, role: "walk_in" };
          } else if (apt.created_by_user_id && creatorMap[apt.created_by_user_id]) {
            // Legacy row that happens to have a creator id but no created_via
            bookedBy = { name: creatorMap[apt.created_by_user_id], role: "unknown" };
          }

          return { ...apt, customer, bookedBy };
        }) as AdminSpaAppointment[];
      } catch (error: any) {
        if (error?.code === "42P01" || error?.message?.includes("does not exist")) {
          console.warn("spa_appointments table not found, returning empty array");
          return [];
        }
        throw error;
      }
    },
    enabled: !!user,
  });
}

export function useUpdateSpaAppointmentStatus() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async ({ 
      appointmentId, 
      status,
      staffNotes 
    }: { 
      appointmentId: string; 
      status: string;
      staffNotes?: string;
    }) => {
      if (!user) throw new Error("You must be signed in");

      const updateData: any = {
        status,
        updated_at: new Date().toISOString(),
      };

      if (status === "completed") {
        updateData.completed_at = new Date().toISOString();
      }

      if (status === "confirmed" || status === "checked_in") {
        updateData.checked_in_at = new Date().toISOString();
      }

      if (staffNotes !== undefined) {
        updateData.staff_notes = staffNotes;
      }

      try {
        const { data, error } = await (supabase.from as any)("spa_appointments")
          .update(updateData)
          .eq("id", appointmentId)
          .select()
          .single();

        if (error) {
          if (error.code === "42P01" || error.message?.includes("does not exist")) {
            throw new Error("Spa appointments are not yet available. Please check back later.");
          }
          throw error;
        }

        return data as SpaAppointment;
      } catch (error: any) {
        if (error?.code === "42P01" || error?.message?.includes("does not exist")) {
          throw new Error("Spa appointments are not yet available. Please check back later.");
        }
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["spa-change-requests"] });
      queryClient.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-booked-slots"] });
      toast.success("Appointment updated");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update appointment");
    },
  });
}

export interface UpdateSpaAppointmentInput {
  appointmentId: string;
  service_id: string;
  service_name: string;
  service_category: string | null;
  service_price: number;
  member_price: number | null;
  duration_minutes: number;
  cleanup_minutes: number;
  appointment_date: string; // yyyy-MM-dd
  appointment_time: string; // HH:mm:ss
  staff_id: string | null;
  room_id: string | null;
  staff_notes?: string | null;
  override_conflict?: boolean;
}

export class SpaAppointmentConflictError extends Error {
  conflict_type: string | null;
  conflicting_appointment_id: string | null;
  constructor(message: string, conflict_type: string | null, conflicting_appointment_id: string | null) {
    super(message);
    this.name = "SpaAppointmentConflictError";
    this.conflict_type = conflict_type;
    this.conflicting_appointment_id = conflicting_appointment_id;
  }
}

export function useUpdateSpaAppointment() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (input: UpdateSpaAppointmentInput) => {
      if (!user) throw new Error("You must be signed in");

      // Strip trailing seconds if caller passed HH:mm:ss
      const timeForRpc = input.appointment_time.length > 5
        ? input.appointment_time.slice(0, 8)
        : `${input.appointment_time}:00`;

      const { data, error } = await (supabase.rpc as any)(
        "update_spa_appointment_admin",
        {
          p_appointment_id: input.appointmentId,
          p_service_id: input.service_id,
          p_service_name: input.service_name,
          p_service_category: input.service_category,
          p_service_price: input.service_price,
          p_member_price: input.member_price,
          p_duration_minutes: input.duration_minutes,
          p_cleanup_minutes: input.cleanup_minutes,
          p_appointment_date: input.appointment_date,
          p_appointment_time: timeForRpc,
          p_staff_id: input.staff_id,
          p_room_id: input.room_id,
          p_staff_notes: input.staff_notes ?? null,
          p_override_conflict: input.override_conflict ?? false,
        }
      );

      if (error) throw error;
      const result = data as any;
      if (!result?.success) {
        if (result?.conflict) {
          throw new SpaAppointmentConflictError(
            result.error || "Scheduling conflict",
            result.conflict_type ?? null,
            result.conflicting_appointment_id ?? null
          );
        }
        throw new Error(result?.error || "Failed to update appointment");
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["spa-change-requests"] });
      queryClient.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-booked-slots"] });
      toast.success("Appointment updated");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update appointment");
    },
  });
}

/**
 * Hard-deletes a spa appointment. Intended for admins clearing cancelled rows
 * from the schedule. RLS already restricts this to staff/admin roles via the
 * "Staff can manage all appointments" policy.
 */
export function useDeleteSpaAppointment() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (appointmentId: string) => {
      if (!user) throw new Error("You must be signed in");
      const { error } = await (supabase.from as any)("spa_appointments")
        .delete()
        .eq("id", appointmentId);
      if (error) throw error;
      return appointmentId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["spa-change-requests"] });
      queryClient.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-booked-slots"] });
      toast.success("Appointment removed");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to remove appointment");
    },
  });
}
