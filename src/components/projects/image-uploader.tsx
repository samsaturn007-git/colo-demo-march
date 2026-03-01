"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { X, Upload, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";

interface ImageUploaderProps {
  images: { file: File; preview: string }[];
  onImagesChange: (images: { file: File; preview: string }[]) => void;
  maxImages?: number;
}

export function ImageUploader({
  images,
  onImagesChange,
  maxImages = 10,
}: ImageUploaderProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const remaining = maxImages - images.length;
      const newFiles = acceptedFiles.slice(0, remaining).map((file) => ({
        file,
        preview: URL.createObjectURL(file),
      }));
      onImagesChange([...images, ...newFiles]);
    },
    [images, maxImages, onImagesChange]
  );

  const removeImage = (index: number) => {
    const updated = [...images];
    URL.revokeObjectURL(updated[index].preview);
    updated.splice(index, 1);
    onImagesChange(updated);
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/*": [".png", ".jpg", ".jpeg", ".webp"],
    },
    maxFiles: maxImages - images.length,
    disabled: images.length >= maxImages,
  });

  return (
    <div className="space-y-5">
      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-300 ${
          isDragActive
            ? "border-pink-400 bg-pink-50/80 dark:bg-pink-500/[0.06] shadow-[0_0_0_4px_rgba(236,72,153,0.08)]"
            : "border-slate-200 dark:border-slate-700 hover:border-pink-300 dark:hover:border-pink-500/30 hover:bg-pink-50/30 dark:hover:bg-pink-500/[0.02]"
        } ${images.length >= maxImages ? "opacity-50 cursor-not-allowed" : ""}`}
      >
        <input {...getInputProps()} />
        <div className={`w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center transition-colors ${
          isDragActive
            ? "bg-pink-100 dark:bg-pink-500/20"
            : "bg-slate-100 dark:bg-slate-800"
        }`}>
          {isDragActive ? (
            <ImagePlus className="w-6 h-6 text-pink-500" />
          ) : (
            <Upload className="w-6 h-6 text-slate-400" />
          )}
        </div>
        {isDragActive ? (
          <p className="text-pink-600 dark:text-pink-400 font-semibold">Drop images here...</p>
        ) : (
          <>
            <p className="font-semibold text-slate-700 dark:text-slate-200">
              Drag & drop product images here, or{" "}
              <span className="text-pink-500">click to browse</span>
            </p>
            <p className="text-sm text-slate-400 dark:text-slate-500 mt-1.5">
              PNG, JPG, WebP up to 10MB each
            </p>
          </>
        )}
        {/* Progress indicator */}
        <div className="mt-4 flex items-center justify-center gap-2">
          <div className="flex gap-1">
            {[...Array(maxImages)].map((_, i) => (
              <div
                key={i}
                className={`w-2 h-2 rounded-full transition-colors ${
                  i < images.length
                    ? "bg-pink-500"
                    : "bg-slate-200 dark:bg-slate-700"
                }`}
              />
            ))}
          </div>
          <span className="text-xs font-semibold text-slate-400">
            {images.length}/{maxImages}
          </span>
        </div>
      </div>

      {/* Image previews */}
      <AnimatePresence>
        {images.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3"
          >
            {images.map((img, index) => (
              <motion.div
                key={img.preview}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                className="relative group rounded-xl overflow-hidden border border-slate-200/70 dark:border-slate-700/60 aspect-square shadow-sm hover:shadow-md transition-shadow"
              >
                <Image
                  src={img.preview}
                  alt={`Upload ${index + 1}`}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2 w-7 h-7 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 hover:bg-black/80 border-0 shadow-sm"
                  onClick={() => removeImage(index)}
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
                <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/50 backdrop-blur-sm rounded-md text-[10px] font-semibold text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  {index + 1}
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
