# Public event presentation
- Blueprint uses its dedicated editorial view and exact owner-approved copy; all reservation buttons open the existing BuyTicketsDialog with the same event record. Why: presentation must not replace checkout or event identity.
- Blueprint's public snapshot is only for crawlable build-time HTML; live event reads must succeed before reservation controls activate. Why: prices/status must refresh before checkout.
- Temporary Blueprint featuring uses the event start plus duration and expires with one client timer, not polling or a permanent banner. Why: promotion must end with the actual event.
- Included-seat RPCs require an included zero-price event and account-linked membership; never use email fallback for participation. Why: paid events must not be bypassed.
- Blueprint imagery comes from blueprintImagery/blueprintGroups and is shown with no visible captions, labels or disclaimers; the only visible words are the owner's approved copy, and quote lettering stays uncropped. Why: the owner forbids any wording she did not approve.
