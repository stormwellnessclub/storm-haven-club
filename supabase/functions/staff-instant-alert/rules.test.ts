import { describe, expect, it } from "vitest";
import { fmtDate, fmtTime, fmtWhen, fmtWho, isSameDay, therapistBookingAlert, therapistRequestAlert } from "./rules";

// 2026-12-20 02:30 UTC is still Saturday Dec 19, 9:30 PM in Michigan.
const lateEvening = new Date("2026-12-20T02:30:00Z");

describe("instant staff alerts", () => {
  it("treats a request for today in Michigan time as same-day", () => {
    expect(isSameDay(["2026-12-19"], lateEvening)).toBe(true);
    expect(isSameDay(["2026-12-20"], lateEvening)).toBe(false);
  });
  it("counts the alternate date too, and ignores missing dates", () => {
    expect(isSameDay(["2026-12-22", "2026-12-19"], lateEvening)).toBe(true);
    expect(isSameDay([null, undefined], lateEvening)).toBe(false);
  });
  it("words the date and time for the text", () => {
    expect(fmtTime("15:00")).toBe("3:00 PM");
    expect(fmtTime("09:15:00")).toBe("9:15 AM");
    expect(fmtTime("afternoon")).toBe("afternoon");
    expect(fmtDate("2026-12-19", lateEvening)).toBe("today (Sat, Dec 19)");
    expect(fmtWhen("2026-12-20", "12:45:00", lateEvening)).toBe("Sun, Dec 20 at 12:45 PM");
    expect(fmtWho("Jane Doe", "3135551212")).toBe("Jane Doe (3135551212)");
    expect(fmtWho("", null)).toBe("Name not given");
  });
});

describe("therapist booking texts", () => {
  const appointment = { status: "confirmed", staff_id: "teresa", service_name: "Fire & Ice", duration_minutes: 90,
    appointment_date: "2026-12-20", appointment_time: "12:45:00" };
  const teresa = { id: "teresa", phone: "313-399-4122", is_active: true };
  it("texts only the assigned therapist with the treatment, duration and local date/time", () => {
    expect(therapistBookingAlert(appointment, teresa, "Shahad Hilal", lateEvening)).toEqual({
      phone: teresa.phone, variables: { what: "Your new spa booking", who: "Shahad Hilal", service: "Fire & Ice (90 minutes)",
        when: "Sun, Dec 20 at 12:45 PM (Michigan time)", note: "" },
    });
    expect(therapistBookingAlert(appointment, { ...teresa, id: "another" }, "Shahad", lateEvening)).toBeNull();
    expect(therapistBookingAlert({ ...appointment, staff_id: null }, teresa, "Shahad", lateEvening)).toBeNull();
  });
  it("does not send cancelled bookings or send to inactive or phone-less therapists", () => {
    expect(therapistBookingAlert({ ...appointment, status: "cancelled" }, teresa, "Shahad", lateEvening)).toBeNull();
    expect(therapistBookingAlert(appointment, { ...teresa, is_active: false }, "Shahad", lateEvening)).toBeNull();
    expect(therapistBookingAlert(appointment, { ...teresa, phone: null }, "Shahad", lateEvening)).toBeNull();
  });
  it("keeps notes, waivers and missing-item instructions out of therapist texts", () => {
    const withPrivateNotes = { ...appointment, staff_notes: "Missing waiver and card", member_notes: "Private medical details" };
    const result = therapistBookingAlert(withPrivateNotes, teresa, "Shahad", lateEvening);
    expect(JSON.stringify(result)).not.toMatch(/waiver|card|Private|Missing/);
    expect(result?.variables.note).toBe("");
  });
});


describe("therapist request texts", () => {
  const request = { status: "new", assigned_therapist_id: "teresa", name: "Client", service_name: "Customized Facial — 60", requested_date: "2026-12-22", requested_time: "14:00", preferred_time: null };
  const therapist = { id: "teresa", phone: "313-399-4122", is_active: true };
  it("sends future requests to their own therapist, independently of the owner same-day rule", () => {
    expect(isSameDay([request.requested_date], lateEvening)).toBe(false);
    expect(therapistRequestAlert(request, therapist, 60, lateEvening)?.variables).toEqual({ what: "Your spa request", who: "Client", service: "Customized Facial — 60 (60 minutes)", when: "Tue, Dec 22 at 2:00 PM (Michigan time)", note: "" });
  });
  it("never broadcasts unassigned requests or sends another therapist's request", () => {
    expect(therapistRequestAlert({ ...request, assigned_therapist_id: null }, therapist, 60, lateEvening)).toBeNull();
    expect(therapistRequestAlert(request, { ...therapist, id: "other" }, 60, lateEvening)).toBeNull();
  });
  it("does not notify for booked/declined requests or inactive/phone-less therapists", () => {
    for (const status of ["booked", "declined"]) expect(therapistRequestAlert({ ...request, status }, therapist, 60, lateEvening)).toBeNull();
    expect(therapistRequestAlert(request, { ...therapist, phone: null }, 60, lateEvening)).toBeNull();
    expect(therapistRequestAlert(request, { ...therapist, is_active: false }, 60, lateEvening)).toBeNull();
  });
  it("excludes private request notes and setup instructions", () => {
    const result = therapistRequestAlert({ ...request, message: "Missing card, waiver, medical notes" } as typeof request, therapist, 60, lateEvening);
    expect(JSON.stringify(result)).not.toMatch(/Missing|card|waiver|medical/);
  });
});
