import { Link } from "react-router-dom";
import { site } from "@/data/content";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  FaWhatsapp,
  FaYoutube,
  FaInstagram,
  FaFacebookF,
  FaPinterestP,
  FaTelegram,
} from "react-icons/fa6";
import { TrustpilotPromo } from "@/components/portal/TrustpilotPromo";
import { BrandWordmark } from "@/components/portal/BrandWordmark";

export function SiteFooter() {
  const { settings } = useSiteSettings();
  const instagramUrl = settings.instagram_url || "https://www.instagram.com/urdunovelbank/";
  const mainSiteUrl = settings.main_website_url || site.mainSite;

  const socialLinks = [
    {
      icon: FaFacebookF,
      url: "https://www.facebook.com/people/Urdu-novel-Bank/100090906471153/",
      label: "Follow us on Facebook",
    },
    {
      icon: FaWhatsapp,
      url: "https://whatsapp.com/channel/0029VaurdEY0wajrnyeAl50Y",
      label: "Follow us on WhatsApp",
    },
    {
      icon: FaPinterestP,
      url: "https://www.pinterest.com/urdunovelbanks/",
      label: "Follow us on Pinterest",
    },
    { icon: FaInstagram, url: instagramUrl, label: "Follow us on Instagram" },
    { icon: FaYoutube, url: "https://youtube.com/@urdunovelbank", label: "Follow us on YouTube" },
    { icon: FaTelegram, url: "https://t.me/urdunovelbank", label: "Follow us on Telegram" },
  ];
  return (
    <footer className="mt-24 border-t border-secondary bg-secondary text-secondary-foreground">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        <div className="sm:col-span-2 md:col-span-3 lg:col-span-2">
          <Link
            to="/"
            className="inline-block transition-opacity hover:opacity-90"
            aria-label={site.name}
          >
            <BrandWordmark variant="light-on-dark" className="h-10 sm:h-11 md:h-12 w-auto" />
          </Link>
          <p dir="rtl" className="urdu mt-3 max-w-sm text-sm opacity-80 text-left">
            {site.taglineUrdu}
          </p>
          <p className="mt-2.5 max-w-sm text-sm opacity-80">{site.tagline}</p>
          <div className="mt-5">
            <TrustpilotPromo variant="compact" />
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold">For Writers</p>
          <ul className="mt-3 space-y-2 text-sm opacity-80">
            <li>
              <Link to="/handbook" className="hover:text-primary-glow transition-colors">
                Writer&apos;s Handbook
              </Link>
            </li>
            <li>
              <Link to="/process" className="hover:text-primary-glow transition-colors">
                Publication Process
              </Link>
            </li>
            <li>
              <Link to="/guidelines" className="hover:text-primary-glow transition-colors">
                Submission Guidelines
              </Link>
            </li>
            <li>
              <Link to="/policy" className="hover:text-primary-glow transition-colors">
                Publication Policy
              </Link>
            </li>
            <li>
              <Link to="/timeline" className="hover:text-primary-glow transition-colors">
                Publication Timeline
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Explore</p>
          <ul className="mt-3 space-y-2 text-sm opacity-80">
            <li>
              <Link to="/writers" className="hover:text-primary-glow transition-colors">
                Writers Directory
              </Link>
            </li>
            <li>
              <Link to="/spotlights" className="hover:text-primary-glow transition-colors">
                Spotlights
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">Portal</p>
          <ul className="mt-3 space-y-2 text-sm opacity-80">
            <li>
              <Link to="/submit" className="hover:text-primary-glow transition-colors">
                Submit Your Novel
              </Link>
            </li>
            <li>
              <Link to="/track" className="hover:text-primary-glow transition-colors">
                Track Submission
              </Link>
            </li>
            <li>
              <Link to="/faq" className="hover:text-primary-glow transition-colors">
                FAQs
              </Link>
            </li>
            <li>
              <a
                href={mainSiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary-glow transition-colors"
              >
                Main Website
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap justify-center gap-3 px-5 pb-14">
        {socialLinks.map((social, index) => {
          const Icon = social.icon;
          return (
            <a
              key={index}
              href={social.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={social.label}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-background text-secondary transition-all duration-200 hover:scale-110 hover:bg-primary-glow hover:text-primary-foreground"
            >
              <Icon className="h-4 w-4" />
            </a>
          );
        })}
      </div>
      <div className="border-t border-secondary-foreground/20">
        <div className="mx-auto max-w-6xl px-5 py-5 text-center text-xs opacity-70">
          © {new Date().getFullYear()} {site.name}. Writer &amp; Publication Portal.
        </div>
      </div>
    </footer>
  );
}
