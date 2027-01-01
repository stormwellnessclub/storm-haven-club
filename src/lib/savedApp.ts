/** Which saved-icon settings a page uses, so an icon saved from Admin or Team opens there and not on the homepage. */
export function savedAppFor(pathname: string): { manifest: string; title: string } {
  const under = (root: string) => pathname === root || pathname.startsWith(`${root}/`);
  if (under("/admin")) return { manifest: "/admin.webmanifest", title: "Storm Admin" };
  if (under("/team") || under("/instructor") || under("/therapist")) return { manifest: "/team.webmanifest", title: "Storm Team" };
  return { manifest: "/manifest.webmanifest?v=2", title: "Storm Wellness" };
}
