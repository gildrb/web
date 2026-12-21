import { announce } from "./announce.ts";
import { email } from "./site.ts";

/** Copies the address and says so through the live region; `c` anywhere does too (`keys.ts`). */
export async function copyEmail(): Promise<boolean> {
  const copied = await navigator.clipboard.writeText(email).then(
    () => true,
    () => false,
  );
  announce(copied ? "Email copied to clipboard" : "Email could not be copied");
  return copied;
}
