export interface PermissionDef {
  key: string;
  module: string;
  name: string;
  description: string;
}

export const PERMISSIONS: PermissionDef[] = [
  // Dashboard & Analytics
  { key: "dashboard.view_admin", module: "Dashboard", name: "View Admin Dashboard", description: "Access executive business overview and charts" },
  { key: "dashboard.view_staff", module: "Dashboard", name: "View Staff Dashboard", description: "Access personal staff workspace" },

  // CMS & Website
  { key: "cms.view", module: "CMS", name: "View Website CMS", description: "View pages, sections, and media library" },
  { key: "cms.edit", module: "CMS", name: "Edit Website Content", description: "Modify pages, sections, blogs, testimonials, and FAQs" },
  { key: "cms.publish", module: "CMS", name: "Publish Website Changes", description: "Publish or rollback website pages" },

  // Leads & CRM
  { key: "leads.view_own", module: "Leads", name: "View Assigned Leads", description: "View leads assigned to self" },
  { key: "leads.view_all", module: "Leads", name: "View All Leads", description: "View all business leads regardless of assignee" },
  { key: "leads.create", module: "Leads", name: "Create Leads", description: "Create manual leads and queries" },
  { key: "leads.edit", module: "Leads", name: "Update Leads", description: "Edit lead status, notes, and follow-up dates" },
  { key: "leads.assign", module: "Leads", name: "Assign & Transfer Leads", description: "Assign or reassign leads to staff members" },
  { key: "leads.delete", module: "Leads", name: "Delete Leads", description: "Archive or delete leads" },
  { key: "leads.export", module: "Leads", name: "Export Leads", description: "Export lead data to CSV" },

  // Customers
  { key: "customers.view", module: "Customers", name: "View Customers", description: "View customer profiles and history" },
  { key: "customers.create", module: "Customers", name: "Create Customers", description: "Add new customers or convert leads" },
  { key: "customers.edit", module: "Customers", name: "Edit Customers", description: "Update customer details and GSTIN" },
  { key: "customers.delete", module: "Customers", name: "Archive Customers", description: "Soft-delete customer records" },

  // Tasks
  { key: "tasks.view_own", module: "Tasks", name: "View Assigned Tasks", description: "View tasks assigned to self" },
  { key: "tasks.view_all", module: "Tasks", name: "View All Tasks", description: "View all team tasks" },
  { key: "tasks.manage", module: "Tasks", name: "Create & Assign Tasks", description: "Create, update, and assign tasks" },

  // Billing & Invoices
  { key: "billing.view_own", module: "Billing", name: "View Own Invoices", description: "View quotations and invoices created by self" },
  { key: "billing.view_all", module: "Billing", name: "View All Invoices", description: "View all business quotations and invoices" },
  { key: "billing.create_quotation", module: "Billing", name: "Create Quotations", description: "Create and share quotations" },
  { key: "billing.create_invoice", module: "Billing", name: "Create Invoices", description: "Generate tax invoices and proforma invoices" },
  { key: "billing.edit_invoice", module: "Billing", name: "Edit Draft Invoices", description: "Modify draft invoices and convert quotations" },
  { key: "billing.delete_invoice", module: "Billing", name: "Cancel/Delete Invoices", description: "Cancel invoices or issue credit notes" },
  { key: "billing.record_payment", module: "Billing", name: "Record Payments", description: "Record customer payments and issue receipts" },

  // Accounting & Khatabook
  { key: "accounting.view", module: "Accounting", name: "View Accounts & Ledger", description: "Access income, expenses, ledger, and P&L" },
  { key: "accounting.manage_expenses", module: "Accounting", name: "Manage Expenses", description: "Record and edit business expenses" },
  { key: "accounting.manage_accounts", module: "Accounting", name: "Manage Chart of Accounts", description: "Create accounts and manual ledger adjustments" },
  { key: "accounting.reports", module: "Accounting", name: "Financial Reports", description: "View and export GST, sales, and P&L reports" },

  // Staff & RBAC
  { key: "staff.view", module: "Staff", name: "View Staff Directory", description: "View staff profiles and performance" },
  { key: "staff.manage", module: "Staff", name: "Manage Staff", description: "Add staff, activate/deactivate, reset passwords" },
  { key: "roles.manage", module: "Staff", name: "Manage Roles & Permissions", description: "Create custom roles and edit permissions" },

  // WhatsApp & Communications
  { key: "whatsapp.send", module: "Communications", name: "Send WhatsApp Messages", description: "Send invoices, reminders, and messages via WhatsApp" },
  { key: "whatsapp.manage", module: "Communications", name: "Configure WhatsApp Automation", description: "Manage templates and automated reminder rules" },

  // Settings & Approvals & Audit
  { key: "approvals.request", module: "Approvals", name: "Request Approvals", description: "Submit discount or cancellation approval requests" },
  { key: "approvals.review", module: "Approvals", name: "Approve/Reject Requests", description: "Review staff approval requests" },
  { key: "settings.manage", module: "Settings", name: "Manage Business Settings", description: "Update company, GST, invoice, and backup settings" },
  { key: "audit.view", module: "Settings", name: "View Audit Logs", description: "View system-wide audit trail" },
];

