import { ReportApp } from "@/features/reporting/ReportApp";

export default async function TicketSuccessPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;
  return <ReportApp initialView="detail" initialTicketId={ticketId} />;
}
