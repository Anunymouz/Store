import type { Role } from "@prisma/client";
import { ShoppingBag, Store, Container } from "lucide-react";

const TILES: { role: Role; title: string; sub: string; Icon: typeof Store }[] = [
  { role: "BUYER", title: "I want to buy", sub: "Shop, or post what I need", Icon: ShoppingBag },
  { role: "SELLER", title: "I sell", sub: "Answer requests and list items", Icon: Store },
  { role: "IMPORTER", title: "I import in bulk", sub: "Wholesale requests and demand data", Icon: Container },
];

/**
 * "What brings you to Needam?" as three radio tiles (name="role"); real radios, so they work without JS.
 * Nothing is preselected (a real choice; the radios are required and the server checks the role too);
 * `selected` only restores a choice the user already made, e.g. after an error.
 */
export function RoleTiles({ selected }: { selected?: Role }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">Your role</legend>
      {TILES.map(({ role, title, sub, Icon }) => (
        <label
          key={role}
          className="flex min-h-14 cursor-pointer items-center gap-3 rounded-[14px] border-[1.5px] border-ink/15 bg-white/70 px-3.5 py-2 transition-[border-color,background-color,box-shadow] hover:border-ink/35 has-[:checked]:border-teal has-[:checked]:bg-white has-[:checked]:shadow-[0_0_0_3px_rgba(11,122,111,.16)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal"
        >
          <input type="radio" name="role" value={role} defaultChecked={role === selected} required className="sr-only" />
          <Icon size={24} strokeWidth={1.8} className="shrink-0 text-teal" aria-hidden="true" />
          <span className="flex flex-col">
            <span className="text-[15px] font-bold">{title}</span>
            <span className="text-[13px] text-muted">{sub}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
