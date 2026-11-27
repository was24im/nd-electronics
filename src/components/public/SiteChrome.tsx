import Link from "next/link";
import { Phone, Mail, MapPin, MessageCircle, Zap, ArrowRight, ShieldCheck } from "lucide-react";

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
  const navLinks = (Array.isArray(hc.navLinks)
    ? hc.navLinks
    : [
        { label: "Home", href: "/" },
        { label: "About", href: "/about" },
        { label: "Blog", href: "/blog" },
        { label: "Contact", href: "/contact" },
      ]) as NavLink[];

  const showTopBar = hc.showTopBar !== false;
  const announcementText =
    typeof hc.announcementText === "string"
      ? hc.announcementText
      : "ISO 9001:2015 Certified | Same-Day Dispatch & On-Site AMC Support";
  const ctaLabel =
    typeof hc.ctaLabel === "string" ? hc.ctaLabel : "Request Quote";
  const ctaHref = typeof hc.ctaHref === "string" ? hc.ctaHref : "/contact";
  const accent = settings.accentColor || "#2563eb";

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-2xs">
      {showTopBar && (
        <div
          className="text-xs text-white py-1.5 px-4"
          style={{ background: `linear-gradient(90deg, ${accent}, #1d4ed8)` }}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-blue-50">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-200" />
              {announcementText}
            </span>
            <div className="flex items-center gap-5 text-blue-100">
              <a
                href={`tel:${settings.phone}`}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <Phone className="h-3 w-3" /> {settings.phone}
              </a>
              <a
                href={`mailto:${settings.email}`}
                className="hidden sm:inline-flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <Mail className="h-3 w-3" /> {settings.email}
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          {settings.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={settings.logoUrl}
              alt={settings.companyName}
              className="h-9 w-auto object-contain"
            />
          ) : (
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white font-bold shadow-sm shadow-blue-600/25 transition-transform group-hover:scale-105"
              style={{ backgroundColor: accent }}
            >
              <Zap className="h-5 w-5" />
            </div>
          )}
          <div>
            <span className="block text-base font-bold tracking-tight text-slate-900">
              {settings.companyName}
            </span>
            <span className="hidden sm:block text-[11px] font-medium text-slate-500 leading-none mt-0.5">
              {settings.tagline}
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/staff/login"
            className="hidden sm:inline-flex rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 transition-colors"
          >
            Portal Login
          </Link>
          <Link
            href={ctaHref}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-blue-600/25 transition-all hover:opacity-95 hover:shadow-md"
            style={{ backgroundColor: accent }}
          >
            {ctaLabel} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Mobile Navigation Strip */}
      <div className="flex md:hidden items-center gap-3 overflow-x-auto border-t border-slate-100 px-4 py-2 bg-slate-50/70">
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
          >
            {link.label}
          </Link>
        ))}
        <Link
          href="/staff/login"
          className="whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold text-blue-600"
        >
          Portal
        </Link>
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

  const accent = settings.accentColor || "#2563eb";

  return (
    <>
      <footer className="mt-auto border-t border-blue-100 bg-gradient-to-b from-slate-50 to-blue-50/40 text-slate-600">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2 space-y-4">
              <div className="flex items-center gap-2.5 text-slate-900">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-xs"
                  style={{ backgroundColor: accent }}
                >
                  <Zap className="h-5 w-5" />
                </div>
                <span className="text-lg font-bold tracking-tight">
                  {settings.companyName}
                </span>
              </div>
              <p className="text-sm text-slate-600 max-w-md leading-relaxed">
                {description}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {Object.entries(sc).map(([platform, url]) =>
                  typeof url === "string" && url ? (
                    <a
                      key={platform}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold capitalize text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
                    >
                      {platform}
                    </a>
                  ) : null
                )}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-4">Quick Links</h4>
              <ul className="space-y-2.5 text-sm">
                {quickLinks.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="text-slate-600 hover:text-blue-600 transition-colors"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href="/admin/login"
                    className="text-slate-600 hover:text-blue-600 transition-colors"
                  >
                    Admin Console
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-900 mb-4">Contact</h4>
              <ul className="space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-blue-600" />
                  <span>
                    {settings.address}, {settings.city}, {settings.state}
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-blue-600" />
                  <a href={`tel:${settings.phone}`} className="hover:text-blue-600 font-medium">
                    {settings.phone}
                  </a>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-blue-600" />
                  <a href={`mailto:${settings.email}`} className="hover:text-blue-600 font-medium">
                    {settings.email}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t border-slate-200/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>{copyrightText}</p>
            <p className="font-medium text-blue-700/80">
              ND Electronics Business &amp; Service Platform
            </p>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a
        href={whatsappHref}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-700 transition-transform hover:scale-105"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">WhatsApp Us</span>
      </a>
    </>
  );
}
