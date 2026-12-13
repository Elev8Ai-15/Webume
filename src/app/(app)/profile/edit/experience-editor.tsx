"use client";

import Link from "next/link";
import { Interviewer } from "./interviewer";
import { Stories, Routine } from "./chapter-fields";
import type {
  Experience,
  CareerStory,
  DayInLifeEntry,
} from "@/lib/types/profile";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createExperience,
  deleteExperience,
  reorderExperiences,
  updateExperience,
  type ExperienceInput,
} from "@/lib/actions/experience.actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type ExperienceRow = Experience & { id: string };
interface Props {
  experiences: ExperienceRow[];
  live: boolean;
  preview: boolean;
  provider: string | null;
}

export function ExperienceEditor({
  experiences,
  live,
  preview,
  provider,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function move(index: number, direction: -1 | 1) {
    const ids = experiences.map((e) => e.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setError(null);
    startTransition(async () => {
      const result = await reorderExperiences(ids);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    if (!window.confirm("Delete this experience? This can't be undone.")) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await deleteExperience(id);
      if (!result.success) {
        setError(result.error);
        return;
      }
      if (editingId === id) setEditingId(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Career chapters</h2>
        {!adding && !editingId && (
          <Button
            variant="outline"
            onClick={() => {
              setAdding(true);
              setEditingId(null);
            }}
          >
            Add chapter
          </Button>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {experiences.length === 0 && !adding && (
        <p className="text-sm text-muted-foreground">
          No experience yet. Add your first job above.
        </p>
      )}

      {experiences.map((exp, index) =>
        editingId === exp.id ? (
          <ExperienceForm
            live={live}
            provider={provider}
            key={exp.id}
            title="Edit chapter"
            initial={exp}
            onCancel={() => setEditingId(null)}
            onSave={async (input) => {
              const result = await updateExperience(exp.id, input);
              if (result.success) {
                setEditingId(null);
                router.refresh();
              }
              return result.success ? null : result.error;
            }}
          />
        ) : (
          <Card key={exp.id}>
            <CardContent className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <p className="portfolio-eyebrow mb-2">
                  Chapter {String(index + 1).padStart(2, "0")}
                </p>
                <p className="font-heading text-2xl">{exp.role}</p>
                <p className="text-sm text-muted-foreground">
                  {exp.company}
                  {(exp.startDate || exp.endDate) &&
                    ` · ${exp.startDate}${exp.endDate ? ` - ${exp.endDate}` : ""}`}
                </p>
                {preview && (
                  <Link
                    href={`/profile/career/${exp.id}`}
                    className="mt-3 inline-block text-sm text-primary hover:underline"
                  >
                    Preview chapter ↗
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Move up"
                  disabled={isPending || adding || !!editingId || index === 0}
                  onClick={() => move(index, -1)}
                >
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d="M8 12V4M4.5 7.5 8 4l3.5 3.5" />
                  </svg>
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Move down"
                  disabled={
                    isPending ||
                    adding ||
                    !!editingId ||
                    index === experiences.length - 1
                  }
                  onClick={() => move(index, 1)}
                >
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d="M8 4v8M4.5 8.5 8 12l3.5-3.5" />
                  </svg>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending || adding || !!editingId}
                  onClick={() => {
                    setEditingId(exp.id);
                    setAdding(false);
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={isPending || adding || !!editingId}
                  onClick={() => handleDelete(exp.id)}
                >
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        ),
      )}

      {adding && (
        <ExperienceForm
          live={live}
          provider={provider}
          title="Add chapter"
          onCancel={() => setAdding(false)}
          onSave={async (input) => {
            const result = await createExperience(input);
            if (result.success) {
              setAdding(false);
              router.refresh();
            }
            return result.success ? null : result.error;
          }}
        />
      )}
    </div>
  );
}

interface FormProps {
  live: boolean;
  provider: string | null;
  title: string;
  initial?: ExperienceRow;
  onSave: (input: ExperienceInput) => Promise<string | null>;
  onCancel: () => void;
}

function ExperienceForm({
  live,
  provider,
  title,
  initial,
  onSave,
  onCancel,
}: FormProps) {
  const [isPending, startTransition] = useTransition();
  const [company, setCompany] = useState(initial?.company ?? "");
  const [role, setRole] = useState(initial?.role ?? "");
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [projects, setProjects] = useState<CareerStory[]>(
    initial?.projects ?? [],
  );
  const [challenges, setChallenges] = useState<CareerStory[]>(
    initial?.challenges ?? [],
  );
  const [dayInLife, setDayInLife] = useState<DayInLifeEntry[]>(
    initial?.dayInLife ?? [],
  );
  const [companyInfo, setCompanyInfo] = useState(
    initial?.companyInfo ?? {
      location: "",
      industry: "",
      description: "",
      website: "",
      domain: "",
      size: "",
    },
  );
  const [description, setDescription] = useState(initial?.description ?? "");
  const [responsibilitiesText, setResponsibilitiesText] = useState(
    (initial?.responsibilities ?? []).join("\n"),
  );
  const [metrics, setMetrics] = useState<{ value: string; label: string }[]>(
    initial?.metrics.map((m) => ({ value: m.value, label: m.label })) ?? [],
  );
  const [error, setError] = useState<string | null>(null);

  function setMetric(index: number, field: "value" | "label", text: string) {
    setMetrics((ms) =>
      ms.map((m, i) => (i === index ? { ...m, [field]: text } : m)),
    );
  }

  function handleSave() {
    if (
      metrics.some((m) => Boolean(m.value.trim()) !== Boolean(m.label.trim()))
    ) {
      setError(
        "Complete both parts of each metric or remove the unfinished entry.",
      );
      return;
    }
    setError(null);
    startTransition(async () => {
      const saveError = await onSave({
        company,
        role,
        startDate,
        endDate,
        description,
        projects,
        challenges,
        dayInLife,
        companyInfo,
        responsibilities: responsibilitiesText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        metrics: metrics.filter((m) => m.value.trim() && m.label.trim()),
      });
      if (saveError) setError(saveError);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="exp-company">Company</Label>
            <Input
              id="exp-company"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Acme Corp"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="exp-role">Role</Label>
            <Input
              id="exp-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Store Manager"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="exp-start">Start date</Label>
            <Input
              id="exp-start"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              placeholder="Jan 2020"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="exp-end">End date</Label>
            <Input
              id="exp-end"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              placeholder="Present"
            />
          </div>
        </div>

        <details className="rounded-xl border border-white/10 p-4">
          <summary className="cursor-pointer text-sm">
            Company background and location
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {(
              [
                "location",
                "industry",
                "description",
                "size",
                "website",
                "domain",
              ] as const
            ).map((k) => (
              <label key={k} className="text-sm capitalize">
                {k}
                <Input
                  value={companyInfo[k]}
                  onChange={(e) =>
                    setCompanyInfo({ ...companyInfo, [k]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
        </details>
        <Interviewer
          provider={provider}
          insert={(topic, draft) => {
            const { title, detail, outcome } = draft;
            if (topic === "projects")
              setProjects((old) => [...old, { title, detail, outcome }]);
            if (topic === "challenges")
              setChallenges((old) => [...old, { title, detail, outcome }]);
            if (topic === "dayInLife")
              setDayInLife((old) => [
                ...old,
                { time: title, activity: detail },
              ]);
            if (topic === "description")
              setDescription((old) => [old, detail].filter(Boolean).join("\n"));
            if (topic === "responsibilities")
              setResponsibilitiesText((old) =>
                [old, detail].filter(Boolean).join("\n"),
              );
          }}
        />
        <div className="space-y-1.5">
          <Label htmlFor="exp-description">Description</Label>
          <Textarea
            id="exp-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What the job was about"
            rows={3}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="exp-responsibilities">Responsibilities</Label>
          <Textarea
            id="exp-responsibilities"
            value={responsibilitiesText}
            onChange={(e) => setResponsibilitiesText(e.target.value)}
            placeholder={"Led a team of 12\nCut costs 15% year over year"}
            rows={5}
          />
          <p className="text-xs text-muted-foreground">One bullet per line.</p>
        </div>

        <div className="space-y-2">
          <Label>Metrics</Label>
          {metrics.map((metric, index) => (
            <div key={index} className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={metric.value}
                onChange={(e) => setMetric(index, "value", e.target.value)}
                placeholder="Value ($1.2M, 35, 3x)"
                aria-label={`Metric ${index + 1} value`}
                className="sm:max-w-40"
              />
              <Input
                value={metric.label}
                onChange={(e) => setMetric(index, "label", e.target.value)}
                placeholder="Label (revenue managed)"
                aria-label={`Metric ${index + 1} label`}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setMetrics((ms) => ms.filter((_, i) => i !== index))
                }
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setMetrics((ms) => [...ms, { value: "", label: "" }])
            }
          >
            Add metric
          </Button>
        </div>

        <Stories label="Project" items={projects} set={setProjects} />
        <Stories label="Challenge" items={challenges} set={setChallenges} />
        <Routine items={dayInLife} set={setDayInLife} />
        {live && (
          <p className="text-sm text-muted-foreground">
            Saving updates your public portfolio immediately.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            onClick={handleSave}
            disabled={isPending}
            className="w-full sm:w-auto"
          >
            {isPending ? "Saving..." : "Save chapter"}
          </Button>
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={isPending}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