export const DEFAULT_ROLES: Array<{
  name: string;
  slug: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
}> = [
  {
    name: "Super Admin",
    slug: "super-admin",
    description: "Unrestricted access to the entire platform, CMS, CRM, accounting, and settings.",
    isSystem: true,
    permissions: PERMISSIONS.map((p) => p.key),
  },
  {
    name: "Manager",
    slug: "manager",
    description: "Manage leads, customers, billing, tasks, and assigned teams.",
    isSystem: true,
    permissions: [
      "dashboard.view_admin",
      "dashboard.view_staff",
      "leads.view_all",
      "leads.create",
      "leads.edit",
      "leads.assign",
      "leads.export",
      "customers.view",
      "customers.create",
      "customers.edit",
      "tasks.view_all",
      "tasks.manage",
      "billing.view_all",
      "billing.create_quotation",
      "billing.create_invoice",
      "billing.edit_invoice",
      "billing.record_payment",
      "staff.view",
      "whatsapp.send",
      "approvals.review",
    ],
  },
  {
    name: "Accountant",
    slug: "accountant",
    description: "Manage invoices, payments, expenses, customer ledgers, and financial reports.",
    isSystem: true,
    permissions: [
      "dashboard.view_staff",
      "customers.view",
      "customers.create",
      "customers.edit",
      "billing.view_all",
      "billing.create_quotation",
      "billing.create_invoice",
      "billing.edit_invoice",
      "billing.record_payment",
      "accounting.view",
      "accounting.manage_expenses",
      "accounting.manage_accounts",
      "accounting.reports",
      "whatsapp.send",
      "approvals.request",
    ],
  },
  {
    name: "Sales Staff",
    slug: "sales-staff",
    description: "Manage assigned leads, follow-ups, customers, and quotations.",
    isSystem: true,
    permissions: [
      "dashboard.view_staff",
      "leads.view_own",
      "leads.create",
      "leads.edit",
      "customers.view",
      "customers.create",
      "tasks.view_own",
      "tasks.manage",
      "billing.view_own",
      "billing.create_quotation",
      "billing.create_invoice",
      "whatsapp.send",
      "approvals.request",
    ],
  },
  {
    name: "Service Staff",
    slug: "service-staff",
    description: "Handle service queries, installation tasks, follow-ups, and work completion.",
    isSystem: true,
    permissions: [
      "dashboard.view_staff",
      "leads.view_own",
      "leads.edit",
      "customers.view",
      "tasks.view_own",
      "tasks.manage",
      "billing.view_own",
      "whatsapp.send",
      "approvals.request",
    ],
  },
];
