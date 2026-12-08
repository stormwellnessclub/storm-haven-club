# December Google Search test: class bookings

## Goal
Run a Google Search test from launch through Dec 31 at about $15/day to learn which classes and searches bring real class bookings, then use those results to plan January.

## Steps
1. **Booking goal in Google Ads.** Check the account's conversion goals, then create one "Class booking" goal (plus "Class pass purchase") so Google counts real bookings, not just clicks.
2. **Connect the website to that goal.** Add the Google Ads tag beside the existing Google tag and send the booking event when a class booking or class-pass purchase completes. This is the only app change. You'll need to publish once afterwards.
3. **Safe test.** Walk through the schedule and booking flow in a browser without making a real booking or charge, and confirm the event fires. Anything that can't be tested without a real charge is reported as unverified.
4. **Ad wording for your approval.** 12–15 short headlines and 4 descriptions in the brand voice, covering Reformer, Mat Pilates, sculpt/strength and cycling, with non-members welcome. Never use "free", "sale" or the processing fee. Draft lines below.
5. **Your final approval.** You'll see the budget ($15/day), area (Livonia, Novi, Northville, Plymouth, Canton, Farmington Hills, Dearborn), searches and blocked searches, and wording on one card before anything goes live.
6. **Create and launch.** Ads land on the class schedule page. Set an end date of Dec 31 so spending stops automatically.
7. **Review.** Check results mid-December and after Dec 31: bookings, cost per booking, best searches and classes. Then propose January's budget and wording. January classes must be on the schedule before any January ads run.

## Draft ad wording (to refine for approval)
Headlines: Reformer Pilates in Livonia · Mat Pilates & Sculpt Classes · Heated Reformer Sculpt · Indoor Cycling in Livonia · Strength & Sculpt Classes · Non-Members Welcome · Book a Class Today · Small Classes, Real Results · Storm Wellness Club · Pilates Near Livonia & Novi
Descriptions: Reformer, mat Pilates, sculpt, strength and cycling in one club in Livonia. · Small-group classes led by expert instructors. Reserve your spot online. · New to Storm? Try a class. Members and non-members welcome. · Grip socks required. Book today and see the full schedule.

## Technical details
- Conversion actions are created with Google Ads mutate (WEBPAGE, category BOOK_APPOINTMENT/PURCHASE, primary). The gtag `AW-` id plus `send_to` labels are added in index.html and in the existing booking-success tracking helper, consent-aware like the current G- tag.
- Campaign: Search, PHRASE/EXACT keywords and negatives from the brief, MAXIMIZE_CONVERSIONS, standard goals, landing_path /schedule, search partners off, end date Dec 31 Detroit time via mutate after creation.
- Results recorded in the ad brief's Status section.
