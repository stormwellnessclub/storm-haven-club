// Wording of the invitation-to-apply emails. Change it only with the owner's approval.
export function membershipInvitationCopy(reminder: boolean): { subject: string; heading?: string; paragraphs: string[]; review?: string; button: string } {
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
    subject: "Your Invitation to Storm Wellness Club",
    heading: "An Invitation to Belong",
    paragraphs: [
      "Following consideration of your interest in Storm Wellness Club, we would like to extend you a personal invitation to apply for membership.",
      "We are building a community shaped by the people who become part of it, the experiences we share and a genuine appreciation for the environment we have created.",
      "Your invitation grants you access to the next stage of our membership process.",
    ],
    review: "Each membership application is personally reviewed by our founder, Storm Durant. An invitation to apply does not guarantee membership approval.",
    button: "Open Your Invitation",
  };
}
