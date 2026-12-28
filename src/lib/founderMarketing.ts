import { MARKETING_KEYS, type MarketingKey } from "../../supabase/functions/founder-agent/marketing";
import { daysUntil, dayWord, longDay, plural, type ClubEvent } from "@/lib/founder";

/** The marketing team as the page shows it: who they are, what they can start on, and what they need from the owner first. */
export type CampaignResult = { name: string; date: string; sent: number; opened: number; clicked: number };
export type MarketingJob = { label: string; ask: string; /** What to paste before it can start. */ needs?: string };
export const MARKETING_TEAM: { key: MarketingKey; name: string; does: string }[] = [
  { key: "marketing", name: "Marketing director", does: "Takes one goal, finds the idea and gives each specialist their part" },
  { key: "planner", name: "Content planner", does: "Decides what goes out, when, and what to film" },
  { key: "audience", name: "Audience researcher", does: "Works out who Storm is for and what holds them back" },
  { key: "voice", name: "Brand voice", does: "Keeps every word sounding like Storm" },
  { key: "reels", name: "Reels and carousels", does: "Writes films, slides and opening lines" },
  { key: "campaigns", name: "Emails and launches", does: "Writes emails, texts, replies and invitations" },
  { key: "growth", name: "Growth analyst", does: "Reads the numbers and says what to change" },
  { key: "design", name: "Photo and design", does: "Directs photographs, slides, covers and flyers" },
  { key: "community", name: "Community and reviews", does: "Answers comments, messages and reviews" },
  { key: "search", name: "Google and search", does: "Helps people nearby find you" },
  { key: "ads", name: "Ads specialist", does: "Plans paid tests and reads what came back" },
  { key: "partners", name: "Partners and press", does: "Opens doors through people others already trust" },
];
export const marketingName = (k: string) => MARKETING_TEAM.find((a) => a.key === k)?.name;
export { MARKETING_KEYS, type MarketingKey };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The next full month to plan, which is the one after this. */
export const planMonth = (today: string) => { const m = Number(today.slice(5, 7)), y = Number(today.slice(0, 4)); return m === 12 ? `January ${y + 1}` : `${MONTHS[m]} ${y}`; };

