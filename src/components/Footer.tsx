import { CookieSettingsLink } from "@/components/consent/CookieBanner";
import { Link } from "react-router-dom";
import { useUpcomingSpecialHours } from "@/components/SpecialHoursList";
import logo from "@/assets/storm-logo-gold.png";

const footerLinks = {
  services: [
    { label: "Class Schedule", href: "/schedule" },
    { label: "Class Reviews", href: "/reviews" },
    { label: "Personal Training", href: "/personal-training" },
    { label: "Recovery Spa", href: "/spa" },
    { label: "Massage Therapy", href: "/spa/massage" },
    { label: "Facials", href: "/spa/facials" },
    { label: "Events", href: "/events" },
    { label: "Café", href: "/cafe" },
    { label: "Gut Reset", href: "/gut-reset" },
  ],
  membership: [
    { label: "Memberships & Pricing", href: "/memberships" },
    { label: "Explore Memberships", href: "/memberships#tiers" },
    { label: "Class Passes", href: "/schedule#passes" },
    { label: "Guest Day Pass", href: "/guest-pass" },
    { label: "Member Amenities", href: "/amenities" },
    { label: "Storm Shop", href: "/shop" },
    { label: "Gift Cards", href: "/shop#gift-cards" },
    { label: "About Us", href: "/about" },
    { label: "FAQ", href: "/faq" },
  ],
};


const clubHours = [
  { days: "Monday - Thursday", hours: "6:30 AM - 11:00 PM" },
  { days: "Friday", hours: "6:30 AM - 8:00 PM" },
  { days: "Saturday - Sunday", hours: "8:00 AM - 7:00 PM" },
];

const kidsCareHours = [
  { days: "Monday - Friday", hours: "8:00 AM - 8:00 PM" },
  { days: "Saturday - Sunday", hours: "8:00 AM - 5:00 PM" },
];

export function Footer() {
  const specialHours = useUpcomingSpecialHours();
  return (
    <footer className="bg-primary text-primary-foreground">
      <div className="container mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12">
          {/* Brand */}
          <div className="lg:col-span-1">
            <img src={logo} alt="Storm Wellness Club" className="h-10 w-auto mb-6" />
            <p className="text-primary-foreground/70 text-sm leading-relaxed">
              Training, recovery and care, in one place you want to return to.
              Livonia, Michigan.
            </p>
          </div>

          {/* Services */}
          <div>
            <h4 className="text-xs uppercase tracking-widest font-semibold mb-6 text-gold-light">
              Services
            </h4>
            <ul className="space-y-3">
              {footerLinks.services.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="text-sm text-primary-foreground/70 hover:text-primary-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Membership */}
          <div>
            <h4 className="text-xs uppercase tracking-widest font-semibold mb-6 text-gold-light">
              Membership
            </h4>
            <ul className="space-y-3">
              {footerLinks.membership.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="text-sm text-primary-foreground/70 hover:text-primary-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Hours */}
          <div>
            <h4 className="text-xs uppercase tracking-widest font-semibold mb-6 text-gold-light">
              Hours
            </h4>
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-primary-foreground/50 mb-2">Club Hours</p>
                <ul className="space-y-1 text-sm text-primary-foreground/70">
                  {clubHours.map((item) => (
                    <li key={item.days} className="flex justify-between gap-4">
                      <span>{item.days}</span>
                      <span className="text-primary-foreground/90">{item.hours}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {specialHours.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-gold-light mb-2">Special Holiday Hours</p>
                  <ul className="space-y-1 text-sm text-primary-foreground/70">
                    {specialHours.map((d) => (
                      <li key={d.date} className="py-1">
                        <span className="block">{d.name} · {d.label}</span>
                        <span className="block text-primary-foreground/90">{d.hours}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-xs uppercase tracking-widest font-semibold mb-6 text-gold-light">
              Contact
            </h4>
            <ul className="space-y-3 text-sm text-primary-foreground/70">
              <li>18340 Middlebelt Rd</li>
              <li>Livonia, MI 48152</li>
              <li className="pt-2">
                <a href="tel:+12482328487" className="hover:text-primary-foreground transition-colors">
                  (248) 232-8487
                </a>
              </li>
              <li>
                <a href="mailto:admin@stormwellnessclub.com" className="hover:text-primary-foreground transition-colors">
                  admin@stormwellnessclub.com
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-primary-foreground/10 mt-12 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-primary-foreground/50">
            © {new Date().getFullYear()} Storm Wellness Club. All rights reserved.
          </p>
          <div className="flex gap-6">
            <Link to="/privacy" className="text-xs text-primary-foreground/50 hover:text-primary-foreground transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms" className="text-xs text-primary-foreground/50 hover:text-primary-foreground transition-colors">
              Terms of Service
            </Link>
            <CookieSettingsLink className="text-xs text-primary-foreground/50 hover:text-primary-foreground transition-colors" />
          </div>
        </div>
      </div>
    </footer>
  );
}
