import { Button } from "@/components/ui/button";
import { canJoinSociety, societySignupsClosed } from "@/lib/societySignup";
import { selectableSocietyThemes } from "@/lib/societyPreferences";
import { SocietyBookVote, SocietyNextBallot } from "@/components/society/SocietyBookVote";
import { NEXT_BOOK_VOTE_SLUG, NEXT_BOOK_VOTE_CLOSES_LABEL, NEXT_ROUND, isNextVoteOpen, SOCIETY_BOOKS } from "@/lib/societyBooks";
import { useMyEventVote } from "@/hooks/useEventVote";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SocietyRsvp } from "@/components/society/SocietyRsvp";
import { SocietyCurrentlyReading, SocietyNextRound, useSocietyRounds, gatheringWhen, bookFor } from "@/components/society/SocietyCurrentlyReading";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/contexts/AuthContext";
import { useUserMembership } from "@/hooks/useUserMembership";
import { useStaffEventAccess } from "@/hooks/useStaffEventAccess";
import {
  SOCIETY_RHYTHMS,
  SOCIETY_THEMES,
  useMySocietyInterest,
  useSubmitSocietyInterest,
} from "@/hooks/useHigherSelfSociety";
import heroImg from "@/assets/society/shelf.jpg.asset.json";
import quoteImg from "@/assets/society/quote.jpg.asset.json";
import pagesImg from "@/assets/society/pages.jpg.asset.json";
import heartImg from "@/assets/society/heart.jpg.asset.json";
import botanicalImg from "@/assets/society/botanical.jpg.asset.json";

const gold = "text-[hsl(var(--society-gold))]";
const muted = "text-[hsl(var(--society-muted))]";
const field =
  "w-full bg-[hsl(var(--society-bg))] border border-[hsl(var(--society-line))] rounded-sm px-4 py-3 text-[hsl(var(--society-cream))] placeholder:text-[hsl(var(--society-muted))] focus:outline-none focus:border-[hsl(var(--society-gold))]";

