import { STATUS_TRANSITIONS } from "@/lib/constants";

/** True when an order may move from one status to another. */
export function canTransition(from: string, to: string): boolean {
  return STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}
