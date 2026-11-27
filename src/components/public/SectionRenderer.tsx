import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  MessageCircle,
  ShieldCheck,
  Star,
  Wrench,
  Zap,
  Award,
  Users,
  Sparkles,
} from "lucide-react";
import { formatDate, formatINR, sanitizeHtml } from "@/lib/utils";

export interface DynamicSectionData {
  id: string;
  type: string;
  title: string;
  subtitle: string | null;
  content: Record<string, unknown>;
  styles: Record<string, unknown>;
}

export interface SectionContextData {
  products: Array<{
    id: string;
    name: string;
    category: string;
    description: string | null;
    price: unknown;
    warrantyMonths: number;
    imageUrl: string | null;
  }>;
  services: Array<{
    id: string;
    name: string;
    category: string;
    description: string | null;
    basePrice: unknown;
    estimatedTime: string | null;
    warrantyMonths: number;
  }>;
  testimonials: Array<{
    id: string;
    customerName: string;
    roleOrCompany: string | null;
    rating: number;
    content: string;
  }>;
  faqs: Array<{
    id: string;
    question: string;
    answer: string;
    category: string;
  }>;
  blogs: Array<{
    id: string;
    title: string;
    slug: string;
    excerpt: string | null;
    coverImage: string | null;
    publishedAt: Date | null;
    category: { name: string } | null;
  }>;
  whatsappNumber: string;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Cpu,
  Zap,
  ShieldCheck,
  Wrench,
};

