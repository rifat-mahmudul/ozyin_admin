"use client";

import { Film, ImagePlus, Loader2, Plus, Trash2, UploadCloud } from "lucide-react";
import { ChangeEvent, DragEvent, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/lib/api-client";
import {
  MediaUploadFolder,
  uploadMediaImage,
} from "@/services/catalog.service";
import type { MediaKind } from "@/types/api";

export function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov)(?:\?|#|$)/i.test(url);
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

interface ImageUploadFieldProps {
  value: string;
  publicId?: string;
  mediaType?: MediaKind;
  folder: MediaUploadFolder;
  acceptMedia?: "image" | "media";
  onChange: (next: {
    url: string;
    publicId?: string;
    mediaType?: MediaKind;
  }) => void;
  label?: string;
}

export function ImageUploadField({
  value,
  mediaType,
  folder,
  acceptMedia = "image",
  onChange,
  label,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const processFile = async (file: File) => {
    setUploadError(null);
    setUploading(true);
    try {
      const kind = acceptMedia === "image" ? "image" : "auto";
      const uploaded = await uploadMediaImage(file, folder, kind);
      onChange({
        url: uploaded.url,
        publicId: uploaded.publicId,
        mediaType: uploaded.mediaType ?? (isVideoUrl(uploaded.url) ? "VIDEO" : "IMAGE"),
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setUploadError(error.message);
      } else {
        setUploadError("Upload failed. Please check file size and format.");
      }
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const safeValue = isSafeHttpUrl(value) ? value : "";
  const previewIsVideo =
    mediaType === "VIDEO" || (Boolean(safeValue) && isVideoUrl(safeValue));

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`space-y-2.5 rounded-xl transition-colors ${
        dragOver ? "ring-2 ring-brand/50 bg-brand-soft/30 p-2" : ""
      }`}
    >
      {label && (
        <p className="text-xs font-medium text-foreground">{label}</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="url"
          placeholder={
            acceptMedia === "media"
              ? "Paste photo/video URL or upload file..."
              : "Paste image URL or upload file..."
          }
          value={value}
          onChange={(e) => {
            const nextVal = e.target.value;
            if (nextVal.trim() && !isSafeHttpUrl(nextVal)) {
              setUploadError("External media URLs must start with http:// or https://.");
            } else {
              setUploadError(null);
            }
            onChange({
              url: nextVal,
              publicId: undefined,
              mediaType: isVideoUrl(nextVal) ? "VIDEO" : "IMAGE",
            });
          }}
        />
        <input
          ref={inputRef}
          type="file"
          accept={
            acceptMedia === "media"
              ? "image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime"
              : "image/jpeg,image/png,image/webp,image/avif"
          }
          onChange={handleFileChange}
          className="hidden"
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="shrink-0"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Uploading...</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-4 w-4 text-brand" />
              <span>{acceptMedia === "media" ? "Upload Photo/Video" : "Upload Photo"}</span>
            </>
          )}
        </Button>
      </div>

      {uploadError && <p className="text-xs font-medium text-red-600">{uploadError}</p>}

      {safeValue && (
        <div className="flex items-center justify-between rounded-lg border border-border bg-surface-muted/50 p-2">
          <div className="flex min-w-0 items-center gap-3">
            {previewIsVideo ? (
              <video
                src={safeValue}
                controls
                muted
                className="h-12 w-16 shrink-0 rounded-md border border-border bg-black object-cover"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={safeValue}
                alt="Preview"
                className="h-11 w-11 shrink-0 rounded-md border border-border bg-white object-cover"
              />
            )}
            <div className="min-w-0">
              {previewIsVideo && (
                <Badge variant="default" className="mb-0.5 text-[10px]">
                  VIDEO
                </Badge>
              )}
              <p className="truncate font-mono text-xs text-muted-foreground">
                {value}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() =>
              onChange({ url: "", publicId: undefined, mediaType: "IMAGE" })
            }
            aria-label="Clear media"
          >
            <Trash2 className="h-4 w-4 text-zinc-500" />
          </Button>
        </div>
      )}
    </div>
  );
}

interface ProductMediaDropzoneProps {
  folder?: MediaUploadFolder;
  onAddMedia: (media: {
    url: string;
    publicId?: string;
    mediaType: MediaKind;
  }) => Promise<void> | void;
}

export function ProductMediaDropzone({
  folder = "products",
  onAddMedia,
}: ProductMediaDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const uploadBatch = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    setError(null);
    setUploadingCount(list.length);

    for (const file of list) {
      try {
        const uploaded = await uploadMediaImage(file, folder, "auto");
        await onAddMedia({
          url: uploaded.url,
          publicId: uploaded.publicId,
          mediaType:
            uploaded.mediaType ??
            (file.type.startsWith("video/") ? "VIDEO" : "IMAGE"),
        });
      } catch (err) {
        setError(
          err instanceof ApiClientError
            ? `${file.name}: ${err.message}`
            : `Failed to upload ${file.name}.`,
        );
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleAddExternalUrl = async () => {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    if (!isSafeHttpUrl(trimmed)) {
      setError("External media URL must start with http:// or https://.");
      return;
    }
    setError(null);
    try {
      await onAddMedia({
        url: trimmed,
        mediaType: isVideoUrl(trimmed) ? "VIDEO" : "IMAGE",
      });
      setManualUrl("");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to attach media URL.",
      );
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) {
            void uploadBatch(e.dataTransfer.files);
          }
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-all ${
          dragOver
            ? "border-brand bg-brand-soft/40"
            : "border-border bg-surface-subtle/50 hover:border-brand/50 hover:bg-surface-subtle"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime"
          onChange={(e) => {
            if (e.target.files?.length) {
              void uploadBatch(e.target.files);
            }
          }}
          className="hidden"
        />

        {uploadingCount > 0 ? (
          <div className="flex items-center gap-2 text-sm font-semibold text-brand">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Uploading {uploadingCount} file(s)...</span>
          </div>
        ) : (
          <>
            <div className="mb-2 flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1.5 text-brand">
              <UploadCloud className="h-4 w-4" />
              <Film className="h-4 w-4" />
            </div>
            <p className="text-sm font-semibold text-foreground">
              Drop product photos or videos here, or click to select
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Supports multiple Photos (JPEG, PNG, WebP, AVIF up to 5MB) &amp; Videos (MP4, WebM, MOV up to 50MB)
            </p>
          </>
        )}
      </div>

      {/* Optional direct external media URL input */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="url"
          value={manualUrl}
          onChange={(e) => setManualUrl(e.target.value)}
          placeholder="Or paste an external photo / video URL (https://...)"
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleAddExternalUrl()}
          disabled={!manualUrl.trim()}
          className="shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add URL</span>
        </Button>
      </div>

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
