// Higher Self Society book selection vote — single source of truth for titles.
export const SOCIETY_BOOK_VOTE_SLUG = "hss-book-vote-2026-1";
/** Closes 11:59:59 PM Detroit time, Friday Oct 23, 2026 (EDT, UTC-4). Mirrored in the event_votes policy. */
export const SOCIETY_BOOK_VOTE_CLOSES_AT = new Date("2026-10-24T03:59:59Z");
/** Round 1 vote is closed; kept for history. */
export const isBookVoteOpen = (_now: Date = new Date()) => false;

/** January 14 round ballot. Closes 11:59:59 PM Detroit time, Friday Dec 11, 2026 (EST, UTC-5). Mirrored in event_votes policy. */
export const ROUND2_BOOK_VOTE_SLUG = "hss-book-vote-2027-01";
export const ROUND2_BOOK_VOTE_CLOSES_AT = new Date("2026-12-12T04:59:59Z");
export const isRound2VoteOpen = (now: Date = new Date()) => now < ROUND2_BOOK_VOTE_CLOSES_AT;
/** New books first, then picks from the previous list. */
export const ROUND2_NEW_BOOK_KEYS = ["power_of_now", "the_one_thing", "the_alchemist", "seven_habits", "four_agreements", "dopamine_nation", "pivot_year"];
export const ROUND2_RETURNING_BOOK_KEYS = ["breaking_the_habit", "atomic_habits", "mountain_is_you"];
export const ROUND2_BALLOT_KEYS = [...ROUND2_NEW_BOOK_KEYS, ...ROUND2_RETURNING_BOOK_KEYS];

/** February 11 round ballot. Closes with sign-ups, 11:59:59 PM Detroit time, Saturday Jan 9, 2027 (EST, UTC-5). Mirrored in the event_votes trigger/policy and events.signup_closes_at. */
export const NEXT_BOOK_VOTE_SLUG = "hss-book-vote-2027-02";
export const NEXT_BOOK_VOTE_CLOSES_AT = new Date("2027-01-10T04:59:59Z");
export const NEXT_BOOK_VOTE_CLOSES_LABEL = "Saturday, January 9 at 11:59 PM";
export const isNextVoteOpen = (now: Date = new Date()) => now < NEXT_BOOK_VOTE_CLOSES_AT;
/** New books shown first; earlier unread options sit in a closed drop-down but stay votable. */
export const NEXT_NEW_BOOK_KEYS = ["ask_and_it_is_given", "super_attractor", "power_of_awareness", "you_are_a_badass", "the_magic", "seat_of_the_soul", "cant_hurt_me"];
export const NEXT_EARLIER_BOOK_KEYS = ["pivot_year", "four_agreements", "dopamine_nation", "the_one_thing", "the_alchemist", "seven_habits", "atomic_habits", "mountain_is_you", "breaking_the_habit"];
export const NEXT_BALLOT_KEYS = [...NEXT_NEW_BOOK_KEYS, ...NEXT_EARLIER_BOOK_KEYS];

export interface SocietyBook {
  key: string;
  title: string;
  author: string;
  isbn: string;
  synopsis: string;
  /** Approximate page count of the pictured edition. */
  pages?: number;
  /** Storm's own pick, shown with a gold star. */
  stormPick?: boolean;
}

