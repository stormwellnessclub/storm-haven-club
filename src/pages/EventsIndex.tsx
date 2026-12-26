import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { formatInTimeZone } from "date-fns-tz";
import {
  addMonths,
  endOfMonth,
  endOfWeek,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  format,
  eachDayOfInterval,
} from "date-fns";
import { CalendarDays, MapPin, ChevronLeft, ChevronRight, LayoutGrid, Calendar } from "lucide-react";
import { SEOHead } from "@/components/SEOHead";
import { buildBreadcrumbLd, buildEventLd } from "@/lib/seo/schemas";
import { EventDetailView, type EventDetailRecord } from "@/components/events/EventDetailView";
import { RITUAL_EVENT_COLUMNS } from "@/hooks/useRituals";
import { eligibilityLabel, isMembersOnlyEvent } from "@/lib/rituals";
import clubInterior from "@/assets/main-lobby.jpeg";
import societyImg from "@/assets/society/shelf.jpg.asset.json";
import supperClubImage from "@/assets/rituals/supper-club.jpg.asset.json";
import { BLUEPRINT_EVENT, blueprintFeatured, eventEndTime, pickFeaturedEvent } from "@/lib/blueprintEvent";
import { blueprintImagery } from "@/lib/blueprintImagery";

const CLUB_TZ = "America/Detroit";

type ViewMode = "grid" | "month";
type FilterMode = "all" | "rituals" | "open";

const shortPreview = (text?: string | null, max = 180) => {
  if (!text) return "";
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};

