import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { PERMISSIONS, DEFAULT_ROLES } from "../src/lib/permissions";
import {
  computeGstDocumentTotals,
  recordInvoiceAccounting,
  recordPaymentAccounting,
  recordExpenseAccounting,
} from "../src/lib/accounting";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding ND Electronics database...");

  // 1. Seed Permissions
  const permMap = new Map<string, string>();
  for (const p of PERMISSIONS) {
    const rec = await prisma.permission.upsert({
      where: { key: p.key },
      update: { module: p.module, name: p.name, description: p.description },
      create: p,
    });
    permMap.set(p.key, rec.id);
  }

  // 2. Seed Roles & RolePermissions
  const roleMap = new Map<string, string>();
  for (const r of DEFAULT_ROLES) {
    const role = await prisma.role.upsert({
      where: { slug: r.slug },
      update: { name: r.name, description: r.description, isSystem: r.isSystem },
      create: {
        name: r.name,
        slug: r.slug,
        description: r.description,
        isSystem: r.isSystem,
      },
    });
    roleMap.set(r.slug, role.id);

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    const rpData = r.permissions
      .map((k) => permMap.get(k))
      .filter((id): id is string => Boolean(id))
      .map((permissionId) => ({ roleId: role.id, permissionId }));

    if (rpData.length > 0) {
      await prisma.rolePermission.createMany({ data: rpData });
    }
  }

  // 3. Seed Users & Staff Profiles
  const adminHash = await bcrypt.hash("Admin@123456", 12);
  const staffHash = await bcrypt.hash("Staff@123456", 12);

  const superAdmin = await prisma.user.upsert({
    where: { email: "admin@ndelectronics.in" },
    update: { isSuperAdmin: true, isActive: true, roleId: roleMap.get("super-admin")! },
    create: {
      name: "Nitin Deshmukh",
      email: "admin@ndelectronics.in",
      passwordHash: adminHash,
      isSuperAdmin: true,
      isActive: true,
      roleId: roleMap.get("super-admin")!,
      staffProfile: {
        create: {
          employeeCode: "NDE-EMP-001",
          phone: "+919876543210",
          designation: "Managing Director & Owner",
          department: "Executive",
          joiningDate: new Date("2020-01-15"),
          responsibilities: "Overall business, finance, and operations leadership",
        },
      },
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: "manager@ndelectronics.in" },
    update: {},
    create: {
      name: "Priya Sharma",
      email: "manager@ndelectronics.in",
      passwordHash: staffHash,
      isSuperAdmin: false,
      isActive: true,
      roleId: roleMap.get("manager")!,
      staffProfile: {
        create: {
          employeeCode: "NDE-EMP-002",
          phone: "+919822011223",
          designation: "Operations Manager",
          department: "Operations",
          joiningDate: new Date("2022-04-01"),
          responsibilities: "Lead supervision, enterprise sales, and team scheduling",
          monthlyTarget: 500000,
        },
      },
    },
  });

  const salesUser = await prisma.user.upsert({
    where: { email: "sales@ndelectronics.in" },
    update: {},
    create: {
      name: "Rahul Verma",
      email: "sales@ndelectronics.in",
      passwordHash: staffHash,
      isSuperAdmin: false,
      isActive: true,
      roleId: roleMap.get("sales-staff")!,
      staffProfile: {
        create: {
          employeeCode: "NDE-EMP-003",
          phone: "+919811223344",
          designation: "Senior Sales Executive",
          department: "Sales",
          joiningDate: new Date("2023-06-10"),
          responsibilities: "B2B/B2C quotes, CCTV & UPS proposals, lead follow-ups",
          monthlyTarget: 250000,
        },
      },
    },
  });

  const serviceUser = await prisma.user.upsert({
    where: { email: "service@ndelectronics.in" },
    update: {},
    create: {
      name: "Amit Patel",
      email: "service@ndelectronics.in",
      passwordHash: staffHash,
      isSuperAdmin: false,
      isActive: true,
      roleId: roleMap.get("service-staff")!,
      staffProfile: {
        create: {
          employeeCode: "NDE-EMP-004",
          phone: "+919765432109",
          designation: "Lead Field & Service Engineer",
          department: "Technical Service",
          joiningDate: new Date("2023-09-01"),
          responsibilities: "On-site installations, inverter servicing, and AMC checks",
        },
      },
    },
  });

  // 4. Business, Invoice & Tax Settings
  await prisma.businessSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      companyName: "ND Electronics",
      tagline: "Smart Electronics, Power Systems & Industrial Automation",
      phone: "+91 98765 43210",
      altPhone: "+91 80 4123 7890",
      email: "contact@ndelectronics.in",
      website: "https://ndelectronics.in",
      address: "Plot 42, Peenya Electronics Complex, Phase II",
      city: "Bengaluru",
      state: "Karnataka",
      stateCode: "29",
      pincode: "560058",
      gstin: "29AABCN1234F1Z5",
      pan: "AABCN1234F",
      whatsappNumber: "919876543210",
      googleMapsLink: "https://maps.google.com/?q=Peenya+Industrial+Area+Bengaluru",
      googleMapsEmbedUrl:
        "https://www.google.com/maps?q=Peenya+Industrial+Area+Bengaluru&output=embed",
      primaryColor: "#0f172a",
      secondaryColor: "#1e293b",
      accentColor: "#2563eb",
      headerConfig: {
        showTopBar: true,
        announcementText: "ISO 9001:2015 Certified | Same-Day Dispatch & On-Site AMC Support",
        ctaLabel: "Request Quote",
        ctaHref: "/contact",
        navLinks: [
          { label: "Home", href: "/" },
          { label: "About", href: "/about" },
          { label: "Blog", href: "/blog" },
          { label: "Contact", href: "/contact" },
        ],
      },
      footerConfig: {
        description:
          "Trusted partner for industrial power electronics, solar inverters, smart CCTV surveillance, voltage stabilizers, and turnkey AMC maintenance across India.",
        copyrightText: "© 2026 ND Electronics. All rights reserved.",
        quickLinks: [
          { label: "About Us", href: "/about" },
          { label: "Knowledge Blog", href: "/blog" },
          { label: "Get a Quote", href: "/contact" },
          { label: "Staff Portal", href: "/staff/login" },
        ],
      },
      socialLinks: {
        facebook: "https://facebook.com/ndelectronics",
        instagram: "https://instagram.com/ndelectronics",
        linkedin: "https://linkedin.com/company/ndelectronics",
        youtube: "https://youtube.com/@ndelectronics",
      },
      seoDefaults: {
        metaTitle: "ND Electronics — Industrial Power, Automation & Smart Systems",
        metaDescription:
          "Leading provider of online UPS, solar inverters, servo stabilizers, CCTV surveillance, and electronic repair & AMC services.",
      },
      dashboardWidgets: {
        showRevenueChart: true,
        showLeadFunnel: true,
        showExpenseBreakdown: true,
        showStaffLeaderboard: true,
      },
    },
  });

  await prisma.invoiceSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      invoicePrefix: "NDE-INV-",
      quotationPrefix: "NDE-QT-",
      proformaPrefix: "NDE-PI-",
      creditNotePrefix: "NDE-CN-",
      receiptPrefix: "NDE-RCP-",
      nextInvoiceNumber: 1004,
      nextQuotationNumber: 1003,
      nextProformaNumber: 1001,
      nextCreditNoteNumber: 1001,
      nextReceiptNumber: 1003,
      defaultPaymentTerms: "Payment due within 15 days. Interest @18% p.a. applicable on overdue bills.",
      defaultNotes: "All goods carry standard OEM & ND Electronics service warranty.",
      bankName: "HDFC Bank",
      bankAccountNumber: "50200012345678",
      bankIfsc: "HDFC0001234",
      bankBranch: "Peenya Industrial Estate, Bengaluru",
      upiId: "ndelectronics@hdfcbank",
    },
  });

  const taxSlabs = [
    { name: "GST 0% (Exempt)", rate: 0, cgstRate: 0, sgstRate: 0, igstRate: 0, isDefault: false },
    { name: "GST 5%", rate: 5, cgstRate: 2.5, sgstRate: 2.5, igstRate: 5, isDefault: false },
    { name: "GST 12%", rate: 12, cgstRate: 6, sgstRate: 6, igstRate: 12, isDefault: false },
    { name: "GST 18%", rate: 18, cgstRate: 9, sgstRate: 9, igstRate: 18, isDefault: true },
    { name: "GST 28%", rate: 28, cgstRate: 14, sgstRate: 14, igstRate: 28, isDefault: false },
  ];
  for (const t of taxSlabs) {
    await prisma.taxSetting.upsert({
      where: { name: t.name },
      update: {},
      create: t,
    });
  }

  // 5. Chart of Accounts
  const accountSeeds = [
    { code: "1001", name: "Cash in Hand", type: "ASSET" as const, subType: "CASH", isSystem: true },
    { code: "1002", name: "Business Bank Account", type: "ASSET" as const, subType: "BANK", isSystem: true },
    { code: "1100", name: "Accounts Receivable (Debtors)", type: "ASSET" as const, subType: "RECEIVABLE", isSystem: true },
    { code: "2100", name: "Output GST Payable", type: "LIABILITY" as const, subType: "TAX", isSystem: true },
    { code: "4001", name: "Sales & Service Revenue", type: "INCOME" as const, subType: "SALES", isSystem: true },
    { code: "4002", name: "Other Business Income", type: "INCOME" as const, subType: "OTHER_INCOME", isSystem: true },
    { code: "5001", name: "Operating Expenses", type: "EXPENSE" as const, subType: "OPERATING_EXPENSE", isSystem: true },
  ];
  for (const acc of accountSeeds) {
    await prisma.account.upsert({
      where: { code: acc.code },
      update: {},
      create: acc,
    });
  }

  // 6. Products & Services
  const productsData = [
    {
      sku: "NDE-UPS-5KVA",
      name: "ND ProOnline 5kVA Double-Conversion UPS",
      category: "Power Backup",
      description: "True online pure sine-wave UPS with IGBT rectifier and LCD telemetry.",
      hsnCode: "85044090",
      unit: "UNIT",
      price: 42500,
      costPrice: 34000,
      taxRate: 18,
      stockQty: 14,
      warrantyMonths: 24,
      isFeatured: true,
    },
    {
      sku: "NDE-SOL-10KW",
      name: "ND Hybrid Solar Inverter 10kW 3-Phase",
      category: "Solar Energy",
      description: "MPPT grid-tie + battery hybrid inverter with Wi-Fi monitoring app.",
      hsnCode: "85044010",
      unit: "UNIT",
      price: 88000,
      costPrice: 71000,
      taxRate: 12,
      stockQty: 8,
      warrantyMonths: 60,
      isFeatured: true,
    },
    {
      sku: "NDE-CCTV-8CH",
      name: "4K AI Dome CCTV 8-Channel NVR Kit",
      category: "Surveillance & Security",
      description: "8x 4K PoE IP cameras with night vision, smart motion alerts & 4TB NVR.",
      hsnCode: "85258090",
      unit: "KIT",
      price: 29500,
      costPrice: 22000,
      taxRate: 18,
      stockQty: 22,
      warrantyMonths: 24,
      isFeatured: true,
    },
    {
      sku: "NDE-STAB-25KVA",
      name: "Servo Voltage Stabilizer 25kVA Air-Cooled",
      category: "Voltage Protection",
      description: "Microprocessor-controlled 3-phase stabilizer for CNC & medical equipment.",
      hsnCode: "90328910",
      unit: "UNIT",
      price: 54000,
      costPrice: 43000,
      taxRate: 18,
      stockQty: 6,
      warrantyMonths: 36,
      isFeatured: true,
    },
  ];
  const productMap = new Map<string, string>();
  for (const p of productsData) {
    const prod = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: p,
    });
    productMap.set(p.sku, prod.id);
  }

  const servicesData = [
    {
      code: "SRV-AMC-IND",
      name: "Annual Maintenance Contract (AMC) - Commercial Power",
      category: "AMC & Maintenance",
      description: "Quarterly preventive maintenance, load balancing, and 4-hour breakdown SLA.",
      sacCode: "998719",
      basePrice: 18000,
      taxRate: 18,
      warrantyMonths: 12,
      estimatedTime: "12 Months",
      isFeatured: true,
    },
    {
      code: "SRV-INST-CCTV",
      name: "Enterprise CCTV & Access Control Installation",
      category: "Installation",
      description: "Structured cabling, NVR rack setup, mobile viewing configuration & training.",
      sacCode: "995461",
      basePrice: 8500,
      taxRate: 18,
      warrantyMonths: 6,
      estimatedTime: "1-2 Days",
      isFeatured: true,
    },
    {
      code: "SRV-PCB-REP",
      name: "Industrial Inverter & PCB Component-Level Repair",
      category: "Repair & Diagnostics",
      description: "Precision oscilloscope diagnostics, IGBT/MOSFET replacement & burn-in testing.",
      sacCode: "998717",
      basePrice: 3500,
      taxRate: 18,
      warrantyMonths: 3,
      estimatedTime: "24-48 Hours",
      isFeatured: true,
    },
  ];
  const serviceMap = new Map<string, string>();
  for (const s of servicesData) {
    const srv = await prisma.service.upsert({
      where: { code: s.code },
      update: {},
      create: s,
    });
    serviceMap.set(s.code, srv.id);
  }

  // 7. CMS Pages, Sections, Testimonials, FAQs, Blog
  const existingTestimonials = await prisma.testimonial.count();
  if (existingTestimonials === 0) {
    await prisma.testimonial.createMany({
      data: [
        {
          customerName: "Rajesh Kulkarni",
          roleOrCompany: "Plant Head, Apex Precision Tools",
          rating: 5,
          content:
            "ND Electronics stabilized our CNC floor power with two 25kVA servo stabilizers. Zero downtime in 18 months and prompt AMC visits.",
          sortOrder: 1,
          isFeatured: true,
          isVisible: true,
        },
        {
          customerName: "Dr. Meenakshi Iyer",
          roleOrCompany: "Director, Sunrise Diagnostics",
          rating: 5,
          content:
            "Their 5kVA Online UPS and instant battery health monitoring saved our lab equipment during multiple grid fluctuations.",
          sortOrder: 2,
          isFeatured: true,
          isVisible: true,
        },
        {
          customerName: "Vikram Malhotra",
          roleOrCompany: "Operations Lead, Metro Logistics Park",
          rating: 5,
          content:
            "Cleanest 32-camera AI CCTV deployment we have ever commissioned. Transparent GST billing and responsive field engineers.",
          sortOrder: 3,
          isFeatured: true,
          isVisible: true,
        },
      ],
    });
  }

  const existingFaqs = await prisma.fAQ.count();
  if (existingFaqs === 0) {
    await prisma.fAQ.createMany({
      data: [
        {
          question: "Do you provide GST tax invoices for B2B purchases?",
          answer:
            "Yes, every purchase and service includes a compliant Indian GST invoice with HSN/SAC codes and CGST/SGST or IGST breakdown.",
          category: "Billing",
          sortOrder: 1,
        },
        {
          question: "What is your response time for on-site AMC breakdowns?",
          answer:
            "For Bengaluru and surrounding industrial zones, our SLA guarantees engineer dispatch within 4 business hours.",
          category: "Service",
          sortOrder: 2,
        },
        {
          question: "Can we request a custom load audit before buying a UPS or Solar Inverter?",
          answer:
            "Absolutely. Submit a query on our Contact page and an engineer will conduct a site load assessment and send a tailored quotation.",
          category: "Sales",
          sortOrder: 3,
        },
      ],
    });
  }

  // CMS Pages
  const homePage = await prisma.websitePage.upsert({
    where: { slug: "home" },
    update: {},
    create: {
      title: "Home",
      slug: "home",
      isSystem: true,
      status: "PUBLISHED",
      metaTitle: "ND Electronics — Industrial Power, Solar & Smart Security Systems",
      metaDescription:
        "Precision electronics, online UPS, solar hybrid inverters, servo stabilizers, AI CCTV surveillance, and certified AMC services.",
      publishedAt: new Date(),
      updatedById: superAdmin.id,
      sections: {
        create: [
          {
            type: "HERO",
            title: "Precision Electronics & Reliable Power for Modern Businesses",
            subtitle:
              "From industrial Online UPS and hybrid solar systems to AI-powered CCTV surveillance and rapid component-level servicing — ND Electronics powers 1,200+ enterprises across India.",
            sortOrder: 0,
            isVisible: true,
            styles: { bgColor: "#0f172a", textColor: "#ffffff", accentColor: "#2563eb" },
            content: {
              badge: "ISO 9001:2015 Certified Electronics Partner",
              primaryCtaText: "Request Free Site Audit",
              primaryCtaUrl: "/contact",
              secondaryCtaText: "Explore Our Story",
              secondaryCtaUrl: "/about",
              imageUrl:
                "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80",
              highlights: [
                "24x7 Breakdown SLA",
                "100% GST Compliant Billing",
                "OEM Certified Engineers",
              ],
            },
          },
          {
            type: "ABOUT",
            title: "Engineered for Uptime. Backed by Experience.",
            subtitle:
              "Since 2014, ND Electronics has bridged rugged hardware engineering with responsive after-sales care for factories, hospitals, offices, and smart homes.",
            sortOrder: 1,
            isVisible: true,
            styles: { bgColor: "#ffffff", textColor: "#0f172a", accentColor: "#2563eb" },
            content: {
              paragraphs: [
                "Power instability and security blind spots cost businesses lakhs in downtime. We design, supply, install, and maintain turnkey electronics infrastructure tailored to Indian grid conditions.",
                "With our in-house R&D repair lab and dedicated field engineers, every system we deliver is backed by rapid diagnostics and genuine spares.",
              ],
              ctaText: "Read About ND Electronics",
              ctaUrl: "/about",
              stats: [
                { label: "Installations Completed", value: "1,250+" },
                { label: "Enterprise AMC Clients", value: "340+" },
                { label: "Avg. SLA Response", value: "< 4 hrs" },
                { label: "Years of Excellence", value: "12+" },
              ],
            },
          },
          {
            type: "PRODUCTS",
            title: "Featured Products & Hardware Systems",
            subtitle: "Industrial-grade equipment tested for peak efficiency and longevity.",
            sortOrder: 2,
            isVisible: true,
            styles: { bgColor: "#f8fafc", textColor: "#0f172a", accentColor: "#2563eb" },
            content: {
              showDatabaseProducts: true,
              ctaText: "Request Product Quote",
              ctaUrl: "/contact",
            },
          },
          {
            type: "SERVICES",
            title: "End-to-End Engineering & AMC Services",
            subtitle: "Installation, preventive maintenance, and component-level PCB repair under one roof.",
            sortOrder: 3,
            isVisible: true,
            styles: { bgColor: "#ffffff", textColor: "#0f172a", accentColor: "#2563eb" },
            content: {
              showDatabaseServices: true,
            },
          },
          {
            type: "WHY_CHOOSE_US",
            title: "Why Businesses Trust ND Electronics",
            subtitle: "Transparent pricing, genuine spares, and digital-first service tracking.",
            sortOrder: 4,
            isVisible: true,
            styles: { bgColor: "#0f172a", textColor: "#ffffff", accentColor: "#3b82f6" },
            content: {
              items: [
                {
                  title: "Load-Matched Engineering",
                  description: "Every UPS, stabilizer, and solar array is sized after real harmonic and surge load audits.",
                  icon: "Cpu",
                },
                {
                  title: "Rapid Field Dispatch",
                  description: "GPS-tracked service technicians equipped with critical spares for first-visit resolution.",
                  icon: "Zap",
                },
                {
                  title: "Transparent GST & Warranty",
                  description: "Digital GST invoices, serial-number warranty tracking, and automated AMC reminders.",
                  icon: "ShieldCheck",
                },
                {
                  title: "In-House Chip-Level Lab",
                  description: "Save up to 60% over full-board replacements with our oscilloscope repair facility.",
                  icon: "Wrench",
                },
              ],
            },
          },
          {
            type: "TESTIMONIALS",
            title: "What Our Clients Say",
            subtitle: "Long-term partnerships built on reliability.",
            sortOrder: 5,
            isVisible: true,
            styles: { bgColor: "#f8fafc", textColor: "#0f172a", accentColor: "#2563eb" },
            content: { showDatabaseTestimonials: true },
          },
          {
            type: "BLOG_PREVIEW",
            title: "Latest Technical Guides & News",
            subtitle: "Practical insights on power protection, solar ROI, and security design.",
            sortOrder: 6,
            isVisible: true,
            styles: { bgColor: "#ffffff", textColor: "#0f172a", accentColor: "#2563eb" },
            content: { limit: 3 },
          },
          {
            type: "FAQ",
            title: "Frequently Asked Questions",
            subtitle: "Quick answers on billing, installation timelines, and warranty coverage.",
            sortOrder: 7,
            isVisible: true,
            styles: { bgColor: "#f8fafc", textColor: "#0f172a", accentColor: "#2563eb" },
            content: { showDatabaseFaqs: true },
          },
          {
            type: "CONTACT_CTA",
            title: "Ready to Upgrade Your Power or Security Infrastructure?",
            subtitle: "Talk to an ND Electronics engineer today for a tailored quotation.",
            sortOrder: 8,
            isVisible: true,
            styles: { bgColor: "#2563eb", textColor: "#ffffff", accentColor: "#ffffff" },
            content: {
              primaryCtaText: "Submit Query Online",
              primaryCtaUrl: "/contact",
              secondaryCtaText: "Chat on WhatsApp",
            },
          },
        ],
      },
    },
  });

  await prisma.websitePage.upsert({
    where: { slug: "about" },
    update: {},
    create: {
      title: "About Us",
      slug: "about",
      isSystem: true,
      status: "PUBLISHED",
      metaTitle: "About ND Electronics — Our Story, Mission & Engineering Team",
      metaDescription:
        "Learn about ND Electronics, our 12+ year journey, leadership team, certifications, and mission to deliver zero-downtime electronics infrastructure.",
      publishedAt: new Date(),
      updatedById: superAdmin.id,
      sections: {
        create: [
          {
            type: "HERO",
            title: "Building Resilient Electronics Infrastructure Since 2014",
            subtitle:
              "Headquartered in Bengaluru's Peenya Electronics Complex, ND Electronics empowers factories, clinics, and commercial spaces with dependable power and automation.",
            sortOrder: 0,
            isVisible: true,
            styles: { bgColor: "#0f172a", textColor: "#ffffff", accentColor: "#2563eb" },
            content: {
              badge: "About ND Electronics",
              primaryCtaText: "Contact Our Team",
              primaryCtaUrl: "/contact",
              imageUrl:
                "https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?auto=format&fit=crop&w=1200&q=80",
            },
          },
          {
            type: "ABOUT",
            title: "Our Story, Mission & Vision",
            subtitle: "Started as a specialized power-electronics repair lab, grown into a full-spectrum solutions provider.",
            sortOrder: 1,
            isVisible: true,
            styles: { bgColor: "#ffffff", textColor: "#0f172a", accentColor: "#2563eb" },
            content: {
              paragraphs: [
                "ND Electronics began with a simple conviction: industrial buyers deserve honest technical guidance and rapid after-sales accountability, not just box-pushing.",
                "Our Mission: Deliver energy-efficient power backup, solar, and security systems backed by measurable uptime SLAs.",
                "Our Vision: Become South India's most trusted single-window electronics engineering and lifecycle service partner.",
              ],
              stats: [
                { label: "Years Active", value: "12+" },
                { label: "Certified Technicians", value: "28" },
                { label: "Cities Served", value: "18+" },
                { label: "Customer Retention", value: "96%" },
              ],
            },
          },
          {
            type: "TEAM",
            title: "Leadership & Engineering Team",
            subtitle: "Experienced specialists dedicated to precision and customer success.",
            sortOrder: 2,
            isVisible: true,
            styles: { bgColor: "#f8fafc", textColor: "#0f172a", accentColor: "#2563eb" },
            content: {
              members: [
                {
                  name: "Nitin Deshmukh",
                  role: "Founder & Managing Director",
                  bio: "18+ years in industrial power electronics and switchgear design.",
                },
                {
                  name: "Priya Sharma",
                  role: "Head of Operations & Enterprise CRM",
                  bio: "Leads turnkey project delivery, AMC contracts, and quality systems.",
                },
                {
                  name: "Amit Patel",
                  role: "Chief Field Service Engineer",
                  bio: "Specialist in 3-phase UPS harmonics, hybrid solar commissioning, and PCB diagnostics.",
                },
              ],
            },
          },
          {
            type: "ACHIEVEMENTS",
            title: "Milestones & Accreditations",
            subtitle: "Recognized for safety, engineering quality, and customer satisfaction.",
            sortOrder: 3,
            isVisible: true,
            styles: { bgColor: "#ffffff", textColor: "#0f172a", accentColor: "#2563eb" },
            content: {
              items: [
                { title: "ISO 9001:2015 Quality Certified", year: "2019", detail: "Audited quality management for assembly & service." },
                { title: "1,000+ Commercial Installations", year: "2023", detail: "Crossed 1,000 active UPS, solar, and CCTV deployments." },
                { title: "Authorized Tier-1 Partner", year: "2025", detail: "Recognized regional excellence award for zero-downtime AMC." },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.websitePage.upsert({
    where: { slug: "contact" },
    update: {},
    create: {
      title: "Contact & Query",
      slug: "contact",
      isSystem: true,
      status: "PUBLISHED",
      metaTitle: "Contact ND Electronics — Request a Quote or Service Support",
      metaDescription:
        "Reach ND Electronics for product pricing, site load audits, CCTV installations, or AMC support. Instant query tracking ID generated.",
      publishedAt: new Date(),
      updatedById: superAdmin.id,
      sections: {
        create: [
          {
            type: "HERO",
            title: "Get in Touch with ND Electronics",
            subtitle:
              "Submit your requirement or service ticket below. You will receive a unique Query ID immediately and our team will respond within 2 business hours.",
            sortOrder: 0,
            isVisible: true,
            styles: { bgColor: "#0f172a", textColor: "#ffffff", accentColor: "#2563eb" },
            content: { badge: "Sales & Technical Support" },
          },
        ],
      },
    },
  });

  // Initial revision for Home
  const revCount = await prisma.pageRevision.count({ where: { pageId: homePage.id } });
  if (revCount === 0) {
    const homeWithSections = await prisma.websitePage.findUnique({
      where: { id: homePage.id },
      include: { sections: { orderBy: { sortOrder: "asc" } } },
    });
    if (homeWithSections) {
      await prisma.pageRevision.create({
        data: {
          pageId: homePage.id,
          version: 1,
          label: "Initial Published Version",
          snapshot: homeWithSections as unknown as object,
          createdById: superAdmin.id,
        },
      });
    }
  }

  // Blog Categories & Posts
  const powerCat = await prisma.blogCategory.upsert({
    where: { slug: "power-backup" },
    update: {},
    create: {
      name: "Power & UPS",
      slug: "power-backup",
      description: "Guides on UPS sizing, servo stabilizers, and power quality.",
    },
  });
  const securityCat = await prisma.blogCategory.upsert({
    where: { slug: "security-cctv" },
    update: {},
    create: {
      name: "Security & CCTV",
      slug: "security-cctv",
      description: "IP surveillance, NVR storage planning, and access control.",
    },
  });

  await prisma.blogPost.upsert({
    where: { slug: "how-to-size-online-ups-for-cnc-and-labs" },
    update: {},
    create: {
      title: "How to Size an Online UPS for CNC Machines and Diagnostic Labs",
      slug: "how-to-size-online-ups-for-cnc-and-labs",
      excerpt:
        "Learn how inrush current, power factor, and battery autonomy determine the right kVA rating for sensitive industrial loads.",
      content: `Choosing the wrong UPS rating can lead to nuisance tripping or premature battery failure.\n\n1. Measure peak starting (inrush) current, not just nameplate kW.\n2. Factor in power factor (0.8 to 0.9 for modern double-conversion IGBT UPS).\n3. Keep at least 25% headroom for future equipment expansion.\n4. Pair sensitive servo drives with an isolation transformer when neutral-to-earth voltage exceeds 2V.\n\nNeed help calculating your exact load? Request a complimentary on-site power audit from ND Electronics.`,
      coverImage:
        "https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=1000&q=80",
      categoryId: powerCat.id,
      authorId: superAdmin.id,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 86400_000 * 5),
      metaTitle: "How to Size an Online UPS for CNC and Labs | ND Electronics",
      metaDescription: "Step-by-step guide to sizing Online UPS capacity and battery backup.",
      tags: ["UPS", "Power Quality", "Industrial"],
    },
  });

  await prisma.blogPost.upsert({
    where: { slug: "4k-ai-cctv-storage-and-poe-design-checklist" },
    update: {},
    create: {
      title: "4K AI CCTV: Storage Planning & PoE Switch Design Checklist",
      slug: "4k-ai-cctv-storage-and-poe-design-checklist",
      excerpt:
        "Avoid packet loss and short retention windows with proper H.265+ bitrate budgeting and PoE power budgets.",
      content: `Modern 4K IP cameras with edge AI analytics deliver crisp evidence—provided your network and NVR are sized properly.\n\n- Always verify total PoE wattage budget (802.3af/at) with 20% margin.\n- Use H.265+ smart codec to cut storage usage by up to 50%.\n- Separate CCTV VLANs from corporate office Wi-Fi.\n- Protect NVR racks with a dedicated 1kVA UPS so power cuts don't blind your cameras.`,
      coverImage:
        "https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=1000&q=80",
      categoryId: securityCat.id,
      authorId: managerUser.id,
      status: "PUBLISHED",
      publishedAt: new Date(Date.now() - 86400_000 * 2),
      metaTitle: "4K AI CCTV Storage & PoE Design Checklist | ND Electronics",
      metaDescription: "Checklist for reliable commercial CCTV deployments.",
      tags: ["CCTV", "Surveillance", "PoE"],
    },
  });

  // 8. Customers
  const cust1 = await prisma.customer.upsert({
    where: { phone: "+919845011223" },
    update: {},
    create: {
      customerCode: "CUST-1001",
      name: "Apex Precision Tools Pvt Ltd",
      phone: "+919845011223",
      email: "accounts@apexprecision.in",
      companyName: "Apex Precision Tools Pvt Ltd",
      address: "Plot 18, Bommasandra Industrial Area",
      city: "Bengaluru",
      state: "Karnataka",
      stateCode: "29",
      pincode: "560099",
      gstin: "29AABCA4567D1Z2",
      openingBalance: 0,
      notes: "Priority AMC client with 2 CNC bays.",
    },
  });

  const cust2 = await prisma.customer.upsert({
    where: { phone: "+919820044556" },
    update: {},
    create: {
      customerCode: "CUST-1002",
      name: "Sunrise Diagnostics & Imaging",
      phone: "+919820044556",
      email: "admin@sunrisediagnostics.in",
      companyName: "Sunrise Diagnostics",
      address: "45 MG Road, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      stateCode: "29",
      pincode: "560038",
      gstin: "29AABCS7890K1Z9",
      openingBalance: 0,
    },
  });

  const cust3 = await prisma.customer.upsert({
    where: { phone: "+919898077889" },
    update: {},
    create: {
      customerCode: "CUST-1003",
      name: "Metro Logistics Park (Pune)",
      phone: "+919898077889",
      email: "ops@metrologistics.in",
      companyName: "Metro Logistics LLP",
      address: "Chakan MIDC Phase II",
      city: "Pune",
      state: "Maharashtra",
      stateCode: "27",
      pincode: "410501",
      gstin: "27AABCM1122G1Z1",
      openingBalance: 0,
    },
  });

  // 9. Leads & Lead Activities & Tasks
  const leadCount = await prisma.lead.count();
  if (leadCount === 0) {
    const lead1 = await prisma.lead.create({
      data: {
        leadCode: "NDE-Q-1001",
        customerName: "Kiran Automation Works",
        phone: "+919900112233",
        email: "kiran@kiranauto.in",
        city: "Bengaluru",
        subject: "Need 2x 25kVA Servo Stabilizers",
        queryDetails: "Looking for 2 units of 25kVA air-cooled servo stabilizer with installation.",
        productInterest: "Servo Voltage Stabilizer 25kVA Air-Cooled",
        source: "WEBSITE",
        priority: "HIGH",
        status: "QUOTATION_SENT",
        followUpDate: new Date(Date.now() + 86400_000),
        estimatedValue: 118000,
        assignedToId: salesUser.id,
        createdById: superAdmin.id,
      },
    });
    await prisma.leadActivity.create({
      data: {
        leadId: lead1.id,
        userId: salesUser.id,
        type: "QUOTATION",
        title: "Quotation NDE-QT-1001 sent",
        description: "Shared GST quotation for 2x 25kVA Stabilizers via WhatsApp and Email.",
      },
    });

    const lead2 = await prisma.lead.create({
      data: {
        leadCode: "NDE-Q-1002",
        customerName: "Greenfield Cold Storage",
        phone: "+919880556677",
        email: "facility@greenfieldcold.in",
        city: "Hosur",
        subject: "10kW Hybrid Solar Inquiry",
        queryDetails: "Want load audit for 10kW hybrid solar inverter for warehouse office.",
        productInterest: "ND Hybrid Solar Inverter 10kW 3-Phase",
        source: "WHATSAPP",
        priority: "URGENT",
        status: "FOLLOW_UP_REQUIRED",
        followUpDate: new Date(),
        estimatedValue: 98560,
        assignedToId: salesUser.id,
        createdById: managerUser.id,
      },
    });

    await prisma.lead.create({
      data: {
        leadCode: "NDE-Q-1003",
        customerName: "Sri Lakshmi Hospital",
        phone: "+919740223311",
        email: "biomedical@srilakshmihospital.org",
        city: "Mysuru",
        subject: "5kVA UPS Battery Replacement & Servicing",
        queryDetails: "Existing 5kVA UPS showing DC bus alarm during changeover.",
        productInterest: "Industrial Inverter & PCB Component-Level Repair",
        source: "PHONE",
        priority: "HIGH",
        status: "IN_PROGRESS",
        followUpDate: new Date(Date.now() + 86400_000 * 2),
        estimatedValue: 14500,
        assignedToId: serviceUser.id,
        createdById: managerUser.id,
      },
    });

    await prisma.lead.create({
      data: {
        leadCode: "NDE-Q-1004",
        customerName: "TechPark Co-Working Hub",
        phone: "+919611889900",
        email: "admin@techparkhub.in",
        city: "Bengaluru",
        subject: "16-Camera 4K CCTV Setup",
        queryDetails: "New 2-floor co-working office needs 4K CCTV with 30-day NVR retention.",
        productInterest: "4K AI Dome CCTV 8-Channel NVR Kit",
        source: "WEBSITE",
        priority: "MEDIUM",
        status: "NEW",
        estimatedValue: 68000,
        assignedToId: managerUser.id,
      },
    });

    // Tasks
    await prisma.task.create({
      data: {
        title: "Follow up with Greenfield Cold Storage on site audit",
        description: "Confirm tomorrow 11 AM visit for solar load assessment.",
        status: "TODO",
        priority: "HIGH",
        dueDate: new Date(),
        leadId: lead2.id,
        createdById: managerUser.id,
        assignments: { create: [{ userId: salesUser.id }] },
      },
    });

    await prisma.task.create({
      data: {
        title: "Inspect Sri Lakshmi Hospital 5kVA UPS DC bus",
        description: "Carry IGBT spares and Fluke analyzer.",
        status: "IN_PROGRESS",
        priority: "URGENT",
        dueDate: new Date(Date.now() + 86400_000),
        createdById: managerUser.id,
        assignments: { create: [{ userId: serviceUser.id }] },
      },
    });
  }

  // 10. Invoices, Payments, Accounting & Expenses (Real Double-Entry)
  const existingInvoices = await prisma.invoice.count();
  if (existingInvoices === 0) {
    // Quotation 1
    const qTotals = computeGstDocumentTotals(
      [
        {
          productId: productMap.get("NDE-STAB-25KVA")!,
          name: "Servo Voltage Stabilizer 25kVA Air-Cooled",
          hsnSac: "90328910",
          quantity: 2,
          unit: "UNIT",
          rate: 54000,
          discountPercent: 5,
          taxRate: 18,
        },
      ],
      false
    );
    await prisma.quotation.create({
      data: {
        quotationNumber: "NDE-QT-1001",
        status: "SENT",
        issueDate: new Date(Date.now() - 86400_000 * 3),
        validUntil: new Date(Date.now() + 86400_000 * 12),
        customerId: cust1.id,
        createdById: salesUser.id,
        placeOfSupply: "29-Karnataka",
        isInterState: false,
        subtotal: qTotals.subtotal,
        discountAmount: qTotals.discountAmount,
        taxableAmount: qTotals.taxableAmount,
        cgstAmount: qTotals.cgstAmount,
        sgstAmount: qTotals.sgstAmount,
        igstAmount: qTotals.igstAmount,
        totalAmount: qTotals.grandTotal,
        terms: "50% advance, 50% on delivery.",
        items: {
          create: qTotals.items.map((it) => ({
            productId: it.productId ?? null,
            name: it.name,
            hsnSac: it.hsnSac ?? null,
            quantity: it.quantity,
            unit: it.unit,
            rate: it.rate,
            discountPercent: it.discountPercent,
            taxRate: it.taxRate,
            taxableAmount: it.taxableAmount,
            cgstAmount: it.cgstAmount,
            sgstAmount: it.sgstAmount,
            igstAmount: it.igstAmount,
            totalAmount: it.totalAmount,
          })),
        },
      },
    });

    // Invoice 1 (Paid - Intra-state CGST+SGST)
    const inv1Totals = computeGstDocumentTotals(
      [
        {
          productId: productMap.get("NDE-UPS-5KVA")!,
          name: "ND ProOnline 5kVA Double-Conversion UPS",
          hsnSac: "85044090",
          quantity: 2,
          unit: "UNIT",
          rate: 42500,
          discountPercent: 0,
          taxRate: 18,
        },
        {
          serviceId: serviceMap.get("SRV-AMC-IND")!,
          name: "Annual Maintenance Contract (AMC) - Commercial Power",
          hsnSac: "998719",
          quantity: 1,
          unit: "YR",
          rate: 18000,
          discountPercent: 0,
          taxRate: 18,
        },
      ],
      false
    );

    await prisma.$transaction(async (tx) => {
      const inv1 = await tx.invoice.create({
        data: {
          invoiceNumber: "NDE-INV-1001",
          docType: "TAX_INVOICE",
          status: "PAID",
          invoiceDate: new Date(Date.now() - 86400_000 * 14),
          dueDate: new Date(Date.now() - 86400_000 * 1),
          customerId: cust2.id,
          createdById: superAdmin.id,
          placeOfSupply: "29-Karnataka",
          customerStateCode: "29",
          businessStateCode: "29",
          isInterState: false,
          subtotal: inv1Totals.subtotal,
          discountAmount: inv1Totals.discountAmount,
          taxableAmount: inv1Totals.taxableAmount,
          cgstAmount: inv1Totals.cgstAmount,
          sgstAmount: inv1Totals.sgstAmount,
          igstAmount: inv1Totals.igstAmount,
          roundOff: inv1Totals.roundOff,
          grandTotal: inv1Totals.grandTotal,
          amountPaid: inv1Totals.grandTotal,
          balanceDue: 0,
          items: {
            create: inv1Totals.items.map((it) => ({
              productId: it.productId ?? null,
              serviceId: it.serviceId ?? null,
              name: it.name,
              hsnSac: it.hsnSac ?? null,
              quantity: it.quantity,
              unit: it.unit,
              rate: it.rate,
              discountPercent: it.discountPercent,
              taxRate: it.taxRate,
              taxableAmount: it.taxableAmount,
              cgstAmount: it.cgstAmount,
              sgstAmount: it.sgstAmount,
              igstAmount: it.igstAmount,
              totalAmount: it.totalAmount,
            })),
          },
        },
      });
      await recordInvoiceAccounting(tx, inv1, superAdmin.id);

      const p1 = await tx.payment.create({
        data: {
          receiptNumber: "NDE-RCP-1001",
          paymentDate: new Date(Date.now() - 86400_000 * 10),
          amount: inv1Totals.grandTotal,
          method: "BANK_TRANSFER",
          referenceNumber: "NEFT-HDFC-88912",
          status: "COMPLETED",
          customerId: cust2.id,
          invoiceId: inv1.id,
          recordedById: superAdmin.id,
          notes: "Full settlement via NEFT",
        },
      });
      await recordPaymentAccounting(tx, p1, superAdmin.id);

      // Invoice 2 (Partially Paid - Inter-state IGST)
      const inv2Totals = computeGstDocumentTotals(
        [
          {
            productId: productMap.get("NDE-CCTV-8CH")!,
            name: "4K AI Dome CCTV 8-Channel NVR Kit",
            hsnSac: "85258090",
            quantity: 3,
            unit: "KIT",
            rate: 29500,
            discountPercent: 0,
            taxRate: 18,
          },
          {
            serviceId: serviceMap.get("SRV-INST-CCTV")!,
            name: "Enterprise CCTV & Access Control Installation",
            hsnSac: "995461",
            quantity: 1,
            unit: "JOB",
            rate: 8500,
            discountPercent: 0,
            taxRate: 18,
          },
        ],
        true
      );
      const partialPaid = 60000;
      const inv2 = await tx.invoice.create({
        data: {
          invoiceNumber: "NDE-INV-1002",
          docType: "TAX_INVOICE",
          status: "PARTIALLY_PAID",
          invoiceDate: new Date(Date.now() - 86400_000 * 7),
          dueDate: new Date(Date.now() + 86400_000 * 8),
          customerId: cust3.id,
          createdById: managerUser.id,
          placeOfSupply: "27-Maharashtra",
          customerStateCode: "27",
          businessStateCode: "29",
          isInterState: true,
          subtotal: inv2Totals.subtotal,
          discountAmount: inv2Totals.discountAmount,
          taxableAmount: inv2Totals.taxableAmount,
          cgstAmount: inv2Totals.cgstAmount,
          sgstAmount: inv2Totals.sgstAmount,
          igstAmount: inv2Totals.igstAmount,
          roundOff: inv2Totals.roundOff,
          grandTotal: inv2Totals.grandTotal,
          amountPaid: partialPaid,
          balanceDue: inv2Totals.grandTotal - partialPaid,
          items: {
            create: inv2Totals.items.map((it) => ({
              productId: it.productId ?? null,
              serviceId: it.serviceId ?? null,
              name: it.name,
              hsnSac: it.hsnSac ?? null,
              quantity: it.quantity,
              unit: it.unit,
              rate: it.rate,
              discountPercent: it.discountPercent,
              taxRate: it.taxRate,
              taxableAmount: it.taxableAmount,
              cgstAmount: it.cgstAmount,
              sgstAmount: it.sgstAmount,
              igstAmount: it.igstAmount,
              totalAmount: it.totalAmount,
            })),
          },
        },
      });
      await recordInvoiceAccounting(tx, inv2, managerUser.id);

      const p2 = await tx.payment.create({
        data: {
          receiptNumber: "NDE-RCP-1002",
          paymentDate: new Date(Date.now() - 86400_000 * 6),
          amount: partialPaid,
          method: "UPI",
          referenceNumber: "UPI-432198765",
          status: "COMPLETED",
          customerId: cust3.id,
          invoiceId: inv2.id,
          recordedById: managerUser.id,
          notes: "Advance payment via UPI",
        },
      });
      await recordPaymentAccounting(tx, p2, managerUser.id);

      // Invoice 3 (Overdue - Apex Precision)
      const inv3Totals = computeGstDocumentTotals(
        [
          {
            productId: productMap.get("NDE-STAB-25KVA")!,
            name: "Servo Voltage Stabilizer 25kVA Air-Cooled",
            hsnSac: "90328910",
            quantity: 1,
            unit: "UNIT",
            rate: 54000,
            discountPercent: 0,
            taxRate: 18,
          },
        ],
        false
      );
      const inv3 = await tx.invoice.create({
        data: {
          invoiceNumber: "NDE-INV-1003",
          docType: "TAX_INVOICE",
          status: "OVERDUE",
          invoiceDate: new Date(Date.now() - 86400_000 * 25),
          dueDate: new Date(Date.now() - 86400_000 * 5),
          customerId: cust1.id,
          createdById: superAdmin.id,
          placeOfSupply: "29-Karnataka",
          customerStateCode: "29",
          businessStateCode: "29",
          isInterState: false,
          subtotal: inv3Totals.subtotal,
          discountAmount: inv3Totals.discountAmount,
          taxableAmount: inv3Totals.taxableAmount,
          cgstAmount: inv3Totals.cgstAmount,
          sgstAmount: inv3Totals.sgstAmount,
          igstAmount: inv3Totals.igstAmount,
          roundOff: inv3Totals.roundOff,
          grandTotal: inv3Totals.grandTotal,
          amountPaid: 0,
          balanceDue: inv3Totals.grandTotal,
          items: {
            create: inv3Totals.items.map((it) => ({
              productId: it.productId ?? null,
              name: it.name,
              hsnSac: it.hsnSac ?? null,
              quantity: it.quantity,
              unit: it.unit,
              rate: it.rate,
              discountPercent: it.discountPercent,
              taxRate: it.taxRate,
              taxableAmount: it.taxableAmount,
              cgstAmount: it.cgstAmount,
              sgstAmount: it.sgstAmount,
              igstAmount: it.igstAmount,
              totalAmount: it.totalAmount,
            })),
          },
        },
      });
      await recordInvoiceAccounting(tx, inv3, superAdmin.id);
    });
  }

  // 11. Expense Categories & Sample Expenses
  const expCats = [
    { name: "Components & Spares", color: "#2563eb", description: "IGBT, batteries, cables & PCB parts" },
    { name: "Rent & Utilities", color: "#7c3aed", description: "Workshop rent, electricity & internet" },
    { name: "Field Travel & Logistics", color: "#059669", description: "Technician travel & freight" },
    { name: "Staff Salaries", color: "#d97706", description: "Monthly payroll and incentives" },
  ];
  const catMap = new Map<string, string>();
  for (const c of expCats) {
    const rec = await prisma.expenseCategory.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    });
    catMap.set(c.name, rec.id);
  }

  const existingExpenses = await prisma.expense.count();
  if (existingExpenses === 0) {
    const vendor = await prisma.vendor.create({
      data: {
        name: "Bharath Semi-Conductors & Spares",
        phone: "+919844001122",
        email: "sales@bharathspares.in",
        gstin: "29AABCB1234E1Z7",
      },
    });

    await prisma.$transaction(async (tx) => {
      const e1 = await tx.expense.create({
        data: {
          expenseNumber: "EXP-1001",
          title: "IGBT Modules & Relay Stock Purchase",
          categoryId: catMap.get("Components & Spares")!,
          vendorId: vendor.id,
          amount: 24000,
          taxAmount: 4320,
          totalAmount: 28320,
          expenseDate: new Date(Date.now() - 86400_000 * 9),
          paymentMethod: "BANK_TRANSFER",
          referenceNumber: "IMPS-55412",
          createdById: superAdmin.id,
        },
      });
      await recordExpenseAccounting(tx, e1, superAdmin.id);

      const e2 = await tx.expense.create({
        data: {
          expenseNumber: "EXP-1002",
          title: "Peenya Workshop Monthly Rent",
          categoryId: catMap.get("Rent & Utilities")!,
          amount: 32000,
          taxAmount: 0,
          totalAmount: 32000,
          expenseDate: new Date(Date.now() - 86400_000 * 4),
          paymentMethod: "BANK_TRANSFER",
          isRecurring: true,
          recurrenceInterval: "MONTHLY",
          createdById: superAdmin.id,
        },
      });
      await recordExpenseAccounting(tx, e2, superAdmin.id);
    });
  }

  // 12. WhatsApp Templates & Reminder Rules & Notifications
  const tplDefs = [
    {
      name: "Payment Reminder",
      slug: "payment-reminder",
      channel: "WHATSAPP",
      eventTrigger: "PAYMENT_REMINDER",
      whatsappTemplateName: "nde_payment_reminder",
      templateBody:
        "Hello {{customer_name}}, this is a payment reminder from ND Electronics.\n\nYour invoice {{invoice_number}} has an outstanding balance of ₹{{amount}}.\n\nPlease complete your payment at your convenience.\n\nThank you!",
      variables: ["customer_name", "invoice_number", "amount"],
    },
    {
      name: "Query Confirmation",
      slug: "query-confirmation",
      channel: "WHATSAPP",
      eventTrigger: "LEAD_CREATED",
      whatsappTemplateName: "nde_query_confirmation",
      templateBody:
        "Hello {{customer_name}}, thank you for contacting ND Electronics! Your query ID is {{lead_code}}. Our engineer will reach out shortly.",
      variables: ["customer_name", "lead_code"],
    },
    {
      name: "Invoice Shared",
      slug: "invoice-shared",
      channel: "WHATSAPP",
      eventTrigger: "INVOICE_SENT",
      whatsappTemplateName: "nde_invoice_share",
      templateBody:
        "Hello {{customer_name}}, your GST invoice {{invoice_number}} for ₹{{amount}} has been generated by ND Electronics. Due date: {{due_date}}.",
      variables: ["customer_name", "invoice_number", "amount", "due_date"],
    },
    {
      name: "Payment Confirmation Receipt",
      slug: "payment-confirmation",
      channel: "WHATSAPP",
      eventTrigger: "PAYMENT_RECEIVED",
      whatsappTemplateName: "nde_payment_receipt",
      templateBody:
        "Hello {{customer_name}}, we received ₹{{amount}} (Receipt {{receipt_number}}) towards invoice {{invoice_number}}. Thank you for your business!",
      variables: ["customer_name", "amount", "receipt_number", "invoice_number"],
    },
  ];
  const tplMap = new Map<string, string>();
  for (const t of tplDefs) {
    const rec = await prisma.messageTemplate.upsert({
      where: { slug: t.slug },
      update: {},
      create: t,
    });
    tplMap.set(t.slug, rec.id);
  }

  const rulesCount = await prisma.reminderRule.count();
  if (rulesCount === 0) {
    await prisma.reminderRule.createMany({
      data: [
        {
          name: "3 Days Before Due Date",
          triggerType: "BEFORE_DUE",
          daysOffset: -3,
          templateId: tplMap.get("payment-reminder")!,
          isActive: true,
        },
        {
          name: "On Invoice Due Date",
          triggerType: "ON_DUE",
          daysOffset: 0,
          templateId: tplMap.get("payment-reminder")!,
          isActive: true,
        },
        {
          name: "3 Days Overdue Follow-up",
          triggerType: "AFTER_DUE",
          daysOffset: 3,
          templateId: tplMap.get("payment-reminder")!,
          isActive: true,
        },
        {
          name: "7 Days Overdue Escalation",
          triggerType: "AFTER_DUE",
          daysOffset: 7,
          templateId: tplMap.get("payment-reminder")!,
          isActive: true,
        },
      ],
    });
  }

  const notifCount = await prisma.notification.count();
  if (notifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: superAdmin.id,
          title: "Overdue Invoice Alert",
          message: "Invoice NDE-INV-1003 for Apex Precision Tools is overdue (₹63,720).",
          type: "WARNING",
          entityType: "Invoice",
          entityId: "NDE-INV-1003",
        },
        {
          userId: salesUser.id,
          title: "Follow-up Due Today",
          message: "Greenfield Cold Storage (NDE-Q-1002) requires follow-up today.",
          type: "INFO",
          entityType: "Lead",
          entityId: "NDE-Q-1002",
        },
      ],
    });
  }

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