export function marketingJobs(k: MarketingKey, today: string, fill?: ClubEvent): MarketingJob[] {
  const month = planMonth(today), on = fill ? `${fill.title} on ${longDay(fill.date)}` : "";
  if (k === "marketing") return [
    { label: `Plan ${month.split(" ")[0]}`, ask: `Plan the club’s marketing for ${month}. Choose one idea to build the month around, say why, and give your team their parts.` },
    { label: "Plan the next 90 days", ask: "Plan the club’s next 90 days as three monthly themes that build on each other. Mark the three pieces that deserve the most effort and say why. Then give your team the first month." },
    { label: "Show what a wellness club is", ask: "Most people do not know what a wellness club is. Find one idea that makes them feel it, and give your team their parts." },
  ];
  if (k === "planner") return [
    { label: `Plan 12 posts for ${month.split(" ")[0]}`, ask: `Plan 12 posts for ${month}: 4 reels, 4 sets of slides and 4 story sets. For each give the day, the idea in one line and what to film.` },
    { label: "Plan a filming day", ask: "Plan one four-hour filming day at the club that gives us two weeks of content. Give the time, the place, what to film and which posts it makes. Change places and clothes as little as possible and leave 30 minutes for captions." },
    { label: "Start a weekly series", ask: "Give me three weekly series people would come back for, each with a name, the same opening every time and a set length. Pick the one you would do and plan its first four episodes." },
    { label: "Turn one idea into seven", ask: "Turn this one idea into seven pieces: a reel, slides, a story set, an email, a text, a post for the café and a post for Spa Aella. Write each for the place it lives.", needs: "The idea" },
    { label: "Find the dates that matter", ask: "List the dates in the next six months that truly matter to our people, why each matters, one idea for it and when to start. Leave out any that do not fit Storm." },
  ];
  if (k === "audience") return [
    { label: "Follow someone before they join", ask: "Take me through the four stages before someone joins: they have not heard of us, they are curious, they are comparing, they are ready. For each say what they think, what they search for and two things we should make." },
    { label: "Read these comments", ask: "Read these comments and messages. Find the biggest worries and the biggest wishes, in their own words, with how often each came up and one thing to make for each.", needs: "Up to 20 comments or messages, without names" },
    { label: "Write story questions", ask: "Write a six-part story set that asks our followers what they want more of and what wears them out, using polls and question boxes. Then say how to turn the answers into posts." },
    { label: "Say who Storm is not for", ask: "Write a kind, honest list of six people Storm is not for, with the reason behind each, so the right people lean in. Then turn it into slides and a caption." },
    { label: "Find what others miss", ask: "Here is what similar places post. Find five subjects nobody covers well, why each matters to our people, our angle and the first post.", needs: "What you have noticed on five accounts" },
  ];
  if (k === "voice") return [
    { label: "Check these words", ask: "Check these words. For each piece say keep, change or reject, why in one line, and write the better version.", needs: "The caption, email or page to check" },
    { label: "Say what Storm is in one sentence", ask: "Write ten versions of one sentence that says what Storm Wellness Club is to someone who has never heard of a wellness club. Rate each for how clear and how different it is, pick one and say where to use it." },
    { label: "Plan the three pinned posts", ask: "Plan the three pinned posts at the top of our page, so a new visitor knows what this place is, feels something and knows what to do next. Give the format, the opening and the main points of each." },
    { label: "Plan the story highlights", ask: "Plan five story highlights that answer what people ask before they first visit. Give each a name under 10 characters, what goes inside in order and a cover idea." },
    { label: "Write our voice guide", ask: "Read these captions and write a one-page voice guide: three words for how we sound, phrases we use, phrases we never use, and one dull caption made better.", needs: "Five captions you love" },
  ];
  if (k === "reels") return [
    { label: "Write one great reel", ask: "Write one reel that makes someone understand what a wellness club feels like. Borrow a form everybody knows and make it ours. It must be possible to film on a phone." },
    ...(fill && !fill.round ? [{ label: `Make a reel for ${fill.title}`, ask: `Write one short film for ${on}: what to film shot by shot, the words on screen and the caption.` }] : []),
    { label: "A real day at the club", ask: "Plan a day at the club as a reel of 8 to 10 clips, under 30 seconds in all, that shows real moments. For each give what to film, the words on screen and the seconds." },
    { label: "Make a carousel to send a friend", ask: "Write seven slides about our world that someone would send to a friend. Give the words for each slide and the caption." },
    { label: "Give me opening lines", ask: "Write eight opening lines for silent reels, each under seven words and true of Storm. For each say what is in the shot and what the film must then deliver. Pick the best two." },
  ];
  if (k === "campaigns") return [
    ...(fill ? [{ label: `Invite people to ${fill.title}`, ask: fill.round ? `Help fill ${on}. It is for members only, so write to members who have not answered yet: one short email and one text. No public post.` : `Help fill ${on}. Write one short email, one text and one reminder for the day before.` }] : []),
    { label: "Welcome someone new", ask: "Write a welcome series of five emails for someone who has just found Storm and has not visited yet. Each does one job, and none of them pushes." },
    { label: "Invite people back", ask: "Write to people who have not visited in a while. Reconnect first, share one useful thing, then mention what is new. Give an email and a text." },
    { label: "Answer “how much is it?”", ask: "Write how we answer someone who messages to ask about membership and the price: the first reply, three questions to understand what they need, how we share the price, and two follow-ups if they go quiet. Never pushy." },
    { label: "Bring a friend", ask: "Plan how a happy member brings someone in. No money off. Give the idea, how it works, the message that explains it to members and how the front desk notes who brought whom." },
  ];
  if (k === "design") return [
    { label: "Plan a photo shoot", ask: "Plan a two-hour photo shoot at the club on a phone, with window light. Give 12 pictures: who, where, what their hands are doing and what to keep out of frame. Say which three matter most." },
    ...(on ? [{ label: `Design something for ${fill!.title}`, ask: `Direct one printed piece and one story image for ${on}${fill!.round ? ", which is for members only, so nothing public" : ""}. Give the picture, the words in order of size and the layout.` }] : []),
    { label: "Give our page one look", ask: "Write simple rules that make our whole page look like one place: light, colours, how close the camera is, how words sit on pictures, and three things we never post." },
    { label: "Judge this design", ask: "Judge this design from my description. Say what to keep, what to remove and the one change that would help most.", needs: "What the piece looks like and what it says" },
  ];
  if (k === "community") return [
    { label: "Answer this message", ask: "Write our reply to this message or comment.", needs: "The message, without the person’s name" },
    { label: "Answer this review", ask: "Write our reply to this review.", needs: "The review, without the person’s name" },
    { label: "Write our usual answers", ask: "Write warm, short answers to the ten questions people message us most before a first visit. Put anything you do not know in [brackets]." },
    { label: "Plan 15 minutes a day", ask: "Plan a 15-minute daily routine for our Instagram community: who to talk to, what to say that is not empty praise, and what to note down." },
  ];
  if (k === "search") return [
    { label: "Find what people search for", ask: "List 15 things people near Livonia would type when they need what we have. Group them by what the person really wants, and say which page of ours should answer each." },
    { label: "Write our Google profile", ask: "Write our Google Business description, ten services with one line each, and four short updates for the month." },
    { label: "Rewrite this page for search", ask: "Read this page. Write a better title, description and headings, and the questions it should answer.", needs: "The words on the page" },
    { label: "Explain a wellness club to Google", ask: "Write one page that answers “what is a wellness club” for someone in Livonia, with a title, a description, headings and six questions with answers." },
  ];
  if (k === "ads") return [
    { label: "Plan a first small test", ask: "Plan one small paid test that shows whether people nearby want to visit us. One question, two versions, who sees it, where the click goes, and when to stop." },
    { label: "Read my ad results", ask: "Read these ad results. Say what each visit or booking cost, what to stop, what to keep and what to test next.", needs: "Spend, views, clicks and bookings for each ad" },
    { label: "Write three ads", ask: "Write three ads that make someone curious about what a wellness club is. Each needs a picture or film idea, the words and where the click goes." },
  ];
  if (k === "partners") return [
    { label: "Find good partners", ask: "Describe eight kinds of local partner that suit us, why it helps both sides, and the smallest first thing to do together. Pick the best two and write the first message." },
    { label: "Pitch a story to the press", ask: "Find the most tellable true story about us from what you know, and write a short pitch to a local reporter. Put anything I must confirm in [brackets]." },
    ...(on && !fill!.round ? [{ label: `Find a partner for ${fill!.title}`, ask: `Find the right kind of partner for ${on}. Say what they bring, what they get and write the first message.` }] : []),
    { label: "Invite a company", ask: "Plan a quiet afternoon at the club for a local company’s team. Give the hours, what happens, and the note to the person who would say yes. No prices." },
  ];
  return [
    { label: "Read my Instagram numbers", ask: "Read these numbers. Tell me what is really happening, show your sums, and give me up to five things to do next, in order of effect.", needs: "Views, profile visits, website taps, follows, and your best posts" },
    { label: "Read our email results", ask: "Read the results of the emails we sent, from the information you have. What worked, what did not, and what should we change in the next one?" },
    { label: "Fix the profile", ask: "Read our profile. Say why someone might leave without following, give me five fixes and why each helps, then write three new bios.", needs: "The bio, highlight names and pinned posts" },
    { label: "Plan a 30-day push", ask: "Build a 30-day plan around one clear goal that takes no more than 45 minutes a day. By week: what to post, what to put in stories, who to talk to and what to measure." },
    { label: "Set up a monthly review", ask: "Write our one-page monthly review: the questions to answer, the three numbers that matter most, and how to choose the next month’s focus." },
  ];
}

