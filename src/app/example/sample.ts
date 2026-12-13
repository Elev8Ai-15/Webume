import type { ProfileData } from "@/lib/types/profile";

// A fictional walkthrough of the Bayline Market example from the landing page.
// Never seed a real account or include this data in a user's AI input.
export const example: ProfileData = {
  basics: {
    name: "Sam Taylor",
    title: "Store Manager",
    tagline: "Retail operations and team development",
    location: "Tampa Bay, FL",
    summary:
      "I started on the sales floor at Bayline Market. Two promotions later, I lead the team that kept our store serving customers through a complete remodel.",
    email: "",
    phone: "",
    website: "",
    linkedin: "",
  },
  experience: [
    {
      id: "bayline",
      company: "Bayline Market",
      role: "Store Manager",
      startDate: "2015",
      endDate: "Present",
      companyInfo: {
        location: "Tampa Bay, FL",
        industry: "Retail",
        size: "",
        description: "",
        website: "",
        domain: "",
      },
      description:
        "I run day-to-day operations, from the first delivery to the last register close. My favorite part is helping a new hire become the person others turn to for help.",
      responsibilities: [
        "Plan weekly coverage and coach department leads.",
        "Review inventory gaps with buyers before the next delivery.",
      ],
      metrics: [
        { value: "$4.2M", label: "Annual sales" },
        { value: "38", label: "People trained" },
        { value: "4.8★", label: "Store rating" },
      ],
      projects: [
        {
          title: "The 2019 remodel",
          detail:
            "I broke the remodel into aisle-by-aisle moves and held a short briefing before each shift. We walked the new layout together before opening.",
          outcome: "Customers could shop every day of the remodel.",
        },
      ],
      challenges: [
        {
          title: "Changing aisles, familiar faces",
          detail:
            "As departments moved, regulars lost their usual shopping routes. I paired a team member at the entrance with a floor lead who could answer questions in real time.",
          outcome: "The team could guide shoppers directly to relocated items.",
        },
      ],
      dayInLife: [
        {
          time: "Opening",
          activity:
            "Walk the floor and review overnight deliveries with the receiving lead.",
        },
        {
          time: "Midday",
          activity:
            "Coach a new supervisor through coverage and customer handoffs.",
        },
        {
          time: "Closing",
          activity:
            "Review the day’s numbers and leave priorities for the opening team.",
        },
      ],
    },
  ],
  skills: [
    "Store operations",
    "Staff development",
    "Merchandising",
    "Inventory planning",
    "Scheduling",
  ],
  education: [],
  achievements: [],
  certifications: [],
};
export const sampleEvidence = {
  media: [],
  milestones: [],
  documents: [
    {
      id: "checklist",
      title: "Remodel opening checklist (example)",
      kind: "project",
      year: "2019",
      url: "/example-checklist.txt",
    },
  ],
  testimonials: [
    {
      id: "example",
      issuerName: "Alex Morgan",
      relationship: "Assistant Manager",
      sharedCompany: "Bayline Market",
      body: "We ran the whole 2019 remodel together. Never missed a day, never lost the crew.",
    },
  ],
};