export default function HigherSelfSociety() {
  const { user } = useAuth();
  const { data: membership, isLoading: memLoading } = useUserMembership();
  const { data: staffAccess, isLoading: staffLoading } = useStaffEventAccess();
  const { data: mine } = useMySocietyInterest();
  const submit = useSubmitSocietyInterest();
  const qc = useQueryClient();
  const { data: myVote } = useMyEventVote(NEXT_BOOK_VOTE_SLUG);
  const [vote, setVote] = useState("");
  useEffect(() => { if ((myVote as any)?.option_key) setVote((myVote as any).option_key); }, [myVote]);
  const voteOpen = isNextVoteOpen();
  // Links from Events land on the sign-up box once it renders.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
    return () => window.clearTimeout(t);
  }, []);
  const onList = !!mine && (mine as any).status !== "removed";
  const canVote = !!user && canJoinSociety(membership, staffAccess === true);
  const [savingVote, setSavingVote] = useState(false);
  const saveVote = async () => {
    if (!user || !vote) return;
    setSavingVote(true);
    try { await upsertVote(user.id); toast.success("Your vote is saved"); }
    catch (err: any) { toast.error(err?.message || "Your vote didn't save. Please try again."); }
    finally { setSavingVote(false); }
  };
  const upsertVote = async (uid: string) => {
    const { error } = await supabase.from("event_votes").upsert(
      { event_slug: NEXT_BOOK_VOTE_SLUG, user_id: uid, option_key: vote, voter_type: "member" },
      { onConflict: "event_slug,user_id" });
    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["my-event-vote", NEXT_BOOK_VOTE_SLUG] });
  };
  const votedTitle = SOCIETY_BOOKS.find((b) => b.key === (myVote as any)?.option_key)?.title;

  const [themes, setThemes] = useState<string[]>([]);
  const [rhythm, setRhythm] = useState("thursday_evening");
  const [book, setBook] = useState("");
  const [reason, setReason] = useState("");
  const [guest, setGuest] = useState(false);
  const [guestName, setGuestName] = useState("");
  // Members already on the list can add a recommendation without signing up again.
  const [rec, setRec] = useState("");
  const saveRec = async () => {
    if (!rec.trim()) return;
    try {
      await submit.mutateAsync({ themes, rhythm, book: rec.trim(), reason: "", guest, guestName });
      setRec("");
      toast.success("Thank you. Your recommendation is saved.");
    } catch (err: any) { toast.error(err?.message || "We couldn't save that. Please try again."); }
  };
  const nextDay = NEXT_ROUND.meetingLabel.split(" · ")[0];
  const nextMonth = nextDay.split(", ")[1]?.split(" ")[0] ?? "this month";

  useEffect(() => {
    if (!mine) return;
    setThemes(selectableSocietyThemes(mine.themes ?? []));
    setRhythm(mine.preferred_rhythm ?? "thursday_evening");
    // Old round answers shouldn't prefill the next-round book pick.
    const inNextRound = (mine as any).joined_round_key === NEXT_ROUND.key;
    setBook(inNextRound ? mine.book_suggestion ?? "" : "");
    setReason(inNextRound ? mine.book_reason ?? "" : "");
    setGuest(!!mine.guest_requested);
    setGuestName(mine.guest_name ?? "");
  }, [mine]);

  const isMember = canJoinSociety(membership, staffAccess === true);
  const rounds = useSocietyRounds();
  const curBook = bookFor(rounds.current);
  const statusLine = rounds.current
    ? `Now reading ${curBook?.title ?? "our next book"} · gathering ${gatheringWhen(rounds.current).split(" · ")[0]}`
    : null;
  const guestAllowed =
    isMember &&
    (!!membership?.is_founding_member || /diamond/i.test(membership?.membership_type ?? ""));

  const toggle = (t: string) =>
    setThemes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMember) {
      toast.error("Next-round sign-ups are reserved for Storm Wellness Club members.");
      return;
    }
    try {
      await submit.mutateAsync({ themes, rhythm, book, reason, guest, guestName });
      if (vote && voteOpen && vote !== (myVote as any)?.option_key) await upsertVote(user.id);
      toast.success("You're on the list for the next round.");
    } catch (err: any) {
      toast.error(err?.message || "We couldn't save that. Please try again.");
    }
  };

  return (
    <Layout>
      <div className="society-theme">
        {/* Opening */}
        <section className="relative min-h-[70vh] flex items-end overflow-hidden">
          <img
            src={heroImg.url}
            alt="Shelves of leather-bound books"
            className="absolute inset-0 w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[hsl(var(--society-bg))] via-[hsl(var(--society-bg)/0.6)] to-transparent" />
          <div className="relative container mx-auto px-6 pb-16 max-w-3xl">
            <p className={`uppercase tracking-[0.35em] text-xs ${gold}`}>A Storm Member Ritual</p>
            <h1 className="font-serif text-5xl md:text-7xl mt-4 leading-tight">The Higher Self Society</h1>
            <p className={`mt-6 text-lg md:text-xl font-serif italic ${muted}`}>
              An intimate reading circle for members who read to grow — one book, one evening a month, and
              the conversations that stay with you long after.
            </p>
            {statusLine && <p className={`mt-6 text-sm ${gold}`}>{statusLine}</p>}
            <a href="#next-round"
              className="inline-block mt-6 px-6 py-3 uppercase tracking-[0.2em] text-xs bg-[hsl(var(--society-gold))] text-[hsl(var(--society-bg))]">
              Join the {nextDay.split(", ")[1]} gathering &amp; vote
            </a>
          </div>
        </section>

        <SocietyCurrentlyReading />
        <SocietyNextRound>
        {/* House rules, ballot, then the member's action */}
        <div id="vote" className="mt-8 text-left max-w-2xl mx-auto scroll-mt-24">
          <div className="border border-[hsl(var(--society-line)/0.6)] p-6 rounded-sm">
            <p className={`text-xs uppercase tracking-[0.2em] ${gold}`}>How it works</p>
            <ul className={`mt-3 space-y-2 text-sm leading-relaxed ${muted}`}>
              <li><span className="text-[hsl(var(--society-cream))]">Join once.</span> You stay on the list for every monthly gathering. No need to sign up again.</li>
              <li><span className="text-[hsl(var(--society-cream))]">Skipping a month?</span> Tap "Can't make it" for that gathering so your seat goes to another member.</li>
              <li><span className="text-[hsl(var(--society-cream))]">Vote for the next book</span> before voting closes. Nonfiction only.</li>
            </ul>
          </div>

          <div className="mt-10">
            <p className="font-serif text-2xl text-center">Vote for the book we'll read</p>
            <p className={`mt-2 text-sm text-center ${muted}`}>
              {voteOpen ? `Pick one. Voting and sign-ups close ${NEXT_BOOK_VOTE_CLOSES_LABEL}.` : "Voting is closed."}
            </p>
            <div className="mt-4"><SocietyNextBallot value={vote} onChange={setVote} disabled={!voteOpen || !canVote} /></div>
          </div>

          {!user ? (
            <AccessPanel
              title="Reserved for members"
              body="Sign in to your Storm Wellness Club member account to join and vote."
              cta={{ to: "/auth?redirect=/rituals/higher-self-society", label: "Sign in" }}
              secondary={{ to: "/memberships", label: "Explore membership" }}
            />
          ) : memLoading || staffLoading ? (
            <p className={`text-center mt-10 ${muted}`}>One moment…</p>
          ) : !isMember ? (
            <AccessPanel
              title="A members' ritual"
              body="Sign-ups are for Storm Wellness Club members only. Founding and Diamond members may request a guest seat, subject to approval and available space."
              cta={{ to: "/memberships", label: "Explore membership" }}
              secondary={{ to: "/apply", label: "Apply" }}
            />
          ) : onList ? (
            <div className="mt-8 space-y-6 bg-[hsl(var(--society-surface))] border border-[hsl(var(--society-line)/0.6)] p-8 rounded-sm text-center">
              <p className={`text-xs uppercase tracking-[0.2em] ${gold}`}>You're already a member of the Society</p>
              {rounds.signupRound && (
                <div>
                  <SocietyRsvp eventId={rounds.signupRound.id} roundPrompt={`Are you joining the ${nextMonth} round?`} />
                  <p className={`mt-3 text-sm ${muted}`}>
                    No need to sign up again. Seats are limited, so please answer by {NEXT_BOOK_VOTE_CLOSES_LABEL.split(" at ")[0]}. If you sit this round out, your seat can go to another member.
                  </p>
                </div>
              )}
              {votedTitle && <p className={`text-sm ${gold}`}>Your vote: {votedTitle}</p>}
              {voteOpen && !votedTitle && <p className={`text-sm ${muted}`}>Then pick a book above and save your vote.</p>}
              {voteOpen && (
                <Button type="button" disabled={!vote || vote === (myVote as any)?.option_key || savingVote} onClick={saveVote}
                  className="w-full py-4 uppercase tracking-[0.25em] text-sm bg-[hsl(var(--society-gold))] text-[hsl(var(--society-bg))] hover:opacity-90 disabled:opacity-50">
                  {savingVote ? "Saving…" : votedTitle ? "Change my vote" : "Save my vote"}
                </Button>
              )}
              {voteOpen && (
                <div className="text-left space-y-3 border-t border-[hsl(var(--society-line)/0.5)] pt-6">
                  <label htmlFor="society-book-recommendation-member" className="font-serif text-xl block">Other recommendations</label>
                  <input id="society-book-recommendation-member" className={field} value={rec} maxLength={300} onChange={(e) => setRec(e.target.value)} placeholder="Nonfiction title and author (optional)" />
                  <Button type="button" variant="outline" disabled={!rec.trim() || submit.isPending} onClick={saveRec}
                    className="w-full py-3 uppercase tracking-[0.2em] text-xs bg-transparent border-[hsl(var(--society-gold))] text-[hsl(var(--society-gold))] hover:bg-[hsl(var(--society-gold)/0.1)] hover:text-[hsl(var(--society-gold))] disabled:opacity-50">
                    {submit.isPending ? "Saving…" : "Send recommendation"}
                  </Button>
                </div>
              )}
            </div>
          ) : societySignupsClosed(rounds.signupRound) ? (
            <p className={`text-center mt-10 ${muted}`}>Sign-ups are closed for this round.</p>
          ) : (
            <form onSubmit={onSubmit}
              className="mt-8 space-y-8 bg-[hsl(var(--society-surface))] border border-[hsl(var(--society-line)/0.6)] p-8 rounded-sm">
              <p className={`text-sm ${muted}`}>Pick a book above, then join. You'll stay on the list for every month after this.</p>
              <div className="space-y-3">
                <label htmlFor="society-book-recommendation" className="font-serif text-xl block">Other recommendations</label>
                <input id="society-book-recommendation" className={field} value={book} maxLength={300} onChange={(e) => setBook(e.target.value)} placeholder="Nonfiction title and author (optional)" />
              </div>

              {guestAllowed && (
                <div className="border-t border-[hsl(var(--society-line)/0.5)] pt-6 space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" checked={guest} onChange={(e) => setGuest(e.target.checked)} className="accent-[hsl(var(--society-gold))]" />
                    <span className="font-serif text-xl">Request a guest seat</span>
                  </label>
                  <p className={`text-sm ${muted}`}>
                    A privilege for Founding and Diamond members. Guest seats are confirmed by our team.
                  </p>
                  {guest && (
                    <input className={field} value={guestName} maxLength={120} onChange={(e) => setGuestName(e.target.value)} placeholder="Guest's name" />
                  )}
                </div>
              )}

              <Button type="submit" disabled={submit.isPending}
                className="w-full py-4 uppercase tracking-[0.25em] text-sm bg-[hsl(var(--society-gold))] text-[hsl(var(--society-bg))] hover:opacity-90 disabled:opacity-50">
                {submit.isPending ? "Saving…" : "Join & vote"}
              </Button>
            </form>
          )}
        </div>
        </SocietyNextRound>

        {/* About the Society */}
        <section className="container mx-auto px-6 py-16 max-w-5xl grid md:grid-cols-3 gap-10 border-b border-[hsl(var(--society-line)/0.5)]">
          {[
            ["Monthly gathering", "One carefully chosen book, discussed by candlelight in an unhurried evening."],
            ["Members only", "Open to every Storm Wellness Club member. Founding and Diamond members may request a guest seat."],
            ["How books are chosen", "Members vote on a nonfiction ballot and can recommend titles. Storm Wellness Club confirms the book for each round."],
          ].map(([t, d]) => (
            <div key={t}>
              <h3 className={`font-serif text-2xl ${gold}`}>{t}</h3>
              <p className={`mt-3 leading-relaxed ${muted}`}>{d}</p>
            </div>
          ))}
        </section>

        {/* Quote & imagery */}
        <section className="container mx-auto px-6 py-20 max-w-5xl grid md:grid-cols-2 gap-12 items-center">
          <img src={quoteImg.url} alt="An open book reading: Self love is the highest frequency" className="w-full aspect-[4/5] object-cover rounded-sm" loading="lazy" />
          <div>
            <p className={`uppercase tracking-[0.35em] text-xs ${gold}`}>The spirit of the circle</p>
            <p className="font-serif text-3xl md:text-4xl mt-5 leading-snug italic">
              "A room of people who read to become more fully themselves."
            </p>
            <p className={`mt-6 leading-relaxed ${muted}`}>
              Each month we gather around one book: part reflection, part conversation, all intention. Come as you are, and leave with a new way of seeing.
            </p>
          </div>
        </section>

        <section className="grid grid-cols-3 gap-1 md:gap-2 px-1 md:px-2">
          {[[pagesImg, "Open pages scattered together"], [heartImg, "Book pages folded into a heart"], [botanicalImg, "Book pages with pressed flowers"]].map(([img, alt]: any) => (
            <img key={alt} src={img.url} alt={alt} className="w-full aspect-square object-cover" loading="lazy" />
          ))}
        </section>

        <section className="container mx-auto px-6 py-12 max-w-4xl space-y-4">
          {rounds.past.length > 0 && (
            <details className="border-t border-[hsl(var(--society-line)/0.5)] pt-4">
              <summary className="cursor-pointer font-serif text-2xl">Past Rounds</summary>
              <ul className="mt-4 space-y-3">
                {rounds.past.map((g) => (
                  <li key={g.id} className={muted}>
                    <span className="font-serif text-lg text-[hsl(var(--society-cream))]">{bookFor(g)?.title ?? g.subtitle}</span> · {gatheringWhen(g).split(" · ")[0]}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <details className="border-t border-[hsl(var(--society-line)/0.5)] pt-4">
            <summary className="cursor-pointer font-serif text-2xl">Book recommendations to explore</summary>
            <SocietyBookVote />
          </details>
        </section>
      </div>
    </Layout>
  );
}

function AccessPanel({
  title,
  body,
  cta,
  secondary,
}: {
  title: string;
  body: string;
  cta: { to: string; label: string };
  secondary: { to: string; label: string };
}) {
  return (
    <div className="mt-10 text-center bg-[hsl(var(--society-surface))] border border-[hsl(var(--society-line)/0.6)] p-10 rounded-sm">
      <h3 className="font-serif text-3xl">{title}</h3>
      <p className={`mt-3 ${muted}`}>{body}</p>
      <div className="mt-6 flex justify-center gap-4 flex-wrap">
        <Link to={cta.to} className="px-6 py-3 uppercase tracking-[0.2em] text-xs bg-[hsl(var(--society-gold))] text-[hsl(var(--society-bg))]">
          {cta.label}
        </Link>
        <Link to={secondary.to} className="px-6 py-3 uppercase tracking-[0.2em] text-xs border border-[hsl(var(--society-gold))] text-[hsl(var(--society-gold))]">
          {secondary.label}
        </Link>
      </div>
    </div>
  );
}
