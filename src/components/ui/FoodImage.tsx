import Image from "next/image";
import { UtensilsCrossed } from "lucide-react";

/**
 * Shows the food photo, or a neutral placeholder when none has been uploaded yet.
 * Upload real photos from Admin > Menu (they are stored in Supabase Storage).
 */
export function FoodImage({
  src,
  alt,
  className = "",
  sizes = "(max-width: 640px) 50vw, 25vw",
  priority = false,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div
        className={`flex items-center justify-center bg-sand text-ink-soft/50 ${className}`}
        role="img"
        aria-label={`${alt} (photo coming soon)`}
      >
        <UtensilsCrossed className="h-8 w-8" aria-hidden />
      </div>
    );
  }
  return (
    <div className={`relative overflow-hidden bg-sand ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
    </div>
  );
}
