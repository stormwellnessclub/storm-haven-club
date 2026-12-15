import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { formatInTimeZone } from "date-fns-tz";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { SEOHead } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { BuyTicketsDialog } from "./BuyTicketsDialog";
import type { EventDetailRecord } from "./EventDetailView";
import { blueprintCopy as copy } from "./blueprintCopy";
import { eventEndTime } from "@/lib/blueprintEvent";
import { addToCalendarUrl } from "@/lib/rituals";
import { blueprintImagery, blueprintChapters } from "@/lib/blueprintImagery";

const shareImage = blueprintImagery.nextChapter;

const TZ = "America/Detroit";
const eyebrow = "text-[10px] sm:text-xs uppercase tracking-[0.24em]";
const heading = "font-serif text-[2.4rem] md:text-5xl lg:text-6xl leading-[1.05] font-normal";
const body = "text-sm md:text-base leading-[1.85]";

export function BlueprintEventPage({ event, liveReady = false, loadError = false }: {
  event: EventDetailRecord; liveReady?: boolean; loadError?: boolean;
}) {
  const [buyOpen, setBuyOpen] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);
  const [bookingVisible, setBookingVisible] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const heroRef = useRef<HTMLElement>(null);
  const bookingRef = useRef<HTMLElement>(null);
  const end = eventEndTime(event);
  const ended = now >= end;
  const open = !ended && event.status === "on_sale";
  const canBuy = liveReady && !loadError && open;
  const date = formatInTimeZone(event.starts_at, TZ, "EEEE, MMMM d");
  const time = `${formatInTimeZone(event.starts_at, TZ, "h:mm a")} to ${formatInTimeZone(end, TZ, "h:mm a")}`;
  const prices = `Members $${(event.member_price_cents ?? 0) / 100} · Nonmembers $${(event.non_member_price_cents ?? 0) / 100}`;
  useEffect(() => {
    const hero = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting));
    const booking = new IntersectionObserver(([entry]) => setBookingVisible(entry.isIntersecting));
    if (heroRef.current) hero.observe(heroRef.current);
    if (bookingRef.current) booking.observe(bookingRef.current);
    const timer = end > Date.now() ? setTimeout(() => setNow(Date.now()), Math.min(end - Date.now() + 1, 2_147_483_647)) : undefined;
    return () => { hero.disconnect(); booking.disconnect(); clearTimeout(timer); };
  }, [end]);
  const reserve = (className = "") => <Button disabled={!canBuy} size="lg" className={`rounded-none h-12 px-7 shadow-none ${className}`} onClick={() => setBuyOpen(true)}>Reserve your place</Button>;
  const paragraphs = (items: readonly string[]) => items.map(p => <p key={p} className={body}>{p}</p>);
  const faq = [
    ["Do I need to be a Storm Wellness Club member?", "No. The 2027 Blueprint is open to members and nonmembers. You do not need to apply for membership or create an account to reserve your place. Members can sign in for their own member-priced reservation."],
    ["Do I need to bring my own materials?", "All vision board materials are included in your reservation."],
    ["Can I incorporate my own photographs and inspiration?", copy.experiences[2][1]],
    ["Can I attend by myself?", "Yes. You are welcome to attend by yourself and connect with other women throughout the guided evening."],
    ["Do I need previous vision boarding experience?", "No previous experience is needed. Guided reflection and intention-setting will help you create a Blueprint that is personal to you."],
    ["What time should I arrive?", `The evening begins at ${formatInTimeZone(event.starts_at, TZ, "h:mm a")}. Please arrive 15 minutes early.`],
    ["How long will the evening last?", `The evening runs from ${time}, ${(event.duration_minutes ?? 120) / 60} hours.`],
    ...(event.cancellation_policy ? [["What is the cancellation policy?", event.cancellation_policy]] : []),
  ];
  return <div className="blueprint-page bg-blueprint-paper text-blueprint-ink min-h-screen">
    <SEOHead title="The 2027 Blueprint | Vision Board Night at Storm Wellness Club"
      description="Join Storm Wellness Club in Livonia on December 18 for The 2027 Blueprint, an evening of personalized vision boarding, guided reflection, behavioral psychology and collective growth."
      path={`/events/${event.slug}`} image={shareImage.url} imageAlt="My next chapter is softer, richer, and aligned. Inspiration for The 2027 Blueprint."
      jsonLd={{ "@context": "https://schema.org", "@type": "Event", name: event.title, description: copy.hero,
        startDate: event.starts_at, endDate: new Date(end).toISOString(),
        eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        url: `https://stormwellnessclub.com/events/${event.slug}`, image: `https://stormwellnessclub.com${shareImage.url}`,
        location: { "@type": "Place", name: "Storm Wellness Club", address: { "@type": "PostalAddress", addressLocality: "Livonia", addressRegion: "MI", addressCountry: "US" } },
        organizer: { "@type": "Organization", name: "Storm Wellness Club", url: "https://stormwellnessclub.com" },
        offers: [event.member_price_cents, event.non_member_price_cents].map((price, i) => ({ "@type": "Offer", name: i ? "Nonmember reservation" : "Member reservation", price: (price ?? 0) / 100, priceCurrency: "USD", url: `https://stormwellnessclub.com/events/${event.slug}`, availability: open ? "https://schema.org/InStock" : "https://schema.org/SoldOut" })) }} />
    <Navigation />
    <main>
      <section ref={heroRef} className="pt-24 md:pt-28 border-b border-blueprint-line" aria-label="The 2027 Blueprint invitation">
        <div className="max-w-[1440px] mx-auto grid lg:grid-cols-[1.15fr_0.85fr]">
          <div className="px-6 md:px-14 lg:px-20 pt-5 pb-10 md:py-12 lg:py-16 flex flex-col justify-center">
            <Link to="/events" className={`${eyebrow} mb-7 text-blueprint-soft underline underline-offset-4 w-fit`}>All events</Link>
            <p className={`${eyebrow} mb-4`}>THE 2027 BLUEPRINT</p>
            <h1 className="font-serif text-[3.4rem] sm:text-7xl lg:text-[6.5rem] leading-[0.98] italic tracking-tight">Design your year.</h1>
            <p className={`${body} max-w-lg mt-6`}>{copy.hero}</p>
            <div className="mt-6 md:mt-8 border-y border-blueprint-line py-4 space-y-2">
              <p className="text-xs md:text-sm font-medium">{date} | Storm Wellness Club</p>
              <p className="text-xs md:text-sm">{time} <span className="text-blueprint-soft">Michigan time</span></p>
              <p className="text-sm font-medium">{prices}</p>
            </div>
            <div className="mt-5 md:mt-7">{reserve("w-full sm:w-auto bg-blueprint-ink text-blueprint-paper hover:bg-blueprint-ink/90")}</div>
            <p className="text-xs mt-3 text-blueprint-soft">Open to members and nonmembers.</p>
            {loadError && <p className="text-sm mt-3" role="alert">We couldn't confirm current availability. Please refresh before reserving.</p>}
            {!open && <p className="text-sm mt-3">{ended ? "This evening has ended." : "Reservations are not currently open."}</p>}
          </div>
          <figure className="px-6 pb-8 lg:px-0 lg:pb-0 flex flex-col justify-center lg:border-l border-blueprint-line">
            <img src={blueprintImagery.nextChapter.url} alt="My next chapter is softer, richer, and aligned." className="w-full aspect-square object-contain" />
            <figcaption className="text-[10px] tracking-wide text-blueprint-soft py-3 lg:px-6">A thought for your next chapter. Visual inspiration.</figcaption>
          </figure>
        </div>
      </section>
      <section className="px-6 md:px-14 py-14 md:py-20 max-w-[1200px] mx-auto grid md:grid-cols-[0.95fr_1.05fr] gap-8 md:gap-16" aria-labelledby="blueprint-intention">
        <h2 id="blueprint-intention" className={`${heading} max-w-md`}>An evening dedicated to the woman you are becoming.</h2>
        <div className="space-y-5">{paragraphs(copy.intention)}</div>
      </section>
      <section className="bg-blueprint-ink text-blueprint-paper px-6 md:px-14 py-14 md:py-20" aria-labelledby="blueprint-psychology">
        <div className="max-w-[1090px] mx-auto grid md:grid-cols-[0.95fr_1.05fr] gap-9 md:gap-16">
          <h2 id="blueprint-psychology" className={`${heading} italic max-w-sm`}>From envisioning to becoming.</h2>
          <div className="space-y-5">{paragraphs(copy.psychology)}</div>
        </div>
      </section>
      <section className="max-w-[1280px] mx-auto px-6 md:px-14 py-14 md:py-20" aria-labelledby="blueprint-evening">
        <h2 id="blueprint-evening" className={`${heading} mb-9 md:mb-12`}>Your evening at Storm</h2>
        <div className="grid md:grid-cols-[0.95fr_1.05fr] gap-9 md:gap-14 items-start">
          <figure className="md:sticky md:top-28">
            <img src={blueprintImagery.creativeTable.url} alt="Creative-table inspiration: women making vision boards with magazines, flowers and coffee." className="w-full h-auto" loading="lazy" />
            <figcaption className="text-[10px] tracking-wide mt-3 text-blueprint-soft">Creative-table inspiration. Not a photograph of a Storm event.</figcaption>
          </figure>
          <div>{copy.experiences.map(([title, text], i) => <article key={title} className="border-t border-blueprint-line py-5 md:py-6 grid grid-cols-[1.5rem_1fr] gap-4">
            <span className="text-[10px] text-blueprint-soft pt-2">0{i + 1}</span>
            <div><h3 className="font-serif text-2xl md:text-3xl mb-2">{title}</h3><p className={body}>{text}</p></div>
          </article>)}<p className="font-serif text-2xl border-t border-blueprint-line pt-6">All vision board materials are included in your reservation.</p></div>
        </div>
      </section>
      <section className="max-w-[1280px] mx-auto px-6 md:px-14 pb-14 md:pb-20" aria-label="Inspiration for your next chapter">
        {blueprintChapters.map((chapter) => <div key={chapter.label} className="border-t border-blueprint-line py-8 md:py-12 grid md:grid-cols-[9rem_1fr] gap-5 md:gap-10" data-testid="blueprint-chapter">
          <p className={eyebrow}>{chapter.label}</p>
          <div className={`grid gap-4 md:gap-7 items-start ${chapter.images.length === 1 ? "max-w-md" : chapter.images.length === 2 ? "grid-cols-2 max-w-3xl" : "grid-cols-2 md:grid-cols-3"}`}>
            {chapter.images.map((image, i) => <img key={image.url} src={image.url} alt={image.alt} loading="lazy" className={`w-full h-auto ${i % 2 ? "md:mt-12" : ""} ${chapter.images.length === 3 && i === 0 ? "col-span-2 md:col-span-1" : ""}`} />)}
          </div>
        </div>)}
        <p className="text-[10px] tracking-wide text-blueprint-soft border-t border-blueprint-line pt-4">Visual inspiration for your next chapter. Not photographs of a Storm event, and not a promise of an outcome.</p>
      </section>
      <section className="bg-blueprint-letter px-6 md:px-14 py-14 md:py-20 border-y border-blueprint-line" aria-labelledby="blueprint-founder">
        <div className="max-w-[740px] mx-auto">
          <p className={`${eyebrow} mb-6`}>A NOTE FROM OUR FOUNDER</p>
          <h2 id="blueprint-founder" className={`${heading} mb-8`}>An intention that extends beyond one evening.</h2>
          <div className="space-y-5">{paragraphs(copy.letter)}</div>
          <p className="mt-8 text-sm">With love,</p><p className="font-serif italic text-5xl mt-2">Storm</p>
          <p className="text-xs text-blueprint-soft mt-3">Founder, Storm Wellness Club</p>
        </div>
      </section>
      <section className="max-w-[1090px] mx-auto px-6 md:px-14 py-14 md:py-16 grid md:grid-cols-[0.85fr_1.15fr] gap-7 md:gap-12" aria-labelledby="blueprint-community">
        <h2 id="blueprint-community" className="font-serif text-4xl md:text-5xl">Gathering at Storm</h2>
        <div><p className={body}>{copy.gathering}</p><p className="text-xs leading-relaxed mt-6 text-blueprint-soft">The earlier sound experience · Under the Harvest Moon · Higher Self Society's first gathering</p></div>
      </section>
      <section className="max-w-[1090px] mx-auto px-6 md:px-14 pb-14 md:pb-20" aria-labelledby="blueprint-questions">
        <h2 id="blueprint-questions" className="font-serif text-3xl md:text-4xl mb-6">Before the evening</h2>
        {faq.map(([q,a]) => <details key={q} className="border-t border-blueprint-line py-4 group"><summary className="text-sm cursor-pointer leading-relaxed">{q}</summary><p className={`${body} max-w-3xl pt-3 text-blueprint-soft`}>{a}</p></details>)}
      </section>
      <section ref={bookingRef} id="reserve" className="bg-blueprint-ink text-blueprint-paper px-6 md:px-14 py-14 md:py-20 scroll-mt-24" aria-labelledby="blueprint-reserve">
        <div className="max-w-[1090px] mx-auto grid md:grid-cols-2 gap-8 md:gap-16">
          <div><p className={`${eyebrow} mb-5`}>The 2027 Blueprint</p><h2 id="blueprint-reserve" className={`${heading} italic`}>Design your year.</h2><p className="text-sm mt-6">{date}</p><p className="text-sm mt-2">{time} Michigan time</p><p className="text-sm mt-2">Storm Wellness Club | Livonia, Michigan</p><p className="text-xs mt-5">Open to members and nonmembers.</p><figure className="mt-7 max-w-sm"><img src={blueprintImagery.visionBoard.url} alt="A vision board of inspiration images around a card reading The 2027 Blueprint, Friday, December 18, 5:30 to 7:30 PM, Storm Wellness Club, Reserve your place." loading="lazy" className="w-full h-auto" data-testid="blueprint-vision-board" /><figcaption className="text-[10px] mt-3">Visual inspiration for your next chapter.</figcaption></figure></div>
          <div className="flex flex-col justify-center"><p className="text-base mb-5 font-medium">{prices}</p><p className={`${body} mb-7`}>All vision board materials are included in your reservation.</p>{reserve("bg-blueprint-paper text-blueprint-ink hover:bg-blueprint-paper/90 w-full")}
            <a className="text-xs underline underline-offset-4 mt-5 w-fit" href={addToCalendarUrl(event)} target="_blank" rel="noreferrer">Add to calendar</a>
          </div>
        </div>
      </section>
    </main>
    <Footer />
    {!heroVisible && !bookingVisible && !buyOpen && canBuy && <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-blueprint-paper border-t border-blueprint-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" data-testid="blueprint-mobile-reserve">{reserve("bg-blueprint-ink text-blueprint-paper w-full hover:bg-blueprint-ink/90")}</div>}
    <BuyTicketsDialog event={{ slug: event.slug, title: event.title, starts_at: event.starts_at, venue: event.venue, member_price_cents: event.member_price_cents ?? 0, non_member_price_cents: event.non_member_price_cents ?? 0 }} open={buyOpen} onOpenChange={setBuyOpen} />
  </div>;
}
