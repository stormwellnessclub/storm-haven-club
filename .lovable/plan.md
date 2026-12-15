# Blueprint event page: remove my notes, open with the story, less scrolling on phone

## What happened

- The four chapters with your new images are in the version you published at 10:53, but I placed them far down the page, after the long text sections. On a phone you scroll a long way before any of them appear.
- The top of the page still opens with wording and the plain brown quote square, so nothing catches the eye.
- Your custom domain can take a few minutes to show a new publish. When I checked the live page a minute after you published, it was still serving the earlier version.

## What changes

**0. Every note I wrote under a picture comes off (first)**
- "Creative-table inspiration. Not a photograph of a Storm event."
- "A moment of inspiration, not a promise of an outcome."
- "Materials and atmosphere inspiration. Not a photograph of a Storm event."
- "A thought for your next chapter. Visual inspiration."
- "Visual inspiration for your next chapter. Not photographs of a Storm event, and not a promise of an outcome."
- "Visual inspiration for your next chapter." beside the reserve button
- The "Chapter one" to "Chapter four" labels on the page, which are also my words, not yours.

Pictures will appear with no caption at all. The only words left on the page are yours. I have saved this as a standing rule: nothing gets written on your pages or marketing that you did not approve.

**1. The top of the page (what you see first on a phone)**
- The page opens with your images, not text: the fur-coat photo ("I was born for a ridiculously beautiful life.") full width, with the sequin dress and the glitter glass beside it as a swipe row on phone and a three-image spread on desktop.
- Directly under it: "Design your year.", the date, the prices and the Reserve button, so the button is reachable within one screen.
- The brown quote square leaves the top of the page.

**2. The story runs through the page instead of sitting in one block at the bottom**

```text
Top            Chapter two images  (fur coat, sequin dress, glitter glass) + Reserve
After intro    Chapter one images  (her spark is back, upgraded self love)
Your evening   Chapter three images (your brain believes what it repeats, materials table)
Before reserve Chapter four        (you've entered the chapter where it all goes right) + vision board
```

**3. Less scrolling on phone**
- Each group of images becomes one swipe row on phone (one image tall, swipe sideways) instead of images stacked down the page.
- The table photo that appears twice is shown once.
- The brown "softer, richer, and aligned" square is removed from the reserve section, where the vision board already sits.

**4. What does not change**
- Every word of your approved copy, the founder's letter, the FAQ, prices and the reservation steps. No text is cut or shortened; the page gets shorter only because images stop stacking.
- Nothing is sent or scheduled. Reels stay stopped.

## After the change

- I check the page on a phone-size and a desktop-size screen and show you both screenshots.
- It stays in preview until you publish.

## Still open

- The flyers carry a small "Chapter one" to "Chapter four" label, and the two reels show "Chapter one"/"Chapter two" and "Visual inspiration" in small letters. Those are my words too. Tell me if you want them taken off and I will remake those files.

- Your new photos did not arrive with either of your last two messages. Once they come through I can swap them in for the older quote squares and table photos.
- The two finished reels are in your Files for you to watch; the other two were not made.

## Technical details

- `src/components/events/BlueprintEventPage.tsx`: hero figure becomes an image-first block rendered before the text column on small screens (`order` classes), chapters rendered between sections from `blueprintChapters`, phone rows use horizontal scroll with snap.
- `src/lib/blueprintImagery.ts`: each chapter gets a `placement` key (hero, afterIntro, evening, beforeReserve); the share image stays as is.
- All `figcaption` elements and the chapter label paragraphs are removed from the Blueprint page; image alt text (not visible) stays for screen readers. The captioning rule in `src/components/events/AGENTS.md` is replaced with "no visible captions or added wording".
- No copy file, database, checkout or campaign changes.
