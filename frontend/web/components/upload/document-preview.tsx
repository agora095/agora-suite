"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, FileWarning } from "lucide-react";
import { getFile, fileUrl } from "@/lib/filestore";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/overlay";
import { Button } from "@/components/ui/core";
import type { CourseMaterial } from "@/lib/types";

/**
 * One preview dialog for every document kind in the demo:
 *  - an uploaded PDF (fileId → Blob → object URL in an <iframe>)
 *  - a seeded in-app document (previewPages text, paginated)
 *  - an external link
 */
export function DocumentPreview({
  title,
  subtitle,
  material,
  fileId,
  fileName,
  url,
  onPageChange,
}: {
  title: string;
  subtitle?: string;
  material?: CourseMaterial;
  fileId?: string;
  fileName?: string;
  url?: string;
  onPageChange?: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [page, setPage] = useState(0);

  const pages = material?.previewPages ?? [];

  // Resolve uploaded file when present
  useEffect(() => {
    let created: string | null = null;
    if (fileId) {
      getFile(fileId)
        .then((rec) => {
          if (rec) {
            const u = fileUrl(rec);
            setBlobUrl(u);
            created = u;
          } else {
            setMissing(true);
          }
        })
        .catch(() => setMissing(true));
    }
    return () => {
      if (created) URL.revokeObjectURL(created);
    };
  }, [fileId]);

  const mode: "pdf" | "pages" | "link" | "missing" = fileId
    ? blobUrl
      ? "pdf"
      : missing
        ? "missing"
        : "pages" // loading state renders inside pages shell
    : url && !pages.length
      ? "link"
      : pages.length
        ? "pages"
        : "missing";

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) onPageChange?.(); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="truncate">{title}</span>
          </DialogTitle>
          <DialogDescription className="mt-0.5">
            {subtitle ?? (fileId && fileName ? `${fileName} · uploaded in this workspace` : "Document preview")}
          </DialogDescription>
        </DialogHeader>

        {mode === "pdf" && blobUrl ? (
          <iframe
            src={blobUrl}
            title={title}
            className="h-[60vh] w-full rounded-lg border border-line bg-white"
          />
        ) : null}

        {mode === "pages" ? (
          <div>
            <div className="min-h-[45vh] whitespace-pre-wrap rounded-lg border border-line bg-white p-5 font-mono text-[13px] leading-relaxed text-ink sm:text-[13.5px]">
              {pages[page] ?? "Loading…"}
            </div>
            {pages.length > 1 ? (
              <div className="mt-3 flex items-center justify-between">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                >
                  <ChevronLeft className="size-3.5" /> Previous
                </Button>
                <span className="text-[12px] tabular-nums text-ink-faint">
                  Page {page + 1} of {pages.length}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPage((p) => Math.min(pages.length - 1, p + 1))}
                  disabled={page >= pages.length - 1}
                >
                  Next <ChevronRight className="size-3.5" />
                </Button>
              </div>
            ) : null}
            <p className="mt-2 text-[11px] text-ink-faint">
              Preview of the document content.
            </p>
          </div>
        ) : null}

        {mode === "link" && url ? (
          <div className="rounded-lg border border-line bg-sunken/50 p-5 text-center">
            <ExternalLink className="mx-auto size-6 text-accent" />
            <p className="mt-2 text-[13px] font-medium text-ink">External reading list</p>
            <p className="mt-1 break-all text-[12px] text-ink-faint">{url}</p>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-accent px-3.5 text-sm font-medium text-[color:var(--on-accent)] hover:bg-accent-hover"
            >
              Open in new tab <ExternalLink className="size-3.5" />
            </a>
          </div>
        ) : null}

        {mode === "missing" ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong px-6 py-10 text-center">
            <FileWarning className="size-6 text-warn-ink" />
            <p className="text-[13.5px] font-medium text-ink">File not found on this device</p>
            <p className="max-w-sm text-[12.5px] leading-relaxed text-ink-faint">
              Uploaded files live in your browser storage. If this file was uploaded before you
              cleared site data or reset the workspace, re-upload it to preview again.
            </p>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