export default function EventsIndex() {
  const navigate = useNavigate();
  const [view, setView] = useState<ViewMode>("grid");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [active, setActive] = useState<EventDetailRecord | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const { data: events, isLoading } = useQuery({
    queryKey: ["public-events"],
    initialData: blueprintFeatured(BLUEPRINT_EVENT) ? [BLUEPRINT_EVENT] : undefined,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select(RITUAL_EVENT_COLUMNS)
        .in("status", ["published", "on_sale"])
        .gte("starts_at", new Date(Date.now() - 120 * 60_000).toISOString())
        .order("starts_at", { ascending: true });
      if (error) throw error;
      return ((data ?? []) as EventDetailRecord[]).filter(e => new Date(e.starts_at).getTime() > Date.now() || blueprintFeatured(e));
    },
  });

  const filtered = useMemo(() => {
    const list = (events ?? []).filter(e => e.slug !== BLUEPRINT_EVENT.slug || blueprintFeatured(e, now));
    if (filter === "rituals") return list.filter((e) => e.is_ritual);
    if (filter === "open") return list.filter((e) => !e.is_ritual && !isMembersOnlyEvent(e));
    return list;
  }, [events, filter, now]);

  const featured = pickFeaturedEvent(filtered, now);
  const isBlueprint = (e: EventDetailRecord) => e.slug === BLUEPRINT_EVENT.slug;
  useEffect(() => {
    const e = (events ?? []).find(isBlueprint);
    if (!e || !blueprintFeatured(e)) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(eventEndTime(e) - Date.now() + 1, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [events]);

  // Every upcoming event stays in the calendar so it never looks empty.
  const gridEvents = filtered;
  const isSociety = (e: EventDetailRecord) => !!e.slug?.startsWith("higher-self-society-");
  // Voting was retired; hide legacy vote wording on older records.
  const noVote = (t?: string | null) => (t && /vot/i.test(t) ? null : t);
  const imageFor = (e: EventDetailRecord) => isBlueprint(e) ? blueprintImagery.visionBoard.url : e.image_url || (isSociety(e) ? societyImg.url : supperClubImage.url);

  const eventLd = (events ?? []).map((e) =>
    buildEventLd({
      name: e.title,
      description: e.description ?? undefined,
      startDate: e.starts_at,
      endDate: new Date(eventEndTime(e)).toISOString(),
      path: `/events/${e.slug}`,
      price: isBlueprint(e) ? undefined : (e.non_member_price_cents ?? 0) / 100,
    }),
  );

  const openEvent = (e: EventDetailRecord) => {
    if (isBlueprint(e)) { navigate(`/events/${e.slug}`); return; }
    // Society gatherings share one RSVP on the society page.
    if (e.slug?.startsWith("higher-self-society-")) { navigate("/rituals/higher-self-society#currently-reading"); return; }
    setActive(e);
    window.history.replaceState(null, "", `/events/${e.slug}`);
  };
  const closeEvent = () => {
    setActive(null);
    window.history.replaceState(null, "", "/events");
  };

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(month));
    const end = endOfWeek(endOfMonth(month));
    return eachDayOfInterval({ start, end });
  }, [month]);

  const eventsOnDay = (day: Date) => filtered.filter((e) => isSameDay(new Date(e.starts_at), day));

  const labelFor = (e: EventDetailRecord) =>
    eligibilityLabel(
      e.eligibility ?? (e.members_only ? "all_members" : "public"),
      e.eligible_tiers,
    );

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="Events at Storm Wellness Club in Livonia, MI"
        description="A curated calendar of experiences bringing wellness, culture, learning and community together at Storm Wellness Club in Livonia, MI."
        path="/events"
        image="/og/og-default.jpg"
        imageAlt="Storm Wellness Club in Livonia, Michigan"
        jsonLd={[
          buildBreadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Events", path: "/events" },
          ]),
          ...eventLd,
        ]}
      />
      <Navigation />

      {/* 1 — Editorial hero */}
      <section className="relative bg-primary text-primary-foreground overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] min-h-[60vh]">
          <div className={`flex items-center px-6 md:px-14 lg:px-20 ${featured && isBlueprint(featured) ? "pt-10" : "pt-28"} pb-14 lg:py-24`}>
            <div className="max-w-xl">
              <p className="text-[11px] md:text-xs uppercase tracking-[0.4em] text-[hsl(var(--gold-light))]">
                Events &amp; Experiences
              </p>
              <h1 className="font-serif text-4xl md:text-6xl lg:text-7xl leading-[1.02] mt-6">
                What&rsquo;s On at
                <span className="block italic text-[hsl(var(--gold-light))]">
                  Storm Wellness Club
                </span>
              </h1>
              <div className="mt-8 h-px w-24 bg-[hsl(var(--gold-light))]/50" />
              <p className="mt-8 text-base md:text-lg leading-relaxed text-primary-foreground/80">
                A curated calendar of experiences bringing wellness, culture, learning and
                community together within the club.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                {featured && isBlueprint(featured) && <Button asChild size="lg" className="bg-primary-foreground text-primary hover:bg-primary-foreground/90"><Link to={`/events/${featured.slug}`}>Discover The 2027 Blueprint</Link></Button>}
                <Button asChild size="lg" className="bg-[hsl(var(--gold-light))] text-primary hover:bg-[hsl(var(--gold))]">
                  <a href="#event-listing">See the calendar</a>
                </Button>
                <Button asChild size="lg" variant="outline" className="bg-transparent border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                  <a href="#member-rituals">Member Rituals</a>
                </Button>
                <Button asChild size="lg" variant="outline" className="bg-transparent border-primary-foreground/40 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                  <Link to="/rituals/higher-self-society#next-round">Join the February 11 gathering</Link>
                </Button>
              </div>
            </div>
          </div>
          {featured && isBlueprint(featured) ? (
            <Link to={`/events/${featured.slug}`} className="min-w-0 order-first lg:order-none pt-24 lg:pt-28 flex items-center justify-center lg:pb-10 lg:pr-14" data-testid="events-hero-blueprint">
              <img src={blueprintImagery.visionBoard.url} alt="The 2027 Blueprint, Friday, December 18, 5:30 to 7:30 PM, Storm Wellness Club." className="block w-full max-w-full h-auto lg:max-h-[70vh] lg:w-auto" />
            </Link>
          ) : (
          <div className="relative min-h-[46vh] lg:min-h-full">
            <img
              src={clubInterior}
              alt="Inside Storm Wellness Club in Livonia, Michigan"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary/25 to-transparent lg:from-primary lg:via-primary/10" />
          </div>
          )}
        </div>
      </section>

      {/* 2 — Featured upcoming event, overlapping the hero */}
      {featured && (
        <section className={`relative z-10 ${isBlueprint(featured) ? "mt-10" : "-mt-10 lg:-mt-16"}`}>
          <div className="container mx-auto px-6">
            <div className={`grid ${isBlueprint(featured) ? "" : "lg:grid-cols-[1.15fr_1fr]"} bg-card shadow-[var(--shadow-elevated)] overflow-hidden`}>
              <button
                type="button"
                onClick={() => openEvent(featured)}
                className={`group relative ${isBlueprint(featured) ? "hidden" : "aspect-[16/10] lg:aspect-auto lg:min-h-[28rem]"} overflow-hidden`}
                aria-label={`View ${featured.title}`}
              >
                <img
                  src={imageFor(featured)}
                  alt={isBlueprint(featured) ? "The 2027 Blueprint, Friday, December 18, 5:30 to 7:30 PM, Storm Wellness Club." : featured.title}
                  onError={(ev) => { ev.currentTarget.src = societyImg.url; }}
                  className={`absolute inset-0 h-full w-full ${isBlueprint(featured) ? "object-contain" : "object-cover transition-transform duration-700 group-hover:scale-[1.03]"}`}
                />
                <span className="absolute top-5 left-5 bg-background/95 px-4 py-2 text-[10px] uppercase tracking-[0.3em]">
                  Next at the club
                </span>
              </button>
              <div className="p-8 md:p-12 lg:p-14 flex flex-col justify-center">
                <p className="text-[11px] uppercase tracking-[0.35em] text-accent">
                  {labelFor(featured)}
                </p>
                <h2 className="font-serif text-3xl md:text-5xl leading-tight mt-5 text-primary">
                  {isBlueprint(featured) ? "THE 2027 BLUEPRINT" : featured.title}
                </h2>
                {noVote(featured.subtitle) && (
                  <p className="font-serif italic text-lg md:text-xl text-muted-foreground mt-2">
                    {noVote(featured.subtitle)}
                  </p>
                )}
                <p className="mt-6 text-sm uppercase tracking-[0.18em] text-foreground/75">
                  {formatInTimeZone(
                    new Date(featured.starts_at),
                    CLUB_TZ,
                    "EEEE, MMMM d · h:mm a",
                  )}
                </p>
                {isBlueprint(featured) ? (
                  <p className="mt-5 text-muted-foreground leading-relaxed">An evening of guided reflection, personalized vision boarding and intentional goal-setting.</p>
                ) : isSociety(featured) ? (
                  <p className="mt-5 text-muted-foreground leading-relaxed">
                    Our monthly members&rsquo; reading circle — an evening of real conversation around a nonfiction book.
                  </p>
                ) : featured.description && (
                  <p className="mt-5 text-muted-foreground leading-relaxed">
                    {shortPreview(featured.description)}
                  </p>
                )}
                <div className="mt-8 flex flex-wrap items-center gap-5">
                  {isBlueprint(featured) ? <Button asChild size="lg"><Link to={`/events/${featured.slug}`}>Discover the evening</Link></Button> : <Button size="lg" onClick={() => openEvent(featured)}>
                    View Event
                  </Button>}
                  {isSociety(featured) && (
                    <Link to="/rituals/higher-self-society" className="text-xs uppercase tracking-[0.22em] text-accent underline-offset-4 hover:underline">
                      About the Society
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3 — Calendar and event discovery */}
      <section id="event-listing" className="container mx-auto px-6 pt-16 md:pt-20 pb-16 md:pb-20 scroll-mt-24">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-[11px] uppercase tracking-[0.35em] text-accent">The Calendar</p>
            <h2 className="font-serif text-3xl md:text-5xl text-primary mt-4">
              Explore the Calendar
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-y border-border/70 py-4 mb-12">
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              {(
                [
                  ["all", "All Events"],
                  ["open", "Public Experiences"],
                  ["rituals", "Member Rituals"],
                ] as [FilterMode, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`text-xs uppercase tracking-[0.22em] pb-1 border-b-2 transition-colors ${
                    filter === key
                      ? "border-accent text-primary"
                      : "border-transparent text-muted-foreground hover:text-primary"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex gap-4 [&>*]:shrink-0 sm:ml-auto">
              <button
                onClick={() => setView("grid")}
                className={`inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] pb-1 border-b-2 transition-colors ${
                  view === "grid"
                    ? "border-accent text-primary"
                    : "border-transparent text-muted-foreground hover:text-primary"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" /> Grid
              </button>
              <button
                onClick={() => setView("month")}
                className={`inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] pb-1 border-b-2 transition-colors ${
                  view === "month"
                    ? "border-accent text-primary"
                    : "border-transparent text-muted-foreground hover:text-primary"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" /> Month
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="grid gap-8 md:grid-cols-2">
              <Skeleton className="h-80" />
              <Skeleton className="h-80" />
            </div>
          ) : view === "month" ? (
            <div>
              <div className="flex items-center justify-between mb-4">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Previous month"
                  onClick={() => setMonth(addMonths(month, -1))}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <h3 className="font-serif text-2xl text-primary">{format(month, "MMMM yyyy")}</h3>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Next month"
                  onClick={() => setMonth(addMonths(month, 1))}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </div>
              <div className="grid grid-cols-7 gap-px rounded-sm overflow-hidden border bg-border">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div
                    key={d}
                    className="bg-secondary/40 py-2 text-center text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
                  >
                    {d}
                  </div>
                ))}
                {monthDays.map((day) => {
                  const dayEvents = eventsOnDay(day);
                  return (
                    <div
                      key={day.toISOString()}
                      className={`min-h-[96px] bg-background p-2 ${
                        isSameMonth(day, month) ? "" : "opacity-40"
                      }`}
                    >
                      <div className="text-xs text-muted-foreground mb-1">{format(day, "d")}</div>
                      <div className="space-y-1">
                        {dayEvents.map((e) => (
                          <button
                            key={e.id ?? e.slug}
                            onClick={() => openEvent(e)}
                            className="w-full text-left rounded-sm bg-primary/10 hover:bg-primary/20 px-2 py-1 text-[11px] leading-tight text-primary"
                          >
                            <span className="block font-medium truncate">{e.title}</span>
                            <span className="block">
                              {formatInTimeZone(new Date(e.starts_at), CLUB_TZ, "h:mm a")}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid gap-8 md:grid-cols-2">
              {gridEvents.map((event) => (
                <Card
                  key={event.id ?? event.slug}
                  role="button"
                  tabIndex={0}
                  onClick={() => openEvent(event)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openEvent(event);
                    }
                  }}
                  className="overflow-hidden border-0 rounded-none shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)] transition-shadow cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <div className="relative aspect-[16/9] overflow-hidden bg-secondary/40">
                    <img
                      src={imageFor(event)}
                      alt={event.title}
                      loading="lazy"
                      onError={(ev) => { ev.currentTarget.src = societyImg.url; }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-4 left-4 bg-background/95 px-3 py-2 text-center">
                      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                        {formatInTimeZone(new Date(event.starts_at), CLUB_TZ, "MMM")}
                      </div>
                      <div className="text-xl font-semibold leading-none">
                        {formatInTimeZone(new Date(event.starts_at), CLUB_TZ, "d")}
                      </div>
                    </div>
                  </div>
                  <CardContent className="p-7 space-y-3">
                    <p className="text-[10px] uppercase tracking-[0.28em] text-accent">
                      {labelFor(event)}
                    </p>
                    <div>
                      <h3 className="font-serif text-2xl text-primary">{event.title}</h3>
                      {noVote(event.subtitle) && (
                        <p className="font-serif italic text-muted-foreground">{noVote(event.subtitle)}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CalendarDays className="h-4 w-4 text-accent" />
                      {formatInTimeZone(
                        new Date(event.starts_at),
                        CLUB_TZ,
                        "EEEE, MMMM d · h:mm a",
                      )}
                    </div>
                    {event.venue && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4 text-accent" /> {event.venue}
                      </div>
                    )}
                    {noVote(event.description) && (
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {shortPreview(event.description, 140)}
                      </p>
                    )}
                    <span className="inline-block pt-1 text-sm text-primary underline underline-offset-4">
                      View Event
                    </span>
                  </CardContent>
                </Card>
              ))}

              {gridEvents.length === 0 && (
                <div className="md:col-span-2 bg-secondary/40 p-8 md:p-12 text-center">
                  <h3 className="font-serif text-2xl md:text-3xl text-primary">More experiences are being planned</h3>
                  <p className="mt-3 text-muted-foreground">New gatherings are added through the season — check back soon.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4 — Member Rituals editorial feature */}
      <section id="member-rituals" className="bg-primary text-primary-foreground scroll-mt-24">
        <div className="grid lg:grid-cols-2">
          <div className="relative min-h-[16rem] lg:min-h-[30rem]">
            <img
              src={supperClubImage.url}
              alt="A candlelit table set for an intimate members' dinner"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-primary/70 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-primary/60" />
          </div>
          <div className="flex items-center px-6 md:px-14 lg:px-20 py-14 lg:py-20">
            <div className="max-w-xl">
              <p className="text-[11px] uppercase tracking-[0.35em] text-[hsl(var(--gold-light))]">
                A Private Part of Membership
              </p>
              <h2 className="font-serif text-3xl md:text-5xl mt-6">Member Rituals</h2>
              <div className="mt-6 h-px w-20 bg-[hsl(var(--gold-light))]/50" />
              <p className="mt-7 leading-relaxed text-primary-foreground/85">
                A private calendar of gatherings created to deepen connection, encourage discovery
                and make membership feel like more than access to the club.
              </p>
              <p className="mt-5 leading-relaxed text-primary-foreground/70">
                Private screenings, book discussions, expert-led conversations, restorative
                evenings and intimate dinners.
              </p>
              <div className="mt-9">
                <Button
                  asChild
                  size="lg"
                  className="bg-[hsl(var(--gold-light))] text-primary hover:bg-[hsl(var(--gold))]"
                >
                  <Link to="/rituals">Discover Member Rituals</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Dialog open={!!active} onOpenChange={(v) => !v && closeEvent()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {active && <EventDetailView event={active} />}
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => navigate(`/events/${active?.slug}`)}
              className="text-sm text-muted-foreground underline underline-offset-4"
            >
              Open full page
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}
