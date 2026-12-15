# Two separate Society messages, then publish

## What you asked for

- Today at 9:00 AM: only the Round 2 message (January book and RSVP), with the same RSVP rules.
- Tomorrow: the Round 3 "vote now open" email and text, even though the page is already live.
- Publish the latest version of the site.

## Steps

1. Move the Round 3 message off today. It stays exactly as you approved it ("Higher Self Society Round 3: vote now open", flyer, vote-and-RSVP link, both closing dates) and is rescheduled for tomorrow, Wednesday, December 16 at 9:00 AM. I do this first so it cannot go out today.
2. Update the Round 2 message that goes at 9:00 AM today:
   - Subject stays "Our January book: The Power of Now".
   - Keeps the book, 236 pages, Thursday, January 14, 7:00–9:00 PM, and the RSVP link and button.
   - Adds your note: "All Higher Self Society members must RSVP, even if you aren't coming, so we can set adequate space."
   - Adds "RSVPs close Thursday, January 7".
   - The text gets the same note and date, and still ends with "Reply STOP to opt out".
   - Nothing about Round 3 or February in it.
3. January flyer: add one small line at the bottom, "All members must RSVP · RSVP closes Thursday, January 7", on the beige version you approved. I will look at both sizes for cut-off or crowded type before using it, and save them to your Files.
4. Check both messages after the change: today's is scheduled for 9:00 AM today with the January wording only, tomorrow's is scheduled for 9:00 AM tomorrow, and neither is sent early.
5. Publish the latest version, so the link in today's message opens The Power of Now with the yes/no RSVP and the January 7 closing date. The Round 3 vote will already be on the page; tomorrow's message points members to it.

## What does not change

- Who receives them (the Society list; texts only to people who agreed to texts).
- The RSVP choices (I'll be there / Can't make it, no Maybe) and the closing dates already set (January 7 and February 4).
- No code changes.

## One thing to confirm by approving

- Tomorrow's send time is 9:00 AM. If you want a different time, tell me and I will use that instead.

## Technical details

- Round 3 campaign `6f482833…`: re-arm with `arm_marketing_campaign` at `2026-12-16T14:00:00Z` as the signed-in owner, then confirm its one-time timer shows the new date and the old one is gone.
- Round 2 campaign `02cb31df…`: update `blocks`, `sms_body`, `sms_image_url` in place while `scheduled`; timer unchanged.
- Flyer: `/tmp/flyers/hss/make.py`, uploaded as a new asset; pointer saved under `campaign-assets/`.
- Publish via the publish tool after a security scan check.
