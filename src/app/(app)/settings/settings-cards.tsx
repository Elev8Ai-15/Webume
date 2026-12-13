"use client";

import { useState, useTransition } from "react";
import { togglePublic } from "@/lib/actions/profile.actions";
import { updateSlug, clearPortfolio } from "@/lib/actions/settings.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CopyLinkButton } from "@/components/copy-link-button";

interface PublishCardProps {
  isPublic: boolean;
  slug: string | null;
}

export function PublishCard({ isPublic, slug }: PublishCardProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleToggle() {
    setError(null);
    startTransition(async () => {
      const result = await togglePublic(!isPublic);
      if (!result.success) setError(result.error);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Publish
          {isPublic ? (
            <Badge
              variant="outline"
              className="border-green-500 text-green-500"
            >
              Live
            </Badge>
          ) : (
            <Badge variant="outline">Private</Badge>
          )}
        </CardTitle>
        <CardDescription>
          {isPublic && slug
            ? `Your Careerory is live at /p/${slug}`
            : "Publishing shares your saved contact details, gallery, chapters and approved recommendations with anyone who has your link."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2">
        <Button
          onClick={handleToggle}
          disabled={isPending || (!isPublic && !slug)}
          variant={isPublic ? "outline" : "default"}
        >
          {isPending ? "Saving..." : isPublic ? "Make private" : "Publish"}
        </Button>
        {isPublic && slug && <CopyLinkButton slug={slug} />}
        {!slug && (
          <p className="text-sm text-muted-foreground">
            Set a public URL below before publishing.
          </p>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}

interface SlugCardProps {
  slug: string | null;
}

export function SlugCard({ slug }: SlugCardProps) {
  const [value, setValue] = useState(slug ?? "");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function handleSave() {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateSlug(value);
      if (result.success) {
        setSaved(true);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Public URL</CardTitle>
        <CardDescription>
          Choose the address where your Careerory lives.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setSaved(false);
            }}
            placeholder="your-name"
            className="max-w-xs"
            aria-label="Public URL slug"
          />
          <Button
            onClick={handleSave}
            disabled={isPending || !value.trim() || value.trim() === slug}
          >
            {isPending ? "Saving..." : "Save"}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground break-all">
          /p/{value.trim().toLowerCase() || "your-name"}
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {saved && <p className="text-sm text-green-500">Saved.</p>}
      </CardContent>
    </Card>
  );
}

export function DataCard() {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your career data</CardTitle>
        <CardDescription>
          Download your chapters, media links, milestones, recommendations and
          application drafts as JSON. The file contains personal information.
          Store it privately.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <a
          href="/api/export/portfolio"
          download
          className="text-sm font-medium text-primary underline"
        >
          Download portfolio data
        </a>
        <details className="mt-5 border-t pt-4 text-sm">
          <summary className="min-h-10 cursor-pointer text-destructive">
            Delete portfolio content
          </summary>
          <p className="max-w-2xl leading-relaxed text-muted-foreground">
            This permanently unpublishes and clears your profile, chapters,
            evidence links, milestones, invitations, recommendations, view count
            and tailored drafts. Your account, address, subscription and usage
            limits stay in place. Delete uploaded images from Gallery first if
            you want the files removed from storage. External documents and
            older hosted resume files stay with their hosts.
          </p>
          <label className="mt-4 block">
            Type DELETE MY PORTFOLIO to continue
            <Input
              className="mt-2 max-w-sm"
              autoComplete="off"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <Button
            className="mt-3"
            variant="destructive"
            disabled={pending || text !== "DELETE MY PORTFOLIO"}
            onClick={() => {
              if (
                !window.confirm(
                  "Permanently clear your portfolio data? This cannot be undone.",
                )
              )
                return;
              start(async () => {
                const r = await clearPortfolio(text);
                setMessage(r.success ? "Portfolio content cleared." : r.error);
                setText("");
              });
            }}
          >
            Permanently clear portfolio
          </Button>
          <p role="status" className="mt-3">
            {message}
          </p>
        </details>
      </CardContent>
    </Card>
  );
}
