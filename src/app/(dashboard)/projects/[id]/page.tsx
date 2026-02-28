"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  FileText,
  Sparkles,
  Megaphone,
  Check,
  ArrowRight,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Project } from "@/types";

export default function ProjectDetailPage() {
  const { id } = useParams();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        toast.error(error.message);
      } else {
        setProject(data);
      }
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!project) {
    return <div className="text-center py-16">Project not found</div>;
  }

  const brand = project.brand_data;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">{project.name}</h1>
        {brand && (
          <p className="text-muted-foreground mt-1">
            {brand.industry} &middot; {brand.tone} tone
          </p>
        )}
      </div>

      {/* Quick actions */}
      <div className="grid gap-3 md:grid-cols-3">
        <Link href={`/funnels?project=${project.id}`}>
          <Card className="hover:border-indigo-200 dark:hover:border-indigo-800 transition-colors cursor-pointer h-full">
            <CardContent className="flex items-center gap-3 py-4">
              <FileText className="w-8 h-8 text-blue-500" />
              <div>
                <p className="font-semibold">Generate Landing Page</p>
                <p className="text-sm text-muted-foreground">AI-powered pages</p>
              </div>
              <ArrowRight className="w-4 h-4 ml-auto text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
        <Link href={`/creatives?project=${project.id}`}>
          <Card className="hover:border-indigo-200 dark:hover:border-indigo-800 transition-colors cursor-pointer h-full">
            <CardContent className="flex items-center gap-3 py-4">
              <Sparkles className="w-8 h-8 text-purple-500" />
              <div>
                <p className="font-semibold">Generate Ad Creatives</p>
                <p className="text-sm text-muted-foreground">Images & copy</p>
              </div>
              <ArrowRight className="w-4 h-4 ml-auto text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
        <Link href={`/campaigns?project=${project.id}`}>
          <Card className="hover:border-indigo-200 dark:hover:border-indigo-800 transition-colors cursor-pointer h-full">
            <CardContent className="flex items-center gap-3 py-4">
              <Megaphone className="w-8 h-8 text-orange-500" />
              <div>
                <p className="font-semibold">Create Campaign</p>
                <p className="text-sm text-muted-foreground">Plan & export</p>
              </div>
              <ArrowRight className="w-4 h-4 ml-auto text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Brand Profile */}
      {brand && (
        <Card>
          <CardHeader>
            <CardTitle>Brand Profile</CardTitle>
            <CardDescription>AI-generated brand identity from your images</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-xs uppercase text-muted-foreground font-medium">Industry</p>
                <p className="font-medium">{brand.industry}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground font-medium">Tone</p>
                <p className="font-medium">{brand.tone}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground font-medium">Target Audience</p>
                <p className="font-medium">{brand.target_audience}</p>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground font-medium">Mood</p>
                <p className="font-medium">{brand.mood}</p>
              </div>
            </div>

            <Separator />

            <div>
              <p className="text-xs uppercase text-muted-foreground font-medium mb-2">Description</p>
              <p>{brand.product_description}</p>
            </div>

            {brand.colors && brand.colors.length > 0 && (
              <div>
                <p className="text-xs uppercase text-muted-foreground font-medium mb-2">Brand Colors</p>
                <div className="flex gap-3">
                  {brand.colors.map((color) => (
                    <div key={color} className="text-center">
                      <div
                        className="w-12 h-12 rounded-lg border shadow-sm"
                        style={{ backgroundColor: color }}
                      />
                      <span className="text-xs text-muted-foreground mt-1 block">{color}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {brand.usps && brand.usps.length > 0 && (
              <div>
                <p className="text-xs uppercase text-muted-foreground font-medium mb-2">Unique Selling Points</p>
                <ul className="space-y-1.5">
                  {brand.usps.map((usp, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <Check className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                      {usp}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Uploaded Images */}
      {project.uploaded_images && project.uploaded_images.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Uploaded Images</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {project.uploaded_images.map((url, i) => (
                <div key={i} className="relative aspect-square rounded-lg overflow-hidden border">
                  <Image src={url} alt={`Product ${i + 1}`} fill className="object-cover" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
