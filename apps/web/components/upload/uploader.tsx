"use client";

import React, { useCallback, useRef, useState } from "react";
import { FileText, LoaderCircle, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import { saveFile } from "@/lib/filestore";
import { Button, Input, Label, Select, Progress, Textarea } from "@/components/ui/core";
import { cn, uid } from "@/lib/utils";

export interface UploadResult {
  fileId: string;
  fileName: string;
  size: number;
  title: string;
  description: string;
  category: string;
}

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB keeps the in-browser demo friendly

/**
 * Inline upload panel: drag & drop + metadata + simulated save progress.
 * The PDF blob is stored in the browser's IndexedDB via lib/filestore so it
 * survives reloads, and can be previewed later from the record.
 */
export function Uploader({
  categories,
  placeholderTitle,
  onSaved,
  onCancel,
  className,
}: {
  categories: string[];
  placeholderTitle?: string;
  onSaved: (f: UploadResult) => void;
  onCancel?: () => void;
  className?: string;
}) {
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(categories[0] ?? "Lecture Notes");
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const accept = useCallback((f: File) => {
    const isPdf =
      f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast.error("Only PDF files are supported.");
      return;
    }
    if (f.size > MAX_BYTES) {
      toast.error("File is larger than 8 MB — try a smaller file.");
      return;
    }
    setFile(f);
    setTitle(f.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " "));
    setProgress(0);
  }, []);

  const save = async () => {
    if (!file) return;
    const trimmed = title.trim();
    if (!trimmed) {
      toast.error("Give the material a title.");
      return;
    }
    setSaving(true);
    const fileId = `f_${uid()}`;
    // Simulated upload progress, then a real local save
    for (let step = 1; step <= 5; step++) {
      setProgress(step * 20);
      await new Promise((r) => setTimeout(r, 130));
    }
    try {
      await saveFile({ id: fileId, name: file.name, type: file.type || "application/pdf", blob: file, addedAt: Date.now() });
      setProgress(100);
      onSaved({
        fileId,
        fileName: file.name,
        size: file.size,
        title: trimmed,
        description: description.trim(),
        category,
      });
      setFile(null);
      setTitle("");
      setDescription("");
      setProgress(0);
    } catch {
      toast.error("Could not store the file locally.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={cn("rounded-3xl border border-line bg-surface p-4", className)}>
      {!file ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) accept(dropped);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center transition-colors outline-none",
            dragging
              ? "border-accent bg-accent-soft"
              : "border-line-strong hover:border-accent-border hover:bg-sunken/50",
          )}
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-sunken text-accent">
            <UploadCloud className="size-5" />
          </span>
          <p className="text-[13px] font-medium text-ink">Drop a PDF here or click to browse</p>
          <p className="text-[11.5px] text-ink-faint">
            {placeholderTitle ?? "Lecture notes, past papers, summaries — max 8 MB"}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) accept(f);
              e.target.value = "";
            }}
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-lg border border-line bg-sunken/50 px-3 py-2.5">
            {saving ? (
              <LoaderCircle className="size-5 shrink-0 animate-spin text-accent" />
            ) : (
              <FileText className="size-5 shrink-0 text-danger" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-ink">{file.name}</p>
              <p className="text-[11px] text-ink-faint">{(file.size / 1024).toFixed(0)} KB</p>
            </div>
            {!saving ? (
              <button
                onClick={() => setFile(null)}
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-ink-faint hover:bg-surface hover:text-ink"
                aria-label="Remove selected file"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>

          {progress > 0 ? (
            <Progress value={progress} tone={progress >= 100 ? "success" : "accent"} />
          ) : null}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="up-title">Title</Label>
              <Input
                id="up-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 6 — Steam tables walkthrough"
              />
            </div>
            <div>
              <Label htmlFor="up-cat">Category</Label>
              <Select id="up-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="up-desc">Description (optional)</Label>
              <Textarea
                id="up-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this file about?"
                className="min-h-16"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            {onCancel ? (
              <Button variant="ghost" onClick={onCancel} disabled={saving}>
                Cancel
              </Button>
            ) : null}
            <Button onClick={save} disabled={saving || progress === 100}>
              {saving ? "Saving…" : "Add to my library"}
            </Button>
          </div>

          <p className="text-[10.5px] leading-relaxed text-ink-faint">
            The file stays in your browser (IndexedDB) — nothing is sent to a server. Clearing site
            data or resetting the workspace removes it.
          </p>
        </div>
      )}
    </div>
  );
}
