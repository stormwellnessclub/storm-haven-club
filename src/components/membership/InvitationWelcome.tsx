import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { SEOHead } from "@/components/SEOHead";
import logo from "@/assets/storm-logo-dark-trim.png.asset.json";
import lobby from "@/assets/welcome/lobby.asset.json";

export function InvitationWelcome({ onBegin, inviteToken }: { onBegin: () => void; inviteToken?: string | null }) {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <SEOHead title="Your Invitation to Storm Wellness Club" description="Belong to Something Different." path="/apply" noindex />
      <div className="grid min-h-screen lg:grid-cols-[0.9fr_1.1fr]">
        <div className="relative h-[28vh] min-h-[220px] lg:sticky lg:top-0 lg:h-screen">
          <img src={lobby.url} alt="The lobby at Storm Wellness Club" className="h-full w-full object-cover" fetchPriority="high" />
        </div>
        <div className="flex flex-col justify-center px-6 py-10 sm:px-14 sm:py-16 lg:px-20">
          <Link to="/" className="mb-10 block w-40 sm:mb-14" aria-label="Storm Wellness Club home">
            <img src={logo.url} alt="Storm Wellness Club" className="w-full mix-blend-multiply" />
          </Link>
          <div className="max-w-xl">
            <h1 className="font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl xl:text-7xl">Belong to Something Different.</h1>
            <div className="mt-8 space-y-5 text-[15px] leading-relaxed sm:text-base sm:leading-8">
              <p>Storm Wellness Club was created with a vision for how wellness could become a more meaningful part of everyday life, through the experiences we share, the relationships we build and the time we dedicate to ourselves.</p>
              <p>Every person who becomes part of our community contributes to that vision.</p>
              <p>We invite you to give this decision the same thoughtful consideration. Before applying, take a moment to discover our offerings, understand our membership requirements and envision the place Storm Wellness Club could hold in your life.</p>
              <p>If you are ready to begin that chapter, should your application be approved, your invitation awaits.</p>
            </div>
            <div className="mt-10 flex flex-col items-start gap-5">
              <Button size="lg" onClick={onBegin} className="min-h-14 w-full rounded-none sm:w-auto">Begin My Application</Button>
              <Link to={inviteToken ? `/memberships?invite=${inviteToken}` : "/memberships"} target="_blank" rel="noopener noreferrer" className="text-sm underline underline-offset-4 decoration-border hover:decoration-foreground">Discover Membership</Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}