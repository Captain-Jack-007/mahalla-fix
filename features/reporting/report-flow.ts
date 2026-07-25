export type ReportStep = "home" | "upload" | "location" | "analyzing" | "review" | "created" | "reports" | "detail";

export function previousReportStep(step: ReportStep): ReportStep {
  if (step === "detail") return "reports";
  if (step === "review") return "location";
  if (step === "location") return "upload";
  if (step === "analyzing") return "location";
  return "home";
}
