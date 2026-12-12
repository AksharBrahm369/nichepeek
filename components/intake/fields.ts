import type { IntakeForm } from "@/lib/schemas/intake";

export interface FieldSpec {
  key: keyof IntakeForm;
  number: number;
  label: string;
  hint?: string;
  placeholder: string;
  multiline?: boolean;
  optional?: boolean;
  type?: "text" | "email" | "url";
}

export interface StepSpec {
  title: string;
  intro: string;
  fields: FieldSpec[];
}

/** The same 13 questions, in the same order, for everyone. Split into three short steps. */
export const STEPS: StepSpec[] = [
  {
    title: "Your business",
    intro: "Tell us what you do, the way you'd explain it to a friend.",
    fields: [
      { key: "name", number: 1, label: "What is your business, brand or idea called?", placeholder: "InvoiceNudge" },
      { key: "industry", number: 2, label: "What field is it in?", hint: "Name the kind of product, not just the industry.", placeholder: "Payment reminder app for freelancers" },
      { key: "whatItDoes", number: 3, label: "What does it do?", hint: "One or two sentences.", placeholder: "Sends automatic payment reminders to freelancers' clients by email and WhatsApp.", multiline: true },
      { key: "problem", number: 4, label: "What problem does it solve?", placeholder: "Freelancers waste hours chasing late payments by hand.", multiline: true },
    ],
  },
  {
    title: "Your customers and price",
    intro: "This is how we find the products your customers compare you with.",
    fields: [
      { key: "targetCustomer", number: 5, label: "Who are your customers?", placeholder: "Freelance designers and developers in India" },
      { key: "stage", number: 6, label: "Where are you right now?", placeholder: "" },
      { key: "region", number: 7, label: "Which country or region do you sell in?", placeholder: "India" },
      { key: "pricing", number: 8, label: "What do you charge, or plan to charge?", placeholder: "Free plan, paid from ₹299 a month" },
      { key: "mainFeatures", number: 9, label: "What are your main features?", hint: "Three to five, separated by commas.", placeholder: "Automatic reminders, WhatsApp alerts, invoice tracking, payment links" },
    ],
  },
  {
    title: "Your question",
    intro: "The report ends with a straight answer to this.",
    fields: [
      { key: "websiteUrl", number: 10, label: "Do you have a website or app link?", placeholder: "invoicenudge.com", optional: true, type: "url" },
      { key: "knownCompetitors", number: 11, label: "Any competitors you already know about?", hint: "Separate names with commas. We'll find the rest.", placeholder: "Zoho Invoice, Refrens", optional: true },
      { key: "biggestQuestion", number: 12, label: "What's your biggest question or worry?", placeholder: "Is my price too high, and what should I build next?", multiline: true },
      { key: "email", number: 13, label: "Your email", hint: "So you can get the report again later.", placeholder: "you@company.com", type: "email" },
    ],
  },
];

export const EXAMPLE_ANSWERS: IntakeForm = {
  name: "InvoiceNudge",
  industry: "Payment reminder and invoicing app for freelancers",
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
