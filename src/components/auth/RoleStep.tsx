import { chooseRoleAction } from "@/app/auth/actions";
import { CardMessage, CardTitle, PlaceFields, primaryButtonClass, type Place } from "@/components/auth/parts";
import { RoleTiles } from "@/components/auth/RoleTiles";

/** Signed in without a role (first Google/Apple sign-in): choose one. Closing leaves the user signed in. */
export function RoleStep({ place, error }: { place: Place; error?: string }) {
  return (
    <form action={chooseRoleAction} className="flex flex-col gap-3.5">
      <PlaceFields {...place} />
      <CardTitle>What brings you to Needam?</CardTitle>
      {error ? <CardMessage tone="error">{error}</CardMessage> : null}
      <RoleTiles selected="BUYER" />
      <button type="submit" className={`${primaryButtonClass} mt-1`}>
        Continue
      </button>
    </form>
  );
}
