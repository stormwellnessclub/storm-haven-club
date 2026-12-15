import { CalendarHeart } from "lucide-react";
import { useUpcomingSpecialHours } from "@/components/SpecialHoursList";

// Holiday hours: lists only days not yet over (Detroit time); hides when none remain.
export function HolidayHoursBanner() {
  const days = useUpcomingSpecialHours();
  if (days.length === 0) return null;
  return (
    <div className="flex items-start gap-3 rounded-md border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-foreground">
      <CalendarHeart className="h-4 w-4 mt-0.5 shrink-0 text-accent" />
      <div>
        <p className="font-medium">Special holiday hours</p>
        <ul className="mt-1 space-y-0.5">
          {days.map((d) => (
            <li key={d.date}>
              {d.name} ({d.label}): <span className="font-medium">{d.hours}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
