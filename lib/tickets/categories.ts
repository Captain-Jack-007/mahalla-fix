import { z } from "zod";

export const ticketCategories = [
  "road_pothole",
  "broken_streetlight",
  "water_leak",
  "gas_leak",
  "waste_overflow",
  "damaged_sidewalk",
  "open_manhole",
  "fallen_tree",
  "other"
] as const;

export const ticketSeverities = ["critical", "high", "medium", "low"] as const;
export const ticketStatuses = ["submitted", "accepted", "in_progress", "resolved", "rejected"] as const;

export type TicketCategory = (typeof ticketCategories)[number];
export type TicketSeverity = (typeof ticketSeverities)[number];
export type TicketStatus = (typeof ticketStatuses)[number];

export const ticketCategorySchema = z.enum(ticketCategories);
export const ticketSeveritySchema = z.enum(ticketSeverities);
export const ticketStatusSchema = z.enum(ticketStatuses);

export const departmentsByCategory = {
  road_pothole: { code: "road_maintenance", nameUz: "Yo'l ta'mirlash xizmati", categoryLabelUz: "Yo'l chuquri" },
  broken_streetlight: { code: "street_lighting", nameUz: "Yoritish xizmati", categoryLabelUz: "Ishlamayotgan ko'cha chirog'i" },
  water_leak: { code: "water_supply", nameUz: "Suv ta'minoti", categoryLabelUz: "Suv sizib chiqishi" },
  gas_leak: { code: "gas_service", nameUz: "Gaz xizmati", categoryLabelUz: "Gaz sizib chiqishi" },
  waste_overflow: { code: "sanitation", nameUz: "Sanitar tozalash", categoryLabelUz: "Chiqindi muammosi" },
  damaged_sidewalk: { code: "beautification", nameUz: "Obodonlashtirish", categoryLabelUz: "Yo'lak shikastlangan" },
  open_manhole: { code: "utilities", nameUz: "Kommunal xizmat", categoryLabelUz: "Ochiq quduq" },
  fallen_tree: { code: "beautification", nameUz: "Obodonlashtirish", categoryLabelUz: "Qulagan daraxt" },
  other: { code: "general_dispatch", nameUz: "Umumiy dispetcher", categoryLabelUz: "Boshqa muammo" }
} as const satisfies Record<TicketCategory, { code: string; nameUz: string; categoryLabelUz: string }>;

export const severityLabelsUz = {
  critical: "Kritik",
  high: "Yuqori",
  medium: "O'rta",
  low: "Past"
} as const satisfies Record<TicketSeverity, string>;

export const statusLabelsUz = {
  submitted: "Yuborildi",
  accepted: "Qabul qilindi",
  in_progress: "Jarayonda",
  resolved: "Hal qilindi",
  rejected: "Rad etildi"
} as const satisfies Record<TicketStatus, string>;

export const safetyWarningText =
  "Favqulodda xavf mavjud bo'lsa, tegishli tezkor xizmatga darhol qo'ng'iroq qiling. Mahalla Fix favqulodda xizmat o'rnini bosmaydi.";

export function departmentForCategory(category: TicketCategory) {
  return departmentsByCategory[category];
}

export function requiresSafetyWarning(category: TicketCategory, severity: TicketSeverity): boolean {
  return category === "gas_leak" || category === "open_manhole" || severity === "critical" || severity === "high";
}

export function formatPublicTicketId(year: number, sequence: number): string {
  if (!Number.isInteger(year) || year < 2000 || year > 9999) throw new Error("Invalid public ticket year");
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 999999) throw new Error("Invalid public ticket sequence");
  return `MF-${year}-${String(sequence).padStart(6, "0")}`;
}
