import Image from "next/image";
import Link from "next/link";

/** Logo + name. Uses the uploaded logo when there is one, otherwise a monogram. */
export function Brand({
  name,
  logoUrl,
  href = "/",
  light = false,
}: {
  name: string;
  logoUrl: string | null;
  href?: string;
  light?: boolean;
}) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      {logoUrl ? (
        <Image src={logoUrl} alt="" width={36} height={36} className="h-9 w-9 rounded-md object-cover" />
      ) : (
        <span
          aria-hidden
          className="flex h-9 w-9 items-center justify-center rounded-md bg-brand font-display text-lg font-bold text-white"
        >
          {name.charAt(0).toUpperCase()}
        </span>
      )}
      <span className={`font-display text-xl font-semibold ${light ? "text-white" : "text-ink"}`}>{name}</span>
    </Link>
  );
}
