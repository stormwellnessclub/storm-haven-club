import { SOCIETY_BOOKS, coverUrl } from "@/lib/societyBooks";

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
