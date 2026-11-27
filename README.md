# ND Electronics — Business Website, Visual CMS, CRM, Billing & Accounting OS

A production-ready, unified **Next.js 16 (App Router) + TypeScript + Prisma + PostgreSQL** business operating system for **ND Electronics**, combining:

1. **Dynamic Public Website** (`/`, `/about`, `/blog`, `/contact`, `/p/[slug]`, `/sitemap.xml`) — 100% database-driven via the Visual CMS.
2. **Super Admin Console** (`/admin/login`, `/admin/dashboard`, `/admin/cms`, `/admin/crm`, `/admin/customers`, `/admin/billing`, `/admin/accounting`, `/admin/tasks`, `/admin/whatsapp`, `/admin/staff`, `/admin/settings`).
3. **Staff Operations Portal** (`/staff/login`, `/staff/dashboard`, `/staff/leads`, `/staff/customers`, `/staff/tasks`, `/staff/billing`, `/staff/approvals`) — permission-enforced workspace for sales, service, and billing staff.

---

## Architecture Overview

- **Frontend**: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS v4, Radix UI / shadcn-style primitives, Lucide Icons, Recharts, `@dnd-kit` (drag-and-drop CMS & Kanban), `jsPDF` + `jspdf-autotable` (PDF invoices & customer statements).
- **Backend**: Next.js Route Handlers (`src/app/api/**`), server-side Zod validation, Prisma ORM (`prisma/schema.prisma`), PostgreSQL (Neon or local PostgreSQL).
- **Authentication & RBAC**: Signed HTTP-only JWT session cookies (`jose`) + `bcryptjs` password hashing + `src/proxy.ts` edge route gating + live PostgreSQL user/role/permission verification (`src/lib/auth.ts`).
- **Accounting Engine**: Double-entry general ledger (`src/lib/accounting.ts`) posting Debit/Credit journal entries across Chart of Accounts (`Cash`, `Bank`, `Accounts Receivable`, `Output GST Payable`, `Sales Revenue`, `Other Income`, `Operating Expenses`) and Indian GST split (`CGST` + `SGST` for intra-state vs `IGST` for inter-state).

---

## Quick Start (Local Development)

### 1. Install dependencies
```bash
pnpm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your PostgreSQL connection string (`DATABASE_URL`) and secrets:
```bash
cp .env.example .env
```

> **Local PostgreSQL via Prisma Dev**: You can start an isolated local PostgreSQL instance with:
> ```bash
> npx prisma dev -d -n nd-electronics
> ```

### 3. Run migrations & seed initial data
```bash
npx prisma migrate dev
pnpm db:seed
```

### 4. Start the development server
```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Seeded Demo Credentials

| Portal | Role | Email | Password |
|---|---|---|---|
| Admin Console (`/admin/login`) | Super Admin | `admin@ndelectronics.in` | `Admin@123456` |
| Admin / Staff | Operations Manager | `manager@ndelectronics.in` | `Staff@123456` |
| Staff Portal (`/staff/login`) | Sales Staff | `sales@ndelectronics.in` | `Staff@123456` |
| Staff Portal (`/staff/login`) | Service Staff | `service@ndelectronics.in` | `Staff@123456` |

> **Security**: Change all default passwords immediately after deploying to production.

---

## Environment Variables Reference

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (Neon pooled/direct URL) |
| `AUTH_SECRET` | Yes | 32+ char secret used to sign HTTP-only session tokens |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical base URL for sitemap & links |
| `WHATSAPP_API_URL` | Optional | Meta Graph API base URL (`https://graph.facebook.com/v21.0`) |
| `WHATSAPP_PHONE_NUMBER_ID` | Optional | WhatsApp Business Cloud API Phone Number ID |
| `WHATSAPP_ACCESS_TOKEN` | Optional | Permanent Meta system-user access token |
| `WHATSAPP_VERIFY_TOKEN` | Optional | Webhook verification token for `/api/whatsapp/webhook` |
| `CLOUDINARY_CLOUD_NAME` | Optional | Cloudinary cloud name (falls back to `public/uploads/` if unset) |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary API secret |
| `RESEND_API_KEY` | Optional | Resend API key for transactional emails |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address |
| `RAZORPAY_KEY_ID` | Optional | Razorpay Key ID for generating invoice payment links |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay Key Secret |
| `CRON_SECRET` | Optional | Shared secret header (`x-cron-secret`) for `/api/cron/reminders` |

> **Note on Optional Integrations**: If WhatsApp, Resend, Cloudinary, or Razorpay credentials are not configured, the platform never fakes external delivery—WhatsApp messages are logged as `QUEUED`, media uploads fall back to local `public/uploads/`, and settings clearly report each integration's configuration status.

---

## Key URLs & Modules

- **Public Website**: `/`, `/about`, `/blog`, `/blog/[slug]`, `/contact`, `/p/[slug]`
- **Visual CMS**: `/admin/cms` (Drag-and-drop sections, colors, SEO, revisions, preview mode `?preview=1`, blog scheduler, media library, testimonials, FAQs, global header/footer)
- **CRM & Leads**: `/admin/crm` & `/staff/leads` (Kanban drag-and-drop, CSV export, timeline, auto-task follow-ups, one-click Convert to Customer)
- **Customers & Khatabook**: `/admin/customers/[id]` (Opening balance, Debit/Credit ledger, PDF statement, WhatsApp reminder)
- **Billing & GST Invoices**: `/admin/billing` & `/staff/billing` (Tax Invoices, Proforma, Credit Notes, Quotations -> Invoice conversion, CGST/SGST/IGST, PDF download, Print, WhatsApp/Email/Razorpay share)
- **Accounting & P&L**: `/admin/accounting` (Accrual P&L, GST Tax Summary, Chart of Accounts, Double-entry Journal, Expenses, Other Income, Staff Approvals)
- **WhatsApp Automation**: `/admin/whatsapp` (Reminder schedules, templates, opt-out management, webhook `/api/whatsapp/webhook`, cron `/api/cron/reminders`)
- **Staff & RBAC**: `/admin/staff` (Employee directory, role assignment, password reset, custom roles & permission matrix)
- **Settings & Backup**: `/admin/settings` (Company & GSTIN settings, invoice numbering, audit logs, full JSON backup export `/api/backup`)

---

## Production Deployment (Vercel + Neon PostgreSQL)

1. Create a **Neon PostgreSQL** database and copy the connection string into Vercel Environment Variables as `DATABASE_URL`.
2. Add `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, and optional integration credentials in Vercel Project Settings.
3. Run `npx prisma migrate deploy` and `pnpm db:seed` against your production database.
4. Configure a Vercel Cron Job (or external scheduler) to `POST /api/cron/reminders` daily with header `x-cron-secret: <CRON_SECRET>` for automated WhatsApp payment reminders.
5. Build check:
   ```bash
   pnpm build
   ```
