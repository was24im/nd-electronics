import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCmsPage, getPublicSiteData } from "@/lib/cms";
import { ContactQueryForm } from "@/components/public/ContactQueryForm";
import { MapPin, Phone, Mail, MessageCircle, Clock } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getCmsPage("contact");
  return {
    title: page?.metaTitle || "Contact & Query",
    description: page?.metaDescription || "Submit a sales or service query to ND Electronics.",
  };
}

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const sp = await searchParams;
  const [site, page, products, services] = await Promise.all([
    getPublicSiteData(),
    getCmsPage("contact"),
    prisma.product.findMany({ where: { isActive: true }, select: { name: true } }),
    prisma.service.findMany({ where: { isActive: true }, select: { name: true } }),
  ]);

  const options = [
    ...products.map((p) => p.name),
    ...services.map((s) => s.name),
  ];

  const heroSection = page?.sections?.[0];
  const whatsappHref = `https://wa.me/${(site?.whatsappNumber || "919876543210").replace(
    /\D/g,
    ""
  )}?text=${encodeURIComponent("Hello ND Electronics, I have a query.")}`;

  return (
    <div className="bg-slate-50 min-h-screen">
      <section className="py-14 bg-gradient-to-br from-white via-blue-50/70 to-sky-50 border-b border-blue-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <span className="inline-block rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Sales &amp; Technical Desk
          </span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold text-slate-900">
            {heroSection?.title || "Contact ND Electronics"}
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600 text-sm sm:text-base">
            {heroSection?.subtitle ||
              "Submit your query to receive an instant reference ID and fast response from our team."}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
            <h2 className="text-xl font-bold text-slate-900 mb-1">
              Send a Query / Request Quotation
            </h2>
            <p className="text-sm text-slate-500 mb-6">
              All queries are logged directly in our CRM for immediate tracking.
            </p>
            <ContactQueryForm options={options} defaultProduct={sp.product || ""} />
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
              <h3 className="text-lg font-bold text-slate-900">Business Contact Details</h3>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-900">{site?.companyName}</div>
                    <div>
                      {site?.address}, {site?.city}, {site?.state} - {site?.pincode}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-5 w-5 text-blue-600 shrink-0" />
                  <div>
                    <a href={`tel:${site?.phone}`} className="font-medium text-slate-900 hover:underline">
                      {site?.phone}
                    </a>
                    {site?.altPhone && <span className="text-slate-500"> / {site.altPhone}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-blue-600 shrink-0" />
                  <a href={`mailto:${site?.email}`} className="font-medium text-slate-900 hover:underline">
                    {site?.email}
                  </a>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-blue-600 shrink-0" />
                  <span>Mon – Sat: 9:30 AM – 7:00 PM IST (24x7 AMC Emergency)</span>
                </div>
              </div>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="h-5 w-5" /> Chat Directly on WhatsApp
              </a>
            </div>

            {site?.googleMapsEmbedUrl && (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <iframe
                  title="ND Electronics Location"
                  src={site.googleMapsEmbedUrl}
                  className="h-64 w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
