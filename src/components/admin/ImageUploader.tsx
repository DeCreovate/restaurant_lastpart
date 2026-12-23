"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";

/** Picks an image, uploads it to Supabase Storage through our API, and reports the public URL. */
export function ImageUploader({
  value, onChange, folder = "menu", label = "Photo",
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  folder?: "menu" | "branding";
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("folder", folder);
      const response = await fetch("/api/admin/upload", { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Upload failed.");
      onChange(body.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex items-center gap-4">
        <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-sand">
          {value ? <Image src={value} alt="" fill sizes="96px" className="object-cover" /> : <ImagePlus className="h-6 w-6 text-ink-soft/60" aria-hidden />}
        </div>
        <div className="space-y-2">
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id={`upload-${folder}-${label}`}
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
          <label htmlFor={`upload-${folder}-${label}`} className="btn-secondary cursor-pointer">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ImagePlus className="h-4 w-4" aria-hidden />} {value ? "Replace" : "Upload"}
          </label>
          {value && <button type="button" onClick={() => onChange(null)} className="btn-ghost block !min-h-9 text-xs"><X className="mr-1 inline h-3 w-3" aria-hidden />Remove</button>}
          <p className="text-xs text-ink-soft">JPG, PNG or WebP, up to 3 MB.</p>
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
