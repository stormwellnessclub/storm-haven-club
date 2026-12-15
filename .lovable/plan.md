# Finish removing "Are you in" for the February round

## Where things stand

- The new flyer (square and tall) is made and saved in your Files as `hss-february-round-post-v2.png` and `hss-february-round-story-v2.png`. It says "Your seat is held." and "Confirm at the link by Saturday, January 9".
- The scheduled 9:00 AM email and text already use the new flyer and the new wording. Neither contains "Are you in" any more.
- The older flyer that says "Are you in?" is still sitting in your Files beside the new one, under almost the same name. That is most likely the one you opened.
- The Society page still uses the casual wording: "Are you joining the February round?" with the answers "Yes, I'm in" and "Not this round".

## What I will change

1. Society page, for members already on the list:
   - Question becomes: "Your seat for the February round is held."
   - Line under it: "The Society is at capacity, so each round is seated by confirmation. Please confirm by Saturday, January 9."
   - Answers become: "Confirm my seat" and "Release my seat for this round".
   - After answering: "Your seat is confirmed for February." or "Your seat is released for this round. It returns to you for the next one."
2. Staff view of the round: the counts read "Confirmed", "Released", "No answer" to match.
3. The older "Are you in?" flyers: I will leave them in your Files unless you tell me to remove them, since you asked me never to delete anything without your say. Tell me "remove the old ones" and I will.
4. Check the page on a phone-sized screen signed in as a member, without pressing either answer, so no real reply is recorded.

## What does not change

- The 9:00 AM send time, the audience, the link, the January book message.
- How answers are saved; only the words on the buttons change.

## After this

The site needs publishing before 9:00 AM so the link in the message opens the February round with the new wording.

## Technical details

- `src/components/society/SocietyRsvp.tsx`: round-mode labels and status lines (only when `roundPrompt` is passed; ordinary event replies keep "Going / Can't make it").
- `src/pages/HigherSelfSociety.tsx`: `roundPrompt` text and the helper line.
- `src/components/society/SocietyRsvpAdmin` count labels.
- No database change.