export function SectionRenderer({
  section,
  ctx,
}: {
  section: DynamicSectionData;
  ctx: SectionContextData;
}) {
  const c = section.content || {};
  const st = section.styles || {};
  const rawBg = typeof st.bgColor === "string" ? st.bgColor : "#ffffff";
  const accentColor = typeof st.accentColor === "string" ? st.accentColor : "#2563eb";

  // Keep user CMS custom colors when explicitly changed from legacy dark defaults,
  // while rendering bright White & Blue surfaces cleanly
  const isCtaBanner = section.type === "CONTACT_CTA";
  const isCustomDark =
    !isCtaBanner &&
    (rawBg.toLowerCase() === "#0f172a" || rawBg.toLowerCase() === "#1e293b");
  const effectiveBg = isCustomDark ? "#f8fafc" : rawBg;
  const isBlueBanner =
    effectiveBg.toLowerCase() === "#2563eb" ||
    effectiveBg.toLowerCase() === "#1d4ed8";

  const mutedText = isBlueBanner ? "text-blue-100" : "text-slate-600";

  switch (section.type) {
    case "HERO": {
      const badge = typeof c.badge === "string" ? c.badge : null;
      const primaryText =
        typeof c.primaryCtaText === "string" ? c.primaryCtaText : "Get Started";
      const primaryUrl =
        typeof c.primaryCtaUrl === "string" ? c.primaryCtaUrl : "/contact";
      const secondaryText =
        typeof c.secondaryCtaText === "string" ? c.secondaryCtaText : null;
      const secondaryUrl =
        typeof c.secondaryCtaUrl === "string" ? c.secondaryCtaUrl : "/about";
      const imageUrl = typeof c.imageUrl === "string" ? c.imageUrl : null;
      const highlights = Array.isArray(c.highlights) ? (c.highlights as string[]) : [];

      return (
        <section className="relative overflow-hidden bg-gradient-to-br from-white via-blue-50/70 to-sky-50 border-b border-blue-100/80">
          <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-200/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-sky-200/30 blur-3xl" />

          <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-6">
                {badge && (
                  <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-2xs">
                    <Sparkles className="h-3.5 w-3.5 text-blue-600" /> {badge}
                  </span>
                )}
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] leading-[1.12]">
                  {section.title}
                </h1>
                {section.subtitle && (
                  <p className="text-base sm:text-lg leading-relaxed text-slate-600 max-w-2xl">
                    {section.subtitle}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <Link
                    href={primaryUrl}
                    className="inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition-all hover:opacity-95 hover:-translate-y-0.5"
                    style={{ backgroundColor: accentColor }}
                  >
                    {primaryText} <ArrowRight className="h-4 w-4" />
                  </Link>
                  {secondaryText && (
                    <Link
                      href={secondaryUrl}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-xs hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 transition-colors"
                    >
                      {secondaryText}
                    </Link>
                  )}
                </div>
                {highlights.length > 0 && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2.5 pt-3">
                    {highlights.map((h) => (
                      <div
                        key={h}
                        className="flex items-center gap-2 text-xs font-semibold text-slate-700"
                      >
                        <CheckCircle2 className="h-4 w-4 text-blue-600" />
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {imageUrl && (
                <div className="lg:col-span-5 relative">
                  <div className="overflow-hidden rounded-3xl border border-blue-100 bg-white p-2 shadow-2xl shadow-blue-900/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageUrl}
                      alt={section.title}
                      className="h-72 sm:h-[400px] w-full rounded-2xl object-cover"
                    />
                  </div>
                  <div className="hidden sm:flex items-center gap-3 absolute -bottom-5 -left-5 rounded-2xl border border-blue-100 bg-white/95 backdrop-blur-md px-4 py-3 shadow-lg">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        1,250+ Deployments
                      </div>
                      <div className="text-[11px] text-slate-500">
                        96% Enterprise Retention
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }

    case "ABOUT": {
      const paragraphs = Array.isArray(c.paragraphs) ? (c.paragraphs as string[]) : [];
      const stats = Array.isArray(c.stats)
        ? (c.stats as Array<{ label: string; value: string }>)
        : [];
      const ctaText = typeof c.ctaText === "string" ? c.ctaText : null;
      const ctaUrl = typeof c.ctaUrl === "string" ? c.ctaUrl : "/about";

      return (
        <section style={{ backgroundColor: effectiveBg }} className="py-16 sm:py-20 text-slate-900">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 space-y-5">
                <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  About ND Electronics
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  {section.title}
                </h2>
                {section.subtitle && (
                  <p className="text-base font-medium text-slate-700">{section.subtitle}</p>
                )}
                <div className="space-y-3 text-sm sm:text-base leading-relaxed text-slate-600">
                  {paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
                {ctaText && (
                  <div className="pt-2">
                    <Link
                      href={ctaUrl}
                      className="inline-flex items-center gap-2 text-sm font-semibold hover:underline"
                      style={{ color: accentColor }}
                    >
                      {ctaText} <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                )}
              </div>

              {stats.length > 0 && (
                <div className="lg:col-span-5 grid grid-cols-2 gap-4">
                  {stats.map((s) => (
                    <div
                      key={s.label}
                      className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/50 p-6 shadow-xs"
                    >
                      <div
                        className="text-2xl sm:text-3xl font-extrabold"
                        style={{ color: accentColor }}
                      >
                        {s.value}
                      </div>
                      <div className="mt-1.5 text-xs font-semibold text-slate-600">
                        {s.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }

    case "PRODUCTS": {
      const ctaText = typeof c.ctaText === "string" ? c.ctaText : "Request Quote";
      const ctaUrl = typeof c.ctaUrl === "string" ? c.ctaUrl : "/contact";
      return (
        <section className="bg-slate-50/80 py-16 sm:py-20 border-y border-slate-200/70">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
                  Hardware &amp; Solutions
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  {section.title}
                </h2>
                {section.subtitle && (
                  <p className="mt-2 text-slate-600">{section.subtitle}</p>
                )}
              </div>
              <Link
                href="/contact"
                className="text-sm font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                Need Custom Sizing? <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {ctx.products.map((prod) => (
                <div
                  key={prod.id}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 text-slate-900 shadow-xs hover:border-blue-300 hover:shadow-lg hover:shadow-blue-900/5 transition-all"
                >
                  <div>
                    <span className="inline-block rounded-full bg-blue-50 border border-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                      {prod.category}
                    </span>
                    <h3 className="mt-3.5 text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                      {prod.name}
                    </h3>
                    {prod.description && (
                      <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                        {prod.description}
                      </p>
                    )}
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">
                        {formatINR(prod.price)}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500">
                        {prod.warrantyMonths} mo warranty
                      </div>
                    </div>
                    <Link
                      href={`${ctaUrl}?product=${encodeURIComponent(prod.name)}`}
                      className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
                    >
                      {ctaText}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "SERVICES": {
      return (
        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
                Engineering &amp; AMC
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {section.title}
              </h2>
              {section.subtitle && (
                <p className="mt-2 text-slate-600">{section.subtitle}</p>
              )}
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {ctx.services.map((srv) => (
                <div
                  key={srv.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-slate-50/50 p-6 text-slate-900 shadow-xs hover:border-blue-300 hover:shadow-md transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                        {srv.category}
                      </span>
                      {srv.estimatedTime && (
                        <span className="text-xs font-semibold text-slate-500">
                          {srv.estimatedTime}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">{srv.name}</h3>
                    {srv.description && (
                      <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                        {srv.description}
                      </p>
                    )}
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-sm font-bold text-slate-900">
                      Starts at {formatINR(srv.basePrice)}
                    </span>
                    <Link
                      href={`/contact?product=${encodeURIComponent(srv.name)}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-600 hover:text-white transition-colors"
                    >
                      Book Service <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "WHY_CHOOSE_US": {
      const items = Array.isArray(c.items)
        ? (c.items as Array<{ title: string; description: string; icon?: string }>)
        : [];
      return (
        <section className="bg-gradient-to-b from-blue-50/70 to-white py-16 sm:py-20 border-t border-blue-100/70">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <span className="inline-block rounded-full bg-blue-100/80 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
                Why ND Electronics
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {section.title}
              </h2>
              {section.subtitle && (
                <p className="mt-2 text-slate-600">{section.subtitle}</p>
              )}
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((item, i) => {
                const Icon = (item.icon && iconMap[item.icon]) || ShieldCheck;
                return (
                  <div
                    key={i}
                    className="rounded-2xl border border-blue-100 bg-white p-6 shadow-xs hover:shadow-md hover:border-blue-300 transition-all"
                  >
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm shadow-blue-600/20 mb-4"
                      style={{ backgroundColor: accentColor }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-bold text-base text-slate-900">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      );
    }

    case "TESTIMONIALS": {
      return (
        <section className="bg-slate-50/70 py-16 sm:py-20 border-y border-slate-200/60">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
                Client Reviews
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {section.title}
              </h2>
              {section.subtitle && (
                <p className="mt-2 text-slate-600">{section.subtitle}</p>
              )}
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {ctx.testimonials.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xs"
                >
                  <div>
                    <div className="flex gap-0.5 text-amber-400 mb-3">
                      {Array.from({ length: t.rating }).map((_, idx) => (
                        <Star key={idx} className="h-4 w-4 fill-current" />
                      ))}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      &ldquo;{t.content}&rdquo;
                    </p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <div className="font-bold text-sm text-slate-900">
                      {t.customerName}
                    </div>
                    {t.roleOrCompany && (
                      <div className="text-xs text-blue-600 font-medium mt-0.5">
                        {t.roleOrCompany}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "BLOG_PREVIEW": {
      const limit = typeof c.limit === "number" ? c.limit : 3;
      const posts = ctx.blogs.slice(0, limit);
      return (
        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div>
                <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
                  Insights &amp; Guides
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  {section.title}
                </h2>
                {section.subtitle && (
                  <p className="mt-2 text-slate-600">{section.subtitle}</p>
                )}
              </div>
              <Link
                href="/blog"
                className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
                style={{ color: accentColor }}
              >
                View All Articles <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {posts.map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xs hover:border-blue-300 hover:shadow-md transition-all"
                >
                  {post.coverImage && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      className="h-48 w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      {post.category && (
                        <span className="font-semibold text-blue-600">
                          {post.category.name}
                        </span>
                      )}
                      <span>•</span>
                      <span>{formatDate(post.publishedAt)}</span>
                    </div>
                    <h3 className="mt-2 font-bold text-base text-slate-900 group-hover:text-blue-600 transition-colors">
                      {post.title}
                    </h3>
                    {post.excerpt && (
                      <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {post.excerpt}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "FAQ": {
      return (
        <section className="bg-slate-50/70 py-16 sm:py-20 border-t border-slate-200/70">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="text-center mb-10">
              <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 mb-2">
                FAQ
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {section.title}
              </h2>
              {section.subtitle && (
                <p className="mt-2 text-slate-600">{section.subtitle}</p>
              )}
            </div>
            <div className="space-y-3">
              {ctx.faqs.map((faq) => (
                <details
                  key={faq.id}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xs open:border-blue-300"
                >
                  <summary className="cursor-pointer list-none font-semibold text-sm sm:text-base flex items-center justify-between gap-4">
                    <span>{faq.question}</span>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 text-base font-bold group-open:rotate-45 transition-transform">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                    {faq.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "TEAM": {
      const members = Array.isArray(c.members)
        ? (c.members as Array<{ name: string; role: string; bio?: string }>)
        : [];
      return (
        <section className="bg-slate-50/70 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {section.title}
              </h2>
              {section.subtitle && (
                <p className="mt-2 text-slate-600">{section.subtitle}</p>
              )}
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {members.map((m, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xs"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 mb-4">
                    <Users className="h-6 w-6" />
                  </div>
                  <h3 className="font-bold text-base">{m.name}</h3>
                  <div className="text-xs font-semibold text-blue-600 mt-0.5">
                    {m.role}
                  </div>
                  {m.bio && <p className="mt-3 text-sm text-slate-600">{m.bio}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "ACHIEVEMENTS": {
      const items = Array.isArray(c.items)
        ? (c.items as Array<{ title: string; year?: string; detail?: string }>)
        : [];
      return (
        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {section.title}
              </h2>
              {section.subtitle && (
                <p className="mt-2 text-slate-600">{section.subtitle}</p>
              )}
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/50 p-6 text-slate-900"
                >
                  <div className="flex items-center justify-between mb-3">
                    <Award className="h-6 w-6 text-blue-600" />
                    {item.year && (
                      <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                        {item.year}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-base">{item.title}</h3>
                  {item.detail && (
                    <p className="mt-2 text-sm text-slate-600">{item.detail}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case "CONTACT_CTA": {
      const primaryText =
        typeof c.primaryCtaText === "string" ? c.primaryCtaText : "Contact Us";
      const primaryUrl =
        typeof c.primaryCtaUrl === "string" ? c.primaryCtaUrl : "/contact";
      const secondaryText =
        typeof c.secondaryCtaText === "string" ? c.secondaryCtaText : "WhatsApp Us";
      const waLink = `https://wa.me/${ctx.whatsappNumber.replace(/\D/g, "")}`;

      return (
        <section className="py-16 bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-600 text-white">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 text-center space-y-5">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {section.title}
            </h2>
            {section.subtitle && (
              <p className={`mx-auto max-w-2xl text-sm sm:text-base ${mutedText}`}>
                {section.subtitle}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-3.5 pt-2">
              <Link
                href={primaryUrl}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-blue-700 hover:bg-blue-50 shadow-md transition-colors"
              >
                {primaryText} <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={waLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-600 shadow-md transition-colors"
              >
                <MessageCircle className="h-4 w-4" /> {secondaryText}
              </a>
            </div>
          </div>
        </section>
      );
    }

    case "CUSTOM_HTML": {
      const html = typeof c.html === "string" ? sanitizeHtml(c.html) : "";
      return (
        <section style={{ backgroundColor: effectiveBg }} className="py-14 text-slate-900">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            {section.title && <h2 className="text-2xl font-bold mb-4">{section.title}</h2>}
            <div
              className="prose max-w-none"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>
        </section>
      );
    }

    default:
      return (
        <section style={{ backgroundColor: effectiveBg }} className="py-12 text-slate-900">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 className="text-2xl font-bold">{section.title}</h2>
            {section.subtitle && (
              <p className="mt-2 text-slate-600">{section.subtitle}</p>
            )}
          </div>
        </section>
      );
  }
}
