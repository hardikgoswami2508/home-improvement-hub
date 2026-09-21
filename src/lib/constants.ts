export const CUSTOMER_STATUSES = [
  "New",
  "Active",
  "Quoted",
  "Customer",
  "Completed",
  "Lost",
] as const;

export const LEAD_SOURCES = [
  "Website",
  "Phone",
  "Email",
  "Facebook",
  "Google",
  "Referral",
  "Existing Customer",
  "Other",
] as const;

export const PROPERTY_TYPES = [
  "Detached",
  "Semi-detached",
  "Terraced",
  "Bungalow",
  "Flat",
  "Commercial",
  "Other",
] as const;

export const ENQUIRY_STATUSES = [
  "New",
  "Contacted",
  "Appointment Booked",
  "Survey Completed",
  "Quote Sent",
  "Follow-up",
  "Won",
  "Lost",
] as const;

export const APPOINTMENT_TYPES = [
  "Initial Consultation",
  "Site Visit",
  "Measurement",
  "Survey",
  "Installation",
  "Follow-up",
  "Other",
] as const;

export const APPOINTMENT_STATUSES = [
  "Scheduled",
  "Confirmed",
  "Completed",
  "Cancelled",
  "Rescheduled",
  "No Show",
] as const;

export const QUOTE_STATUSES = [
  "Draft",
  "Sent",
  "Viewed",
  "Follow-up Required",
  "Accepted",
  "Rejected",
  "Expired",
] as const;

export const FOLLOW_UP_TYPES = [
  "Phone Call",
  "Email",
  "WhatsApp",
  "Site Visit",
  "Quote Follow-up",
  "General",
] as const;

export const FOLLOW_UP_STATUSES = ["Pending", "Completed", "Rescheduled"] as const;

export const JOB_STATUSES = [
  "Awaiting Scheduling",
  "Scheduled",
  "Materials Ordered",
  "Ready for Installation",
  "Installation In Progress",
  "Completed",
  "Cancelled",
] as const;

export const PRODUCT_CATEGORIES = [
  "Windows",
  "Doors",
  "Extensions",
  "Repairs",
  "Other",
] as const;

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "primary";

const TONES: Record<string, Tone> = {
  // customers
  New: "info",
  Active: "primary",
  Quoted: "warning",
  Customer: "success",
  Completed: "success",
  Lost: "danger",
  // enquiries
  Contacted: "info",
  "Appointment Booked": "primary",
  "Survey Completed": "primary",
  "Quote Sent": "warning",
  "Follow-up": "warning",
  Won: "success",
  // appointments
  Scheduled: "info",
  Confirmed: "primary",
  Cancelled: "danger",
  Rescheduled: "warning",
  "No Show": "danger",
  // quotes
  Draft: "neutral",
  Sent: "info",
  Viewed: "primary",
  "Follow-up Required": "warning",
  Accepted: "success",
  Rejected: "danger",
  Expired: "neutral",
  // follow ups
  Pending: "warning",
  // jobs
  "Awaiting Scheduling": "neutral",
  "Materials Ordered": "info",
  "Ready for Installation": "primary",
  "Installation In Progress": "warning",
};

export const toneFor = (status?: string | null): Tone => TONES[status ?? ""] ?? "neutral";
