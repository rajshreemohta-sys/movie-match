"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Button } from "./Button";

export function QRShare({ joinUrl }: { joinUrl: string }) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  const getCanvas = () => canvasRef.current?.querySelector("canvas") ?? null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareError("Couldn't copy — long-press the link to copy it manually.");
    }
  };

  const handleShareImage = async () => {
    const canvas = getCanvas();
    if (!canvas) return;

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "movie-night-qr.png", { type: "image/png" });

      try {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: "Let's pick a movie tonight",
            text: `Scan this to join my movie night session: ${joinUrl}`,
          });
        } else if (navigator.share) {
          await navigator.share({ title: "Let's pick a movie tonight", url: joinUrl });
        } else {
          await handleCopy();
        }
      } catch {
        // user cancelled the share sheet — not an error worth surfacing
      }
    }, "image/png");
  };

  return (
    <div className="flex flex-col items-center gap-5 animate-pop-in">
      <div ref={canvasRef} className="rounded-3xl bg-white p-5 shadow-xl">
        <QRCodeCanvas value={joinUrl} size={220} level="M" />
      </div>
      <div className="flex flex-col items-center gap-3 w-full">
        <Button onClick={handleShareImage} className="w-full max-w-xs">
          Share QR code
        </Button>
        <button
          onClick={handleCopy}
          className="text-sm text-muted hover:text-foreground underline underline-offset-4"
        >
          {copied ? "Link copied!" : "Or copy the link instead"}
        </button>
        {shareError && <p className="text-xs text-pass">{shareError}</p>}
      </div>
    </div>
  );
}
