# PDF email attachments and Noor’s requested documents

## Outcome
Add PDF attachment support to the existing email system. Existing emails without attachments must continue unchanged.

The owner supplied her PDF and resumed the request. Prepare a downloadable copy named Noor-Abdelhak-Documents.pdf without changing its bytes. Send the owner a preview email with that same attachment first, then schedule Noor’s email for 9:00 AM December 20, 2026, America/Detroit (14:00 UTC). No email is currently scheduled; scheduling still needs execution after plan approval.

## Confirmed attachment choice
Use only the supplied /mnt/user-uploads/projects/a24a7b8b-d6e4-4c2f-81d9-9f3c79a7b031/Noor-Documents.pdf. It is an 18-page PDF containing Noor Abdelhak’s membership record, electronic acceptance record and agreements. Change only the downloaded/attached filename to Noor-Abdelhak-Documents.pdf, not its content. The document lists abdelhaknoor@gmail.com; verify that address against her account before sending. Confirm the owner’s preview recipient before execution.

## Email preview
Subject: Requested Membership Documents

Reply-to: admin@stormwellnessclub.com

Hi Noor,

Attached are the documents you accepted with Storm Wellness Club, along with the record of when each was accepted. I apologize that the attachment was missing from our last email.

Your request to end your membership is with our attorneys, who are preparing a written release. Please allow 30 business days, not counting weekends or holidays, for us to send it to you. You can expect it by February 3, 2027.

In the meantime, your upcoming billing is paused until the written release is ready.

Storm Wellness Club
admin@stormwellnessclub.com

## Delivery order
1. Make the renamed private download available to the owner and confirm its contents and unchanged file hash.
2. Confirm the owner’s preview inbox, then send the owner the exact email body and PDF attachment after approval. Clearly distinguish this owner copy from Noor’s email. Verify provider acceptance before proceeding.
3. Schedule Noor’s copy for 9:00 AM today in Michigan; report the scheduled time and provider reference. Do not claim it has already been sent.

## Attachment and privacy
- If the owner supplies a PDF, inspect it and confirm the exact filename and contents before attaching it.
- Do not generate another contract record or alter the supplied PDF.
- Keep the private attorney note, record weaknesses and legal discussion separate, delivered only to the owner, never attached to Noor’s message.
- Verify Noor’s recipient address against her account before scheduling.
- Preserve all historical records. No cancellation, access changes, billing changes or additional messages.

## PDF attachment support
- Permit PDF attachments only for authorized staff/service sends; public and ordinary member callers cannot attach files or choose arbitrary recipients.
- Validate safe filenames, actual PDF content, valid encoding, attachment count and total size against the provider’s current limits. Reject invalid attachments clearly before sending.
- Attach private file contents directly, not a public download link. Do not log the PDF contents or upload this contract to a public asset service.
- Include the attachment filename and size in previews so the owner can confirm what will be sent. Preview mode must send nothing.
- Keep the existing reply-to, recipient restrictions and all unrelated email templates unchanged.
- Add small tests for valid PDF inclusion, invalid/non-PDF files, oversized attachments, unauthorized attachment attempts, no-attachment compatibility and previews that do not send.
- Deploy the changed email function and verify the approved owner copy contains the readable PDF. No test delivery to Noor or other clients.

## Technical details
- The existing send-email function uses Resend and defaults to admin@stormwellnessclub.com. It accepts a reply-to address, but its outgoing payload currently does not include attachments or a scheduled sending field.
- Reuse the existing provider rather than migrate sending services. Verify its current attachment and scheduled-send capabilities from provider documentation before implementing any change.
- Use a staff-authorized, narrowly scoped send with a single-use event key to prevent duplicates. Keep the PDF private; do not create a public link as an attachment substitute.
- Confirm the attachment is supported by the chosen scheduling method; otherwise use one authenticated, self-removing timer, not recurring polling.
- Preview and validate without delivery, test attachment handling and duplicate protection, then schedule only after approval, attachment confirmation and successful owner-preview sending. If the owner’s inbox is not confirmed, hold delivery and ask for it.
- Record scheduling and actual send outcomes distinctly. If 9:00 AM has passed before approval and the PDF are ready, ask for a new sending time rather than send immediately.

## Verification
Confirm the recipient, exact subject/body, reply-to header and visible address, PDF contents, private-note exclusion, and Detroit scheduled time. Report whether the email is merely prepared, scheduled, or actually sent using the provider result. Do not promise delivery from scheduling alone.
