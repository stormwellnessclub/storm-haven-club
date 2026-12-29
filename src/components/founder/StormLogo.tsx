import logo from "@/assets/storm-logo-gold.png";

/** The club's real logo, cropped to its edges and filled with the text colour, because its dark gold is hard to see on these dark pages. */
export function StormLogo({ width = 150 }: { width?: number }) {
  const mask = `url("${logo}") 49.4% 48.4% / 157.5% auto no-repeat`;
  return <span role="img" aria-label="Storm Wellness Club" style={{ display: "block", width, aspectRatio: "1219 / 326", background: "currentColor", mask, WebkitMask: mask }} />;
}
