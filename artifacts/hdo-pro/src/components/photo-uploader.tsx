import { useRef, useState, useCallback } from "react";
import { Camera, Loader2 } from "lucide-react";

interface PhotoUploaderProps {
  currentUrl?: string | null;
  onUploaded: (objectPath: string) => void;
  size?: "sm" | "lg";
  shape?: "circle" | "square";
  placeholder?: string;
}

async function uploadPhoto(file: File): Promise<string> {
  const res = await fetch("/api/storage/uploads/request-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "image/jpeg" }),
  });
  if (!res.ok) throw new Error("Failed to get upload URL");
  const { uploadURL, objectPath } = await res.json();

  const put = await fetch(uploadURL, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type || "image/jpeg" },
  });
  if (!put.ok) throw new Error("Failed to upload file");

  return objectPath as string;
}

export function PhotoUploader({
  currentUrl,
  onUploaded,
  size = "lg",
  shape = "circle",
  placeholder,
}: PhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = (ev) => setPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    setIsUploading(true);
    try {
      const objectPath = await uploadPhoto(file);
      onUploaded(objectPath);
    } catch (err) {
      console.error("Upload failed:", err);
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  }, [onUploaded]);

  const imgSrc = preview ?? (currentUrl ? `/api/storage${currentUrl}` : null);
  const sizeClasses = size === "lg" ? "w-20 h-20 text-2xl" : "w-10 h-10 text-sm";
  const shapeClass = shape === "circle" ? "rounded-full" : "rounded-xl";

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      disabled={isUploading}
      className={`relative group ${sizeClasses} ${shapeClass} overflow-hidden bg-primary/10 flex items-center justify-center flex-shrink-0 border-2 border-transparent hover:border-primary/50 transition-all`}
    >
      {imgSrc ? (
        <img src={imgSrc} alt="photo" className="w-full h-full object-cover" />
      ) : (
        <span className="text-primary font-semibold select-none">{placeholder ?? "?"}</span>
      )}

      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
        {isUploading ? (
          <Loader2 className="w-4 h-4 text-white animate-spin" />
        ) : (
          <Camera className="w-4 h-4 text-white" />
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFile}
      />
    </button>
  );
}
