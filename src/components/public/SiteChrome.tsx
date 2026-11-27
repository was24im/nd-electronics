import Link from "next/link";
import { Phone, Mail, MapPin, MessageCircle, Zap, ArrowRight } from "lucide-react";

interface NavLink {
  label: string;
  href: string;
}

interface SiteSettingsProps {
  companyName: string;
  tagline: string;
  logoUrl?: string | null;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  whatsappNumber: string;
  primaryColor: string;
  accentColor: string;
  headerConfig: Record<string, unknown>;
  footerConfig: Record<string, unknown>;
  socialLinks: Record<string, unknown>;
}

export function PublicNavbar({ settings }: { settings: SiteSettingsProps }) {
  const hc = settings.headerConfig || {};
  const navLinks = (Array.isArray(hc.navLinks) ? hc.navLinks : [
    { label: "Home", href: "/" },
    { label: "About", href: "/about" },
    { label: "Blog", href: "/blog" },
    { label: "Contact", href: "/contact" },
  ]) as NavLink[];

  const showTopBar = hc.showTopBar !== false;
  const announcementText =
    typeof hc.announcementText === "string"
      ? hc.announcementText
      : "ISO 9001:2015 Certified | Industrial Power & Smart Security";
  const ctaLabel =
    typeof hc.ctaLabel === "string" ? hc.ctaLabel : "Request Quote";
  const ctaHref = typeof hc.ctaHref === "string" ? hc.ctaHref : "/contact";

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      {showTopBar && (
        <div
          className="text-xs text-white py-1.5 px-4"
          style={{ backgroundColor: settings.primaryColor || "#0f172a" }}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span className="font-medium opacity-90">{announcementText}</span>
            <div className="flex items-center gap-4 text-slate-200">
              <a
                href={`tel:${settings.phone}`}
                className="inline-flex items-center gap-1 hover:text-white"
              >
                <Phone className="h-3 w-3" /> {settings.phone}
              </a>
              <a
                href={`mailto:${settings.email}`}
                className="hidden sm:inline-flex items-center gap-1 hover:text-white"
              >
                <Mail className="h-3 w-3" /> {settings.email}
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          {settings.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={settings.logoUrl}
              alt={settings.companyName}
              className="h-9 w-auto object-contain"
            />
          ) : (
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg text-white font-bold shadow-xs"
              style={{ backgroundColor: settings.accentColor || "#2563eb" }}
            >
              <Zap className="h-5 w-5" />
            </div>
          )}
          <div>
            <span className="block text-base font-bold tracking-tight text-slate-900">
              {settings.companyName}
            </span>
            <span className="hidden sm:block text-[11px] text-slate-500 leading-none">
              {settings.tagline}
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-7">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-slate-600 hover:text-slate-950 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/staff/login"
            className="hidden sm:inline-flex text-xs font-medium text-slate-500 hover:text-slate-900 px-2.5 py-1.5"
          >
            Portal Login
          </Link>
          <Link
            href={ctaHref}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-90"
            style={{ backgroundColor: settings.accentColor || "#2563eb" }}
          >
            {ctaLabel} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Mobile Navigation Strip */}
      <div className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-slate-100 px-4 py-2 bg-slate-50/60">
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="whitespace-nowrap text-xs font-medium text-slate-700 hover:text-blue-600"
          >
            {link.label}
          </Link>
        ))}
      </div>
    </header>
  );
}

export function PublicFooter({ settings }: { settings: SiteSettingsProps }) {
  const fc = settings.footerConfig || {};
  const sc = settings.socialLinks || {};
  const quickLinks = (Array.isArray(fc.quickLinks)
    ? fc.quickLinks
    : [
        { label: "Home", href: "/" },
        { label: "About", href: "/about" },
        { label: "Blog", href: "/blog" },
        { label: "Contact", href: "/contact" },
      ]) as NavLink[];

  const description =
    typeof fc.description === "string"
      ? fc.description
      : "Reliable power electronics, industrial automation, CCTV surveillance, and certified maintenance.";
  const copyrightText =
    typeof fc.copyrightText === "string"
      ? fc.copyrightText
      : `© ${new Date().getFullYear()} ${settings.companyName}. All rights reserved.`;

  const whatsappHref = `https://wa.me/${settings.whatsappNumber.replace(/\D/g, "")}?text=${encodeURIComponent(
    `Hello ${settings.companyName}, I would like to inquire about your products and services.`
  )}`;

  return (
    <>
      <footer
        className="text-slate-300 mt-auto"
        style={{ backgroundColor: settings.primaryColor || "#0f172a" }}
      >
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2 space-y-4">
              <div className="flex items-center gap-2.5 text-white">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white"
                  style={{ backgroundColor: settings.accentColor || "#2563eb" }}
                >
                  <Zap className="h-5 w-5" />
                </div>
                <span className="text-lg font-bold">{settings.companyName}</span>
              </div>
              <p className="text-sm text-slate-400 max-w-md leading-relaxed">
                {description}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                {Object.entries(sc).map(([platform, url]) =>
                  typeof url === "string" && url ? (
                    <a
                      key={platform}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium capitalize text-slate-200 hover:bg-white/20"
                    >
                      {platform}
                    </a>
                  ) : null
                )}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white mb-4">Quick Links</h4>
              <ul className="space-y-2.5 text-sm">
                {quickLinks.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-slate-400 hover:text-white transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/admin/login" className="text-slate-400 hover:text-white transition-colors">
                    Admin Console
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white mb-4">Contact</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-blue-400" />
                  <span>
                    {settings.address}, {settings.city}, {settings.state}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-blue-400" />
                  <a href={`tel:${settings.phone}`} className="hover:text-white">
                    {settings.phone}
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-blue-400" />
                  <a href={`mailto:${settings.email}`} className="hover:text-white">
                    {settings.email}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <p>{copyrightText}</p>
            <p>Powered by ND Electronics Integrated Business OS</p>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a
        href={whatsappHref}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-emerald-700 transition-transform hover:scale-105"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">WhatsApp Us</span>
      </a>
    </>
  );
}