/** One true line about each specialist. Never uses AI. */
export function marketingNow(k: MarketingKey, today: string, fill: { e: ClubEvent; left: number | null } | undefined, results: CampaignResult[] | null | undefined): { line: string; needs: boolean } {
  if (k === "marketing") return !fill ? { line: "Nothing needs filling right now, so there is room for one good idea.", needs: false }
    : fill.left != null ? { line: `${fill.e.title} has ${plural(fill.left, "place")} left to fill by ${dayWord(fill.e.date, today)}.`, needs: fill.left >= (fill.e.places ?? 0) / 2 && daysUntil(fill.e.date, today) <= 14 }
      : { line: `${fill.e.title} is next to promote, ${dayWord(fill.e.date, today)}.`, needs: false };
  if (k === "planner") return { line: `${planMonth(today).split(" ")[0]} is the next month to plan.`, needs: false };
  if (k === "campaigns" && fill) return { line: `${fill.e.title} is the next invitation to write.`, needs: false };
  if (k === "growth") { const r = results?.[0]; return { line: r && r.sent ? `${r.name} was opened by ${r.opened} of ${plural(r.sent, "person", "people")}.` : "Paste your Instagram numbers and I will read them.", needs: false }; }
  return { line: { audience: "Give me real comments and I will tell you what people want.", voice: "Bring me any words before they go out.", reels: "Ready for a film worth sending to a friend.", campaigns: "Ready to write to the people who already know you.", design: "Tell me the piece and I will direct the picture.", community: "Paste a message or review and I will answer it.", search: "Ready to help people nearby find you.", ads: "I plan the test. You decide what it costs.", partners: "Ready to find people worth knowing." }[k], needs: false };
}
export const resultLines = (l: CampaignResult[]) => l.map((r) => `${r.name}, ${r.date}: sent to ${r.sent}, opened by ${r.opened}, clicked by ${r.clicked}`);
