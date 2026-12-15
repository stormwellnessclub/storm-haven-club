# Blueprint event page: your newer images lead, no notes, less scrolling

## What happened

- Your screenshots show the earlier version of the page: the brown quote squares, the table photos, and the notes I wrote under them. That is what was live when you looked.
- The version you published at 10:53 does include your newer images, but I put them far down the page, and your domain was still serving the earlier version a minute later.
- The notes under the pictures were my words. You told me to keep to your wording, and I did not.

## What changes

**1. Every note I wrote comes off, first**
- "Creative-table inspiration. Not a photograph of a Storm event."
- "A moment of inspiration, not a promise of an outcome."
- "Materials and atmosphere inspiration. Not a photograph of a Storm event."
- "A thought for your next chapter. Visual inspiration."
- "Visual inspiration for your next chapter. Not photographs of a Storm event, and not a promise of an outcome."
- "Visual inspiration for your next chapter." beside the reserve button
- The "Chapter one" to "Chapter four" labels on the page.

Pictures appear with nothing written under them. The only words on the page are yours. This is saved as a standing rule.

**2. The page opens with the vision board**
- The first thing on the phone is the vision-board image you liked, full width, right under the menu.
- Directly under it: "Design your year.", the date, the prices and the Reserve button.

**3. Your newer images carry the rest of the page, and the plain ones go**

```text
Top             Vision board + Design your year. + Reserve
After intro     her spark is back  |  upgraded self love
Mid-page        ridiculously beautiful life  |  show me how good it gets  |  good fortune is always finding me
Your evening    your brain believes what it repeats  |  manifest it baby
Before reserve  one large quote image, then Reserve
```

- The two plain brown quote squares come off the page.
- The two table photos come off the page. They still appear inside the vision board.
- "manifest it baby", which I had only used inside the board, gets its own place.
- No image appears twice on the page, apart from being inside the vision board.

**4. Less scrolling on phone**
- Each group of images is one swipe row on phone (swipe sideways) instead of pictures stacked down the page.
- The quotes on the images are shown large enough to read without zooming.

**5. What does not change**
- Every word of your approved copy, the founder's letter, the FAQ, the prices and the reservation steps.
- Nothing is sent or scheduled. Reels stay stopped.

## After the change

- I check it at phone size and desktop size and show you both screenshots.
- It stays in preview until you publish.

## Still open

- The flyers carry a small "Chapter one" to "Chapter four" label, and the two reels show "Chapter one"/"Chapter two" and "Visual inspiration" in small letters. Those are my words too. Tell me if you want them taken off and I will remake those files.
- The couple-on-the-staircase photo stays inside the vision board only unless you want it on the page by itself.

## Technical details

- `src/components/events/BlueprintEventPage.tsx`: all `figcaption` elements and chapter label paragraphs removed; hero figure becomes the vision board rendered above the text column on small screens; image groups placed between sections; phone rows use horizontal scroll with snap.
- `src/lib/blueprintImagery.ts`: groups keyed by placement; upload IMG_1492 ("manifest it baby") as a new asset; brown quote squares and table photos no longer referenced by the page (asset files kept, share image decision: switch the sharing preview to the vision board).
- `src/components/events/AGENTS.md`: captioning rule replaced with "no visible captions or added wording; only owner-approved words". Image alt text (not visible) stays for screen readers.
- `src/pages/EventsIndex.tsx`: the Blueprint feature uses the vision board instead of the brown quote square.
- No copy file, database, checkout or campaign changes.
