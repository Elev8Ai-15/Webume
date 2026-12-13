"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { QrCode, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function CopyLinkButton({ slug }: { slug: string }) {
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const link = () =>
    new URL("/p/" + encodeURIComponent(slug), window.location.origin).href;
  async function copy() {
    try {
      await navigator.clipboard.writeText(link());
      setMessage("Link copied.");
    } catch {
      setMessage(link());
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" onClick={copy}>
        Copy link
      </Button>
      <Dialog
        onOpenChange={(open) => {
          if (open) setUrl(link());
        }}
      >
        <DialogTrigger render={<Button variant="outline" />}>
          <QrCode /> QR code
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share your portfolio</DialogTitle>
            <DialogDescription className="break-all">{url}</DialogDescription>
          </DialogHeader>
          {url && (
            <QRCodeCanvas
              value={url}
              marginSize={4}
              ref={canvas}
              level="M"
              size={768}
              className="mx-auto h-auto! w-full! max-w-64"
              title="Public portfolio QR code"
            />
          )}
          <Button
            onClick={() => {
              if (!canvas.current) return;
              const a = document.createElement("a");
              a.href = canvas.current.toDataURL("image/png");
              a.download = `careerory-${slug}.png`;
              a.click();
            }}
          >
            <Download />
            Download PNG
          </Button>
          <p className="text-xs text-muted-foreground">
            Download a new code if you change your public address.
          </p>
        </DialogContent>
      </Dialog>
      <span role="status" className="break-all text-sm text-muted-foreground">
        {message}
      </span>
    </div>
  );
}