export const coverUrl = (isbn: string) => `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;

export const SOCIETY_BOOKS: SocietyBook[] = [
  { key: "ask_and_it_is_given", title: "Ask and It Is Given: Learning to Manifest Your Desires", author: "Esther and Jerry Hicks", isbn: "9781401904593", pages: 314,
    synopsis: "A guide to getting clear on what you want and how you feel about it. The Hickses explain how attention and emotion shape what we draw toward us, followed by 22 simple practices for shifting your mood and focus day to day." },
  { key: "super_attractor", title: "Super Attractor: Methods for Manifesting a Life beyond Your Wildest Dreams", author: "Gabrielle Bernstein", isbn: "9781401957162", pages: 256,
    synopsis: "Bernstein's case for doing less forcing and more trusting. She shares the practical steps she uses to release fear, feel good on purpose, and stay open to what she is working toward, even when it is slow to arrive." },
  { key: "power_of_awareness", title: "The Power of Awareness", author: "Neville Goddard", isbn: "9781453698785", pages: 110, stormPick: true,
    synopsis: "A short classic on the idea that who you believe yourself to be shapes the life you live. Goddard teaches how to change your self-concept from the inside by assuming the feeling of the person you want to become." },
  { key: "you_are_a_badass", title: "You Are a Badass: How to Stop Doubting Your Greatness and Start Living an Awesome Life", author: "Jen Sincero", isbn: "9780762447695", pages: 254,
    synopsis: "A funny, blunt push to stop getting in your own way. Through personal stories and short exercises, Sincero helps readers spot the beliefs and habits holding them back and take bolder action toward the life they want." },
  { key: "the_magic", title: "The Magic", author: "Rhonda Byrne", isbn: "9781451673449", pages: 272,
    synopsis: "A 28-day practice in gratitude. Each day offers one small exercise for noticing and appreciating health, relationships, work and money, building the habit of thankfulness one day at a time." },
  { key: "seat_of_the_soul", title: "The Seat of the Soul", author: "Gary Zukav", isbn: "9781476755403", pages: 348,
    synopsis: "Zukav invites readers to look beyond outward success toward what he calls authentic power: aligning daily choices with intention, compassion and responsibility. A reflective book about living from your deepest values." },
  { key: "cant_hurt_me", title: "Can't Hurt Me: Master Your Mind and Defy the Odds", author: "David Goggins", isbn: "9781544512280", pages: 364,
    synopsis: "The memoir of a man who went from a painful childhood to Navy SEAL and endurance athlete. Goggins shares the mindset and challenges he used to build discipline and push past the limits he had accepted for himself." },
  { key: "power_of_now", title: "The Power of Now", author: "Eckhart Tolle", isbn: "9781577314806", pages: 236,
    synopsis: "A guide to living in the present moment. Tolle explores how constant thinking about the past and future fuels anxiety, and offers simple ways to quiet the mind, notice what is happening now, and find steadiness in everyday life." },
  { key: "the_one_thing", title: "The One Thing: The Surprisingly Simple Truth Behind Extraordinary Results", author: "Gary Keller & Jay Papasan", isbn: "9781885167774", pages: 240,
    synopsis: "Argues that extraordinary results come from narrowing focus rather than doing more. Keller and Papasan show how asking one focusing question can cut through busyness, protect time for what matters most, and build momentum in work and life." },
  { key: "the_alchemist", title: "The Alchemist", author: "Paulo Coelho", isbn: "9780062315007", pages: 208,
    synopsis: "A short, beloved parable about a young shepherd who leaves home to follow a recurring dream. Along the way it reflects on purpose, fear, listening to the heart, and the courage it takes to pursue what we truly want." },
  { key: "seven_habits", title: "The 7 Habits of Highly Effective People: Powerful Lessons in Personal Change", author: "Stephen R. Covey", isbn: "9780743269513", pages: 381,
    synopsis: "A classic framework for personal and professional effectiveness built on character and principles. Covey moves from self-mastery to working well with others, covering proactivity, priorities, listening, collaboration, and ongoing renewal." },
  { key: "four_agreements", title: "The Four Agreements", author: "Don Miguel Ruiz", isbn: "9781878424310", pages: 163,
    synopsis: "Draws on Toltec wisdom to offer four simple commitments: be impeccable with your word, don't take anything personally, don't make assumptions, and always do your best. A compact book about releasing self-limiting beliefs and living with more freedom." },
  { key: "dopamine_nation", title: "Dopamine Nation", author: "Anna Lembke", isbn: "9781524746728", pages: 304,
    synopsis: "A psychiatrist explores why a world full of easy pleasures can leave us restless and unsatisfied. Through patient stories and brain science, Lembke explains the balance between pleasure and pain and offers practical ways to reset our relationship with habits and cravings." },
  { key: "pivot_year", title: "The Pivot Year", author: "Brianna Wiest", isbn: "9781949759617", pages: 400,
    synopsis: "A year of short daily reflections for anyone in a season of change. Wiest offers gentle prompts and passages on letting go, starting over, and becoming the person you want to be, one day at a time." },
  { key: "48_laws_of_power", title: "The 48 Laws of Power", author: "Robert Greene", isbn: "9780140280197",
    synopsis: "An exploration of power, influence, and human behavior through historical stories and 48 strategies. Greene examines how people gain authority, navigate competition, and protect themselves from manipulation, raising questions about ambition, trust, and ethics." },
  { key: "breaking_the_habit", title: "Breaking the Habit of Being Yourself", author: "Joe Dispenza", isbn: "9781401938093", pages: 352,
    synopsis: "Explores how familiar thoughts, emotions, and behaviors can keep us repeating the same experiences. Through his approach to meditation and personal transformation, Dispenza encourages readers to recognize those patterns and practice new ways of thinking, feeling, and living." },
  { key: "becoming_supernatural", title: "Becoming Supernatural", author: "Joe Dispenza", isbn: "9781401953096",
    synopsis: "Explores meditation, consciousness, and the connection between mind and body. Combining personal accounts, spiritual practices, and his interpretations of scientific research, Dispenza presents his ideas about moving beyond perceived limitations and creating profound personal change." },
  { key: "atomic_habits", title: "Atomic Habits", author: "James Clear", isbn: "9780735211292", pages: 320,
    synopsis: "A practical guide to building good habits, breaking unwanted ones, and making small changes that accumulate over time. Clear explores how identity, environment, and everyday routines influence behavior, offering tools for creating consistency without relying solely on motivation." },
  { key: "mountain_is_you", title: "The Mountain Is You", author: "Brianna Wiest", isbn: "9781949759228", pages: 248,
    synopsis: "Examines self-sabotage and why we sometimes resist the changes we want most. Wiest explores the emotional needs beneath familiar patterns, encouraging readers to develop self-awareness, build resilience, and work through the internal obstacles that keep them feeling stuck." },
  { key: "courage_to_be_disliked", title: "The Courage to Be Disliked", author: "Ichiro Kishimi & Fumitake Koga", isbn: "9781501197277",
    synopsis: "Written as a conversation between a philosopher and a young man, this book explores identity, happiness, and freedom from others’ expectations. Drawing on Alfred Adler’s psychology, it challenges readers to reconsider approval-seeking, relationships, and the influence of the past on their choices today." },
  { key: "loving_what_is", title: "Loving What Is", author: "Byron Katie with Stephen Mitchell", isbn: "9781400045372",
    synopsis: "Introduces “The Work,” a process that uses four questions to examine thoughts and beliefs that cause distress. Through examples involving relationships and everyday challenges, Katie invites readers to consider alternative perspectives and explore how their interpretations affect their experience." },
  { key: "emotional_agility", title: "Emotional Agility", author: "Susan David", isbn: "9781592409495",
    synopsis: "Explores how to navigate difficult emotions without suppressing them or allowing them to dictate every decision. David offers an approach to recognizing emotional patterns, responding with greater flexibility, and making choices that align with personal values—even during uncertainty or change." },
  { key: "four_thousand_weeks", title: "Four Thousand Weeks: Time Management for Mortals", author: "Oliver Burkeman", isbn: "9780374159122",
    synopsis: "A thoughtful exploration of time, ambition, and the pressure to get everything done. Starting with the roughly four thousand weeks in an eighty-year life, Burkeman asks readers to reconsider productivity, accept their limits, and make room for what they find most meaningful." },
];

/** Book club rounds. Adding a round adds an admin tab; the current round drives "Currently Reading". */
export interface SocietyRound {
  key: string;
  label: string;
  bookKey?: string;
  meetingLabel: string;
  meetingAt: string; // ISO, Detroit evening start
  voteClosesLabel?: string;
}
export const SOCIETY_ROUNDS: SocietyRound[] = [
  { key: "round-1", label: "Round 1: The 48 Laws of Power", bookKey: "48_laws_of_power",
    meetingLabel: "Thursday, December 3 · 7:00–9:00 PM", meetingAt: "2026-12-04T00:00:00Z" },
  { key: "round-2", label: "Round 2: The Power of Now", bookKey: "power_of_now", meetingLabel: "Thursday, January 14 · 7:00–9:00 PM",
    meetingAt: "2027-01-15T00:00:00Z" },
  { key: "round-3", label: "Round 3: February 11", meetingLabel: "Thursday, February 11 · 7:00–9:00 PM",
    meetingAt: "2027-02-12T00:00:00Z", voteClosesLabel: NEXT_BOOK_VOTE_CLOSES_LABEL },
];
/** The round being read now, and the round open for sign-up and voting. Move both when a new round opens. */
export const CURRENT_ROUND = SOCIETY_ROUNDS[1];
export const NEXT_ROUND = SOCIETY_ROUNDS[2];
export const currentBook = () => SOCIETY_BOOKS.find((b) => b.key === CURRENT_ROUND.bookKey);
