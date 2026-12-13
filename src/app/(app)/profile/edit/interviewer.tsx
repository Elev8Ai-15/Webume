"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Mic, Square, AudioLines, WandSparkles } from "lucide-react";
import {
  interviewTopics,
  type Topic,
  type InterviewDraft,
} from "@/lib/ai/interview";
import { draftAnswer } from "@/lib/actions/interview.actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

type Recognition = {
  lang: string;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onerror: () => void;
  onend: () => void;
  onresult: (event: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
const labels: Record<Topic, string> = {
  projects: "Project",
  challenges: "Challenge",
  responsibilities: "Responsibility",
  dayInLife: "Daily routine",
  description: "Role overview",
};

export function Interviewer({
  provider,
  insert,
}: {
  provider: string | null;
  insert: (topic: Topic, draft: InterviewDraft) => void;
}) {
  const [topic, setTopic] = useState<Topic>("projects");
  const [answer, setAnswer] = useState("");
  const [draft, setDraft] = useState<InterviewDraft>();
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [listening, setListening] = useState(false);
  const speech = useRef<Recognition | null>(null);
  useEffect(
    () => () => {
      const current = speech.current;
      speech.current = null;
      current?.abort();
    },
    [],
  );
  const story = topic === "projects" || topic === "challenges";
  function dictate() {
    setNote("");
    if (speech.current) {
      speech.current.stop();
      return;
    }
    const w = window as SpeechWindow;
    const Engine = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Engine) {
      setNote(
        "Dictation is unavailable here. Type your answer or use your keyboard microphone.",
      );
      return;
    }
    const mic = new Engine();
    speech.current = mic;
    mic.lang = "en-US";
    mic.continuous = true;
    mic.onresult = ({ results, resultIndex }) => {
      if (speech.current !== mic) return;
      for (let i = resultIndex; i < results.length; i++) {
        const entry = results[i];
        if (entry.isFinal)
          setAnswer((old) =>
            (old + " " + entry[0].transcript).trim().slice(0, 4000),
          );
      }
    };
    mic.onend = () => {
      if (speech.current === mic) {
        speech.current = null;
        setListening(false);
      }
    };
    mic.onerror = () => {
      if (speech.current === mic) {
        setNote(
          "Dictation stopped. Check microphone permission or type your answer.",
        );
        mic.onend();
      }
    };
    try {
      mic.start();
      setListening(true);
    } catch {
      mic.onerror();
    }
  }
  function help() {
    setNote("");
    start(async () => {
      try {
        const result = await draftAnswer(topic, answer);
        if (!result.success) {
          setNote(result.error);
          return;
        }
        setDraft(result.data);
      } catch {
        setNote("The interviewer couldn’t connect. Your answer is still here.");
      }
    });
  }
  return (
    <section
      className="workspace-feature space-y-4 p-4 sm:p-6"
      aria-label="Career interviewer"
    >
      <p className="portfolio-eyebrow flex items-center gap-2">
        <AudioLines size={18} aria-hidden /> Career interviewer
      </p>
      <fieldset
        disabled={pending || listening}
        className="flex flex-wrap gap-2"
      >
        <legend className="sr-only">Choose a topic</legend>
        {(Object.keys(labels) as Topic[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={topic === k}
            className="min-h-10 cursor-pointer rounded-full border border-white/15 px-3 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10"
            onClick={() => {
              setTopic(k);
              setDraft(undefined);
              setNote("");
            }}
          >
            {labels[k]}
          </button>
        ))}
      </fieldset>
      <label
        htmlFor="answer"
        className="block max-w-2xl font-heading text-xl leading-snug sm:text-2xl"
      >
        {interviewTopics[topic]}
      </label>
      <Textarea
        id="answer"
        placeholder="Tell the story in your own words…"
        value={answer}
        rows={4}
        maxLength={4000}
        disabled={pending}
        onChange={(e) => {
          setAnswer(e.target.value);
          setNote("");
        }}
      />
      <p className="text-xs leading-relaxed text-muted-foreground">
        Your browser may send audio to its speech service.{" "}
        {provider
          ? `Drafting sends this answer to ${provider}. Five drafts per 24 hours.`
          : "AI drafting is offline. You can still dictate or type."}{" "}
        Leave out confidential information.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} variant="outline" onClick={dictate}>
          {listening ? (
            <>
              <Square /> Stop dictation
            </>
          ) : (
            <>
              <Mic /> Dictate
            </>
          )}
        </Button>
        {provider && (
          <Button
            onClick={help}
            disabled={listening || pending || answer.trim().length < 12}
          >
            <WandSparkles />
            {pending ? "Drafting…" : "Draft with AI"}
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={pending || listening || !answer.trim()}
          onClick={() =>
            setDraft({
              title: "",
              detail: answer.trim(),
              outcome: "",
              followUp: "",
            })
          }
        >
          Use my words
        </Button>
      </div>
      <p className="text-sm" role="status">
        {listening ? "Listening…" : note}
      </p>
      {draft && (
        <fieldset
          className="space-y-3 border-t border-white/10 pt-5"
          disabled={pending || listening}
        >
          <h3 className="text-xl">Review the wording</h3>
          {draft.followUp && (
            <p className="text-sm text-muted-foreground">
              {draft.followUp} You can expand your answer above and draft again.
            </p>
          )}
          {(story || topic === "dayInLife") && (
            <label className="block text-sm">
              {story ? "Story title" : "Time of day (optional)"}
              <Input
                value={draft.title}
                maxLength={story ? 160 : 80}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
          )}
          <label className="block text-sm">
            Your contribution
            <Textarea
              value={draft.detail}
              onChange={(e) => setDraft({ ...draft, detail: e.target.value })}
            />
          </label>
          {story && (
            <label className="block text-sm">
              Outcome (optional)
              <Textarea
                maxLength={600}
                value={draft.outcome}
                onChange={(e) =>
                  setDraft({ ...draft, outcome: e.target.value })
                }
              />
            </label>
          )}
          <p className="text-xs text-muted-foreground">
            Check every claim. This adds text to the form below. Save the
            chapter when you’re ready.
          </p>
          <Button
            disabled={!draft.detail.trim() || (story && !draft.title.trim())}
            onClick={() => {
              insert(topic, draft);
              setAnswer("");
              setDraft(undefined);
              setNote(
                "Added to this form. Review the chapter below before saving.",
              );
            }}
          >
            Add to {labels[topic].toLowerCase()}
          </Button>
        </fieldset>
      )}
    </section>
  );
}
