"use client";

import { useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";

const BUCKET = "share-files"; // created in supabase/schema.sql
const MAX_MB = 20;

/** "Upload" button: stores the file in Supabase Storage and hands back its public URL. */
export function FileUpload({ accept, folder, onUploaded, label = "Upload" }: {
  accept: string;
  folder: string;
  onUploaded: (url: string) => void;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setError(null);
    if (file.size > MAX_MB * 1024 * 1024) return setError(`File is larger than ${MAX_MB} MB.`);
    setBusy(true);
    const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");
    const path = `${folder}/${Date.now()}-${safe}`;
    const supabase = getBrowserClient();
    const { error: err } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined });
    setBusy(false);
    if (err) return setError(`Upload failed: ${err.message}`);
    onUploaded(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
  };

  return (
    <span className="inline-flex flex-col">
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) upload(f);
        }}
      />
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn-outline whitespace-nowrap px-3">
        {busy ? "Uploading…" : label}
      </button>
      {error && <span className="mt-1 text-xs text-red-600">{error}</span>}
    </span>
  );
}
