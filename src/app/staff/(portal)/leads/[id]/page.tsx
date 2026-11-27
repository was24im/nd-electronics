import { LeadDetailView } from "@/app/admin/(portal)/crm/[id]/page";

export default async function StaffLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <LeadDetailView
      leadId={id}
      backHref="/staff/leads"
      customerBaseHref="/staff/customers"
    />
  );
}
