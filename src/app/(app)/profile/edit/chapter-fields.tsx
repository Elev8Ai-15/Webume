"use client";
import type { CareerStory, DayInLifeEntry } from "@/lib/types/profile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function Stories({
  label,
  items,
  set,
}: {
  label: "Project" | "Challenge";
  items: CareerStory[];
  set: (next: CareerStory[]) => void;
}) {
  function patch(i: number, value: Partial<CareerStory>) {
    set(items.map((item, j) => (i === j ? { ...item, ...value } : item)));
  }
  return (
    <section className="space-y-3 border-t border-white/10 pt-5">
      <h3 className="text-xl">{label}s</h3>
      {items.map((item, i) => (
        <fieldset key={i} className="space-y-3 rounded-xl border p-4 text-sm">
          <legend className="px-1 text-primary">
            {label} {i + 1}
          </legend>
          <label className="block">
            Title
            <Input
              maxLength={160}
              value={item.title}
              onChange={(e) => patch(i, { title: e.target.value })}
            />
          </label>
          <label className="block">
            {label === "Project"
              ? "What you built or led"
              : "The obstacle and how you handled it"}
            <Textarea
              maxLength={1500}
              value={item.detail}
              onChange={(e) => patch(i, { detail: e.target.value })}
            />
          </label>
          <label className="block">
            Outcome (optional)
            <Textarea
              maxLength={600}
              value={item.outcome}
              onChange={(e) => patch(i, { outcome: e.target.value })}
            />
          </label>
          <Button
            variant="ghost"
            onClick={() => set(items.filter((_, j) => i !== j))}
          >
            Remove {label.toLowerCase()}
          </Button>
        </fieldset>
      ))}
      <Button
        variant="outline"
        disabled={items.length >= 15}
        onClick={() => set([...items, { title: "", detail: "", outcome: "" }])}
      >
        Add {label.toLowerCase()}
      </Button>
    </section>
  );
}

export function Routine({
  items,
  set,
}: {
  items: DayInLifeEntry[];
  set: (next: DayInLifeEntry[]) => void;
}) {
  function patch(i: number, value: Partial<DayInLifeEntry>) {
    set(items.map((item, j) => (i === j ? { ...item, ...value } : item)));
  }
  return (
    <section className="space-y-3 border-t border-white/10 pt-5">
      <h3 className="text-xl">A day in the role</h3>
      {items.map((item, i) => (
        <div key={i} className="flex flex-col gap-2 lg:flex-row">
          <Input
            className="lg:max-w-40"
            aria-label={`Time ${i + 1}`}
            placeholder="Morning"
            maxLength={80}
            value={item.time}
            onChange={(e) => patch(i, { time: e.target.value })}
          />
          <Textarea
            aria-label={`Activity ${i + 1}`}
            placeholder="What did you do?"
            maxLength={600}
            value={item.activity}
            onChange={(e) => patch(i, { activity: e.target.value })}
          />
          <Button
            variant="ghost"
            onClick={() => set(items.filter((_, j) => i !== j))}
          >
            Remove activity
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        disabled={items.length >= 30}
        onClick={() => set([...items, { time: "", activity: "" }])}
      >
        Add activity
      </Button>
    </section>
  );
}
