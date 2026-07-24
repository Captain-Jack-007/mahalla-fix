import type { TicketStatus } from "./categories";

export const allowedStatusTransitions = {
  submitted: ["accepted", "rejected"],
  accepted: ["in_progress", "resolved"],
  in_progress: ["resolved"],
  resolved: [],
  rejected: []
} as const satisfies Record<TicketStatus, readonly TicketStatus[]>;

export function isValidStatusTransition(from: TicketStatus, to: TicketStatus): boolean {
  return (allowedStatusTransitions[from] as readonly TicketStatus[]).includes(to);
}
