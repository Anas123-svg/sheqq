export const modules = {
  inspections: {
    title: "Health & Safety inspections",
    name: "Inspection",
    prefix: "INS",
    sections: [
      [
        "Statutory compliance",
        [
          "Welfare arrangements",
          "Compliance board",
          "Site notification",
          "Health and safety policy",
          "Insurance documentation",
          "Construction phase plan",
          "First aid arrangements",
          "Emergency procedures",
          "Fire risk assessment",
          "Accident reporting",
          "Consultation arrangements",
          "Site inductions",
          "Competence records",
        ],
      ],
      [
        "Management & documentation",
        [
          "Site responsibilities",
          "Site rules",
          "Visitor records",
          "Risk assessments",
          "Method statements",
          "Briefing records",
          "Permit register",
          "Training records",
          "Plant register",
          "Equipment checks",
          "Lifting plans",
          "Temporary works register",
          "Hazardous substance register",
          "Safety data sheets",
          "Toolbox talks",
          "Previous inspection actions",
          "Daily coordination",
          "Document revisions",
        ],
      ],
      [
        "Site activities",
        [
          "Access and egress",
          "Security",
          "Public protection",
          "Housekeeping",
          "Vehicle routes",
          "Deliveries",
          "Materials storage",
          "Work at height",
          "Scaffolding",
          "Mobile towers",
          "Ladders",
          "Excavations",
          "Temporary works",
          "Lifting operations",
          "Electrical equipment",
          "Hot works",
          "Demolition",
          "Confined spaces",
          "Manual handling",
          "Waste handling",
          "Welfare facilities",
        ],
      ],
      [
        "Control measures",
        [
          "Safe systems of work",
          "Edge protection",
          "Exclusion zones",
          "Plant segregation",
          "Dust management",
          "Noise management",
          "Vibration management",
          "Personal protective equipment",
          "Signage",
          "Lighting",
          "Supervision",
        ],
      ],
    ],
  },
  observations: {
    title: "Observations",
    name: "Observation",
    prefix: "OBS",
    sections: [
      [
        "CDM compliance",
        [
          "Access, egress & security",
          "Welfare facilities",
          "First aid",
          "Fire prevention & protection",
          "Housekeeping",
          "COSHH",
          "Safe working conditions",
        ],
      ],
    ],
  },
  setup: {
    title: "Site setup",
    name: "Setup check",
    prefix: "SET",
    sections: [
      [
        "Statutory compliance",
        ["Site notification", "Construction phase plan", "Site management arrangements"],
      ],
      ["Signs & notices", ["Entrance signs", "Emergency contacts", "Safety noticeboard"]],
      [
        "Documentation",
        ["Induction register", "Risk assessments and method statements", "Permits and records"],
      ],
      ["Welfare arrangements", ["Sanitary facilities", "Rest area", "Drinking water"]],
      ["First aid & PPE", ["First aid equipment", "First aid contacts", "PPE provision"]],
    ],
  },
} as const;
export type Kind = keyof typeof modules;
export type Mark = -1 | 0 | 5 | 10;
export type Answer = { mark?: Mark; note?: string; photo?: string };
export const questions = (k: Kind): string[] =>
  modules[k].sections.flatMap((s) => [...s[1]] as string[]);
export function result(answers: Answer[]) {
  const applicable = answers.filter((a) => a.mark != null && a.mark >= 0);
  return applicable.length
    ? Math.round((applicable.reduce((v, a) => v + (a.mark || 0), 0) * 10) / applicable.length)
    : null;
}
