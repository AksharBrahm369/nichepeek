import type { IntakeForm } from "@/lib/schemas/intake";

export interface FieldSpec {
  key: keyof IntakeForm;
  number: number;
  label: string;
  placeholder: string;
  multiline?: boolean;
  optional?: boolean;
  type?: "text" | "email" | "url";
  hint?: string;
}

export const FIELD_GROUPS: { title: string; fields: FieldSpec[] }[] = [
  {
    title: "Your business",
    fields: [
      { key: "name", number: 1, label: "What is your business, brand or idea called?", placeholder: "InvoiceNudge" },
      { key: "industry", number: 2, label: "What field or industry is it in?", placeholder: "Finance tools for freelancers" },
      {
        key: "whatItDoes",
        number: 3,
        label: "What does it do?",
        hint: "The basic idea in 1 to 2 sentences.",
        placeholder: "Sends automatic payment reminders to freelancers' clients by email and WhatsApp.",
        multiline: true,
      },
      {
        key: "problem",
        number: 4,
        label: "What problem does it solve?",
        placeholder: "Freelancers waste hours chasing late payments by hand.",
        multiline: true,
      },
    ],
  },
  {
    title: "Your market",
    fields: [
      { key: "targetCustomer", number: 5, label: "Who is your target customer?", placeholder: "Freelance designers and developers in India" },
      { key: "stage", number: 6, label: "Which stage are you at?", placeholder: "" },
      { key: "region", number: 7, label: "Which country or region do you sell in?", placeholder: "India" },
      { key: "pricing", number: 8, label: "What is your price or planned price?", placeholder: "Free plan, paid from ₹299 a month" },
      {
        key: "mainFeatures",
        number: 9,
        label: "What are your main features?",
        hint: "3 to 5, separated by commas.",
        placeholder: "Automatic reminders, WhatsApp alerts, invoice tracking, payment links",
      },
    ],
  },
  {
    title: "Finishing up",
    fields: [
      { key: "websiteUrl", number: 10, label: "Do you have a website or app link?", placeholder: "invoicenudge.com", optional: true, type: "url" },
      {
        key: "knownCompetitors",
        number: 11,
        label: "Do you already know any competitors?",
        hint: "Separate names with commas.",
        placeholder: "Zoho Invoice, Refrens",
        optional: true,
      },
      {
        key: "biggestQuestion",
        number: 12,
        label: "What is your biggest question or worry?",
        placeholder: "Is my price too high, and what should I build next?",
        multiline: true,
      },
      { key: "email", number: 13, label: "Where should we send the report?", placeholder: "you@company.com", type: "email" },
    ],
  },
];

export const EXAMPLE_ANSWERS: IntakeForm = {
  name: "InvoiceNudge",
  industry: "Invoicing and payment reminder software for freelancers",
  whatItDoes: "Sends automatic payment reminders to freelancers' clients by email and WhatsApp, with a payment link in every reminder.",
  problem: "Freelancers lose time and money chasing late invoice payments by hand.",
  targetCustomer: "Freelance designers and developers in India",
  stage: "building",
  region: "India",
  pricing: "Free plan, paid from ₹299 a month",
  mainFeatures: "Automatic reminders, WhatsApp alerts, invoice tracking, payment links",
  websiteUrl: "",
  knownCompetitors: "Zoho Invoice",
  biggestQuestion: "Is my price too high, and what should I build next?",
  email: "founder@example.com",
};
