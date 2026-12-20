# Noor’s requested documents email

## Outcome
The owner cancelled this email request on December 20, 2026. No send was scheduled during this request, so no cancellation action is needed. Do not schedule or send Noor this email. The preview and previous preparation steps below are retained for reference only, not authorized work.

## Confirmed attachment choice
The owner selected her own separate PDF, but could not attach it and subsequently cancelled the email request. Do not substitute another document or continue attachment preparation or scheduling.

## Email preview
Subject: Requested Membership Documents

Reply-to: admin@stormwellnessclub.com

Hi Noor,

Attached are the documents you accepted with Storm Wellness Club, along with the record of when each was accepted. I apologize that the attachment was missing from our last email.

Your request to end your membership is with our attorneys, who are preparing a written release. Please allow 30 business days, not counting weekends or holidays, for us to send it to you. You can expect it by February 3, 2027.

In the meantime, your upcoming billing is paused until the written release is ready.

Storm Wellness Club
admin@stormwellnessclub.com

## Attachment and privacy
- If the owner supplies a PDF, inspect it and confirm the exact filename and contents before attaching it.
- If the owner chooses the complete record, verify Noor’s live records read-only and prepare her contract, waiver, application acknowledgments and acceptance timeline. Identify recorded dates accurately; do not manufacture a personalized signed original.
- Keep the private attorney note, record weaknesses and legal discussion separate, delivered only to the owner, never attached to Noor’s message.
- Verify Noor’s recipient address against her account before scheduling.
- Preserve all historical records. No cancellation, access changes, billing changes or additional messages.

## Technical details
- The existing send-email function uses Resend and defaults to admin@stormwellnessclub.com. It accepts a reply-to address, but its outgoing payload currently does not include attachments or a scheduled sending field.
- Reuse the existing provider rather than migrate sending services. Verify its current attachment and scheduled-send capabilities from provider documentation before implementing any change.
- Use a staff-authorized, narrowly scoped send with a single-use event key to prevent duplicates. Keep the PDF private; do not create a public link as an attachment substitute.
- Confirm the attachment is supported by the chosen scheduling method; otherwise use one authenticated, self-removing timer, not recurring polling.
- Preview and validate without delivery, test attachment handling and duplicate protection, then schedule only after approval and attachment confirmation.
- Record scheduling and actual send outcomes distinctly. If 9:00 AM has passed before approval and the PDF are ready, ask for a new sending time rather than send immediately.

## Verification
Confirm the recipient, exact subject/body, reply-to header and visible address, PDF contents, private-note exclusion, and Detroit scheduled time. Report whether the email is merely prepared, scheduled, or actually sent using the provider result. Do not promise delivery from scheduling alone.
