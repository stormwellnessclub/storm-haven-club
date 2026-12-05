import { SOCIETY_BOOKS, coverUrl, ROUND2_NEW_BOOK_KEYS, ROUND2_RETURNING_BOOK_KEYS } from "@/lib/societyBooks";

/** Original book list retained for recommendations; never a ballot. */
export function SocietyBookVote() {
  return (
    <ul className="mt-6 space-y-5">
      {SOCIETY_BOOKS.map((book) => (
        <li key={book.key} className="flex gap-4 border-t border-border py-5">
          <img src={coverUrl(book.isbn)} alt={`Cover of ${book.title}`} loading="lazy" className="w-24 aspect-[2/3] object-cover self-start shrink-0" />
          <div className="min-w-0">
            <h3 className="font-serif text-xl">{book.title}</h3>
            <p className="text-sm mt-1">{book.author}</p>
            <p className="mt-3 text-sm leading-relaxed">{book.synopsis}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** January 14 ballot: cover, author, page count and description, one choice. */
export function SocietyRound2Ballot({ value, onChange, disabled }: { value: string; onChange: (k: string) => void; disabled?: boolean }) {
  const pick = (keys: string[]) => keys.map((k) => SOCIETY_BOOKS.find((b) => b.key === k)).filter(Boolean) as typeof SOCIETY_BOOKS;
  const row = (book: (typeof SOCIETY_BOOKS)[number]) => {
    const on = value === book.key;
    return (
      <li key={book.key}>
        <label className={`flex gap-4 py-5 border-t border-[hsl(var(--society-line)/0.5)] ${disabled ? "" : "cursor-pointer"}`}>
          <img src={coverUrl(book.isbn)} alt={`Cover of ${book.title}`} loading="lazy" className="w-20 md:w-24 aspect-[2/3] object-cover self-start shrink-0" />
          <div className="min-w-0 flex-1">
            <h4 className="font-serif text-lg md:text-xl leading-snug">{book.title}</h4>
            <p className="text-sm mt-1 text-[hsl(var(--society-muted))]">{book.author}{book.pages ? ` · ${book.pages} pages` : ""}</p>
            <p className="mt-2 text-sm leading-relaxed">{book.synopsis}</p>
          </div>
          <input type="radio" name="society-book-vote" value={book.key} checked={on} disabled={disabled}
            onChange={() => onChange(book.key)} aria-label={`Vote for ${book.title}`}
            className="mt-1 h-5 w-5 shrink-0 accent-[hsl(var(--society-gold))]" />
        </label>
      </li>
    );
  };
  return (
    <div>
      <ul>{pick(ROUND2_NEW_BOOK_KEYS).map(row)}</ul>
      <p className="mt-6 text-xs uppercase tracking-[0.2em] text-[hsl(var(--society-gold))]">From our last list</p>
      <ul>{pick(ROUND2_RETURNING_BOOK_KEYS).map(row)}</ul>
    </div>
  );
}
