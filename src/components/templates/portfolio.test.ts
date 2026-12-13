import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { TemplateRenderer } from "./template-renderer";
import type { ProfileData } from "@/lib/types/profile";
const basics = {
  name: "Example Person",
  title: "Manager",
  tagline: "",
  summary: "",
  location: "",
  email: "",
  phone: "",
  linkedin: "",
  website: "",
};
const job = {
  company: "Example Company",
  companyInfo: {
    website: "",
    domain: "",
    industry: "",
    location: "",
    size: "",
    description: "",
  },
  role: "Manager",
  startDate: "",
  endDate: "",
  description: "",
  metrics: [{ value: "10", label: "Projects" }],
  responsibilities: ["Led the team"],
  dayInLife: [],
};
it("renders distinct section IDs and keyboard-native expandable chapters", () => {
  const profile: ProfileData = {
    basics,
    experience: [job, job],
    skills: ["Leadership"],
    education: [],
    certifications: [],
    achievements: [{ title: "Award", description: "Recognition" }],
  };
  const html = renderToStaticMarkup(
    React.createElement(TemplateRenderer, {
      profileData: profile,
      templateId: "minimal",
    }),
  );
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  expect(new Set(ids).size).toBe(ids.length);
  expect(html).toContain('<details class="chapter-details mt-5" open="">');
  expect(html).toContain('href="#career"');
  expect(html).not.toContain('id="education"');
});
it("does not render empty skills or education cards", () => {
  const profile: ProfileData = {
    basics,
    experience: [],
    skills: [],
    education: [],
    certifications: [],
    achievements: [],
  };
  const html = renderToStaticMarkup(
    React.createElement(TemplateRenderer, {
      profileData: profile,
      templateId: "minimal",
    }),
  );
  expect(html).not.toContain('id="expertise"');
  expect(html).not.toContain('id="education"');
});

import { CareerChapter } from "./career-chapter";
import { example, sampleEvidence } from "@/app/example/sample";

it("links all eight populated sections to unique destinations", () => {
  const html = renderToStaticMarkup(
    React.createElement(CareerChapter, {
      experience: example.experience[0],
      name: "Example",
      evidence: sampleEvidence,
      backHref: "/example",
    }),
  );
  for (const section of [
    "overview",
    "responsibilities",
    "projects",
    "achievements",
    "challenges",
    "media",
    "reviews",
    "routine",
  ]) {
    expect(html).toContain(`href="#${section}"`);
    expect(html.split(`id="${section}"`)).toHaveLength(2);
  }
  expect(html).toContain("The 2019 remodel");
  expect(html).not.toContain("<form");
});
it("hides empty sections and renders user text as text", () => {
  const html = renderToStaticMarkup(
    React.createElement(CareerChapter, {
      experience: { ...job, company: "<b>Reading</b>" },
      name: "Example",
      backHref: "/profile",
      evidence: { testimonials: [], documents: [], media: [], milestones: [] },
    }),
  );
  expect(html).toContain("&lt;b&gt;Reading&lt;/b&gt;");
  expect(html).not.toContain('id="reviews"');
  expect(html).not.toContain('id="projects"');
});
