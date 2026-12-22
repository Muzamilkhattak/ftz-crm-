export type ProposalTemplateItem = {
  description: string;
  quantity: string;
  unitPrice: string;
};

export type ProposalTemplate = {
  id: "360_marketing" | "social_media" | "website" | "seo";
  name: string;
  title: string;
  terms: string;
  items: ProposalTemplateItem[];
};

export const PROPOSAL_TEMPLATES: ProposalTemplate[] = [
  {
    id: "360_marketing",
    name: "360 Marketing",
    title: "360° Full-Funnel Marketing Retainer",
    terms:
      "Monthly retainer billed in advance. Includes weekly performance syncs, creative approvals, and monthly executive reporting. Valid for 14 days.",
    items: [
      {
        description: "Brand & Campaign Strategy + Media Planning",
        quantity: "1",
        unitPrice: "60000.00",
      },
      {
        description: "Social Media Management & Content Calendar (16 Posts + 8 Reels)",
        quantity: "1",
        unitPrice: "85000.00",
      },
      {
        description: "Performance Ads Management (Meta & Google Ads)",
        quantity: "1",
        unitPrice: "55000.00",
      },
      {
        description: "SEO & Landing Page Optimization",
        quantity: "1",
        unitPrice: "45000.00",
      },
    ],
  },
  {
    id: "social_media",
    name: "Social Media",
    title: "Social Media Growth & Content Production",
    terms:
      "Deliverables scheduled on a monthly content calendar. Up to 2 revision rounds per asset. Valid for 14 days.",
    items: [
      {
        description: "Monthly Content Strategy & Editorial Calendar",
        quantity: "1",
        unitPrice: "25000.00",
      },
      {
        description: "Short-Form Reels / TikTok Video Edits",
        quantity: "8",
        unitPrice: "6500.00",
      },
      {
        description: "Static & Carousel Graphic Designs",
        quantity: "12",
        unitPrice: "3000.00",
      },
      {
        description: "Community Management & Monthly Analytics Report",
        quantity: "1",
        unitPrice: "20000.00",
      },
    ],
  },
  {
    id: "website",
    name: "Website",
    title: "Custom Website Design & Development",
    terms:
      "50% advance to kick off, 50% upon staging sign-off before production launch. Includes 30 days post-launch support.",
    items: [
      {
        description: "UI/UX Wireframes & High-Fidelity Responsive Design",
        quantity: "1",
        unitPrice: "55000.00",
      },
      {
        description: "Frontend & Backend Development (Next.js / CMS)",
        quantity: "1",
        unitPrice: "110000.00",
      },
      {
        description: "Speed Optimization, Mobile QA & Deployment",
        quantity: "1",
        unitPrice: "25000.00",
      },
    ],
  },
  {
    id: "seo",
    name: "SEO",
    title: "Technical & Content SEO Growth Program",
    terms:
      "Minimum 3-month engagement recommended for compounding organic rankings. Monthly rank & traffic report included.",
    items: [
      {
        description: "Technical SEO Audit, Indexing & Core Web Vitals Fixes",
        quantity: "1",
        unitPrice: "35000.00",
      },
      {
        description: "Keyword Research & On-Page Optimization (Up to 15 Pages)",
        quantity: "1",
        unitPrice: "40000.00",
      },
      {
        description: "SEO Content Briefs & Authority Link Building",
        quantity: "4",
        unitPrice: "10000.00",
      },
    ],
  },
];
