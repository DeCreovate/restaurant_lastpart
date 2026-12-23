import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";

export function SignOutButton({ className = "btn-ghost" }: { className?: string }) {
  return (
    <form action={signOutAction}>
      <button type="submit" className={className}>
        <LogOut className="h-4 w-4" aria-hidden /> Sign out
      </button>
    </form>
  );
}
