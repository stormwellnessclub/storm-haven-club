// Wording of the invitation-to-apply emails. Change it only with the owner's approval.
export function membershipInvitationCopy(reminder: boolean): { subject: string; paragraphs: string[]; button: string } {
  if (reminder) {
    return {
      subject: "Your Invitation to Apply Is Waiting",
      paragraphs: [
        "Your personal invitation to complete the Storm Wellness Club membership application is still open.",
        "An invitation to apply does not guarantee membership approval.",
      ],
      button: "Complete Your Application",
    };
  }
  return {
    subject: "Your Invitation to Apply — Storm Wellness Club",
    paragraphs: [
      "Thank you for your interest in Storm Wellness Club. Following a review of your request, we are pleased to extend a personal invitation to complete our formal membership application.",
      "This link is private to you.",
      "An invitation to apply does not guarantee membership approval. Each application is considered individually.",
    ],
    button: "Complete Your Application",
  };
}
