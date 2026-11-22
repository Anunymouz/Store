import { ConsoleSmsSender } from "./console";
import type { SmsSender } from "./types";

export type { SmsSender } from "./types";
export { ConsoleSmsSender } from "./console";

let sender: SmsSender | undefined;

/** Returns the process-wide SMS sender. Swap in a real provider here later. */
export function getSmsSender(): SmsSender {
  sender ??= new ConsoleSmsSender();
  return sender;
}
