"use client";

import { Globe } from "lucide-react";

import { ImageUploadField } from "@/components/shared/image-upload-field";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichTextEditor } from "@/components/ui/rich-text-editor";

interface ProductSeoCardProps {
  productName: string;
  productSlug: string;
  shortDescription: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  ogImage: string;
  onChange: (
    field: "metaTitle" | "metaDescription" | "metaKeywords" | "ogImage",
    value: string,
  ) => void;
}

export function ProductSeoCard({
  productName,
  productSlug,
  shortDescription,
  metaTitle,
  metaDescription,
  metaKeywords,
  ogImage,
  onChange,
}: ProductSeoCardProps) {
  const effectiveTitle = metaTitle.trim() || productName.trim() || "Product Title";
  const effectiveSlug = productSlug.trim() || "auto-generated-slug";
  const effectiveDescription =
    metaDescription.trim() ||
    shortDescription.trim() ||
    "Shop authentic gadgets and accessories in Bangladesh at OZYIN with fast Dhaka & nationwide delivery.";

  const titleLen = metaTitle.trim().length;
  const descLen = metaDescription.trim().length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Globe className="h-4 w-4 text-brand" />
          <span>Search Engine Optimization (Next.js SEO)</span>
        </CardTitle>
        <CardDescription>
          Controls OpenGraph metadata, Next.js page title/description, and Google search snippet.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Live Google SERP Preview */}
        <div className="rounded-xl border border-border bg-surface-muted/40 p-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Google Search Preview
          </p>
          <p className="truncate text-xs text-emerald-700">
            https://ozyin.com/products/{effectiveSlug}
          </p>
          <p className="mt-0.5 truncate text-base font-medium text-blue-700">
            {effectiveTitle} | OZYIN Bangladesh
          </p>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
            {effectiveDescription}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="seo-title">Meta Title (optional)</Label>
            <span
              className={`text-[11px] ${
                titleLen > 60 ? "text-amber-600" : "text-muted-foreground"
              }`}
            >
              {titleLen}/60 recommended
            </span>
          </div>
          <Input
            id="seo-title"
            value={metaTitle}
            maxLength={160}
            onChange={(e) => onChange("metaTitle", e.target.value)}
            placeholder={`${productName || "Product"} — Best Price in Bangladesh`}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="seo-desc">Meta Description (optional)</Label>
            <span
              className={`text-[11px] ${
                descLen > 160 ? "text-amber-600" : "text-muted-foreground"
              }`}
            >
              {descLen}/160 recommended
            </span>
          </div>
          <RichTextEditor
            id="seo-desc"
            compact
            outputFormat="text"
            value={metaDescription}
            maxLength={160}
            onChange={(val) => onChange("metaDescription", val)}
            placeholder="Concise search summary with warranty, specs & fast BD delivery..."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="seo-keywords">SEO Keywords (comma-separated)</Label>
            <Input
              id="seo-keywords"
              value={metaKeywords}
              maxLength={300}
              onChange={(e) => onChange("metaKeywords", e.target.value)}
              placeholder="wireless earbuds, anc, bluetooth bd"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Custom OG Social Share Image (optional)</Label>
            <ImageUploadField
              folder="seo"
              value={ogImage}
              onChange={(next) => onChange("ogImage", next.url)}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
