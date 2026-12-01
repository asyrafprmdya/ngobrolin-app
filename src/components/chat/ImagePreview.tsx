"use client";

import { X } from "lucide-react";

type ImagePreviewProps = {
  file: File;
  previewUrl: string;
  onRemove: () => void;
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ImagePreview({
  file,
  previewUrl,
  onRemove,
}: ImagePreviewProps) {
  return (
    <div className="mb-2 flex items-center gap-3 rounded-ui border border-white/10 bg-sidebar p-2.5">
      <img
        src={previewUrl}
        alt={file.name}
        className="h-14 w-14 shrink-0 rounded-ui border border-white/10 object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink-primary">
          {file.name}
        </p>
        <p className="text-xs text-ink-secondary">
          {formatFileSize(file.size)} · Caption opsional
        </p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Hapus lampiran gambar"
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-ui text-ink-secondary hover:bg-surface hover:text-ink-primary md:min-h-[32px] md:min-w-[32px]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}