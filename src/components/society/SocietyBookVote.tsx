import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { SOCIETY_BOOKS, coverUrl, NEXT_NEW_BOOK_KEYS, NEXT_EARLIER_BOOK_KEYS } from "@/lib/societyBooks";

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

/** Next-round ballot: cover, full title, author, page count and description, one choice. Earlier options stay votable in a drop-down. */
export function SocietyNextBallot({ value, onChange, disabled }: { value: string; onChange: (k: string) => void; disabled?: boolean }) {
  const pick = (keys: string[]) => keys.map((k) => SOCIETY_BOOKS.find((b) => b.key === k)).filter(Boolean) as typeof SOCIETY_BOOKS;
  const [open, setOpen] = useState(false);
  // A saved vote for an earlier option opens the drop-down so the choice is visible.
  useEffect(() => { if (NEXT_EARLIER_BOOK_KEYS.includes(value)) setOpen(true); }, [value]);
  const row = (book: (typeof SOCIETY_BOOKS)[number]) => {
    const on = value === book.key;
    return (
      <li key={book.key}>
        <label className={`flex gap-4 py-5 border-t border-[hsl(var(--society-line)/0.5)] ${disabled ? "" : "cursor-pointer"}`}>
          <img src={coverUrl(book.isbn)} alt={`Cover of ${book.title}`} loading="lazy" className="w-20 md:w-24 aspect-[2/3] object-cover self-start shrink-0" />
          <div className="min-w-0 flex-1">
            {book.stormPick && (
              <p className="mb-1 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[hsl(var(--society-gold))]">
                <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> Storm's pick
              </p>
            )}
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
      <ul>{pick(NEXT_NEW_BOOK_KEYS).map(row)}</ul>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}
        className="mt-4 border border-[hsl(var(--society-line)/0.6)] rounded-sm">
        <summary className="cursor-pointer px-4 py-4 flex items-center justify-between gap-3 text-xs uppercase tracking-[0.2em] text-[hsl(var(--society-gold))]">
          <span>Earlier book options ({NEXT_EARLIER_BOOK_KEYS.length})</span>
          <span aria-hidden="true">{open ? "Hide" : "Show"}</span>
        </summary>
        <div className="px-4">
          <p className="pb-3 text-sm text-[hsl(var(--society-muted))]">From our earlier lists. You can still vote for any of these.</p>
          <ul>{pick(NEXT_EARLIER_BOOK_KEYS).map(row)}</ul>
        </div>
      </details>
    </div>
  );
}
