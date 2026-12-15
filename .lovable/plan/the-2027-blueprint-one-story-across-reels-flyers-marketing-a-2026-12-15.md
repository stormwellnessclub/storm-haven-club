# The 2027 Blueprint: one story across reels, flyers, marketing and the event page

## The idea

Your images tell one story in four chapters. Every reel, flyer, email image and page section takes one chapter, so a woman who sees two or three of them feels a story building toward Friday instead of the same ad repeated.

```text
1. The feeling     ->  2. The desire        ->  3. The practice         ->  4. The invitation
"her spark is back"    "born for a ridiculously  "your brain believes       The 2027 Blueprint
"upgraded self love"    beautiful life"           what it repeats"          Friday, December 18
                       "show me how good it gets" the vision-board tables   Reserve your place
                       "good fortune is always
                        finding me"
```

## Which images go where

| Chapter | Images |
|---|---|
| The feeling | Sparkling water ("her spark is back"), lipstick note ("upgraded self love") |
| The desire | Fur coat and coupe ("ridiculously beautiful life"), glitter glass ("Universe, show me how good it gets"), sequin dress ("Good fortune is always finding me") |
| The practice | Glitter table shot ("your brain believes what it repeats"), your two vision-board table photos, "My next chapter is softer, richer, and aligned." |
| The invitation | "you've entered the chapter where it all goes right." plus the event details |
| Vision-board collage only | "manifest it baby", the couple on the staircase, corridor photo, audience photo |

The Pinterest label is cropped off the water image. The car-screen quote stays out, because it carries another account's name in the picture itself.

## One look for everything

- Espresso background, cream lettering, warm gold light: the same mood as the page.
- The quotes already on your images stay exactly as they are. Any wording I add comes only from your approved event description, word for word.
- One typeface pairing, one small "The 2027 Blueprint" signature in the same corner on every piece.
- Slow, calm movement in reels. No flashing, no stickers, no crowded layouts. One image and one thought per screen.
- No computer-made images. Only your supplied images and the club's logo.

## What gets made

**Reels (1080 x 1920, 12 to 17 seconds each)**
1. "The feeling": water, lipstick note, ends on "The 2027 Blueprint".
2. "The desire": fur coat, glitter glass, sequin dress, ends on the date.
3. "The practice": glitter table, vision-board tables, your three approved lines (guided reflection, personalized vision boarding, intentional goal-setting).
4. "The invitation": the reel already drafted, restyled to match the other three.

**Instagram flyers (1080 x 1350 feed size, plus 1080 x 1920 story size)**
- One flyer per chapter, four in total, each a single image with a quiet line and the event signature.
- One vision-board mock-up: your images arranged like a real board (overlapping, slightly tilted, taped corners) with "The 2027 Blueprint · Friday, December 18 · 5:30 to 7:30 PM · Reserve your place".

**Event page**
- The "Inspiration for your next chapter" section grows into the four-chapter story, a few images per chapter, in the same editorial layout. Your wording, prices and reservation steps are not touched.
- The vision-board mock-up appears once, near the reservation section.

**Marketing**
- The story-size and feed-size flyers are saved to your Files so they can be attached to the Wednesday and Thursday reminders in Campaign Studio. Nothing is sent or scheduled by this work; you choose and send.

## Order of work

1. Build the shared look as one template, and show you the vision-board mock-up and the "feeling" flyer first.
2. After your OK on those two, make the other flyers and the three new reels.
3. Add the chapters to the event page and check it on phone and desktop.
4. Save everything to Files in one "Blueprint story" collection.

Friday is three days away, so step 1 comes back to you the same day.

## Things to know

- These are other people's Pinterest photos, and the fur-coat photo shows a woman's face and the name "To Being Her". Posting them as the club's own could get a post taken down. I plan to crop that name out and keep faces to the fur-coat photo only. Say so if you would rather leave that photo out.
- The table photos still show "Vision Board 2026" cut-outs. I crop as tightly as I can, but some of it stays visible.
- The reels are silent unless you choose the instrumental I made earlier or add a sound in Instagram.
- The cancellation policy for the page's FAQ is still missing.

## Technical details

- New source images uploaded as project assets and listed by chapter in `src/lib/blueprintImagery.ts`; the page section in `BlueprintEventPage.tsx` reads chapters from there. `blueprintCopy.ts` is not edited.
- Flyers rendered from one HTML template to PNG; reels rendered as code-driven motion from the same template, H.264, no audio track unless chosen.
- Deliverables under `/mnt/documents/blueprint-story/`; no database changes, no campaign rows changed, no sends.
- Memory note updated: the new images are approved for page, reels, flyers and marketing in a thoughtful, editorial treatment.
