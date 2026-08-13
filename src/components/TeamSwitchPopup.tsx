"use client";

export default function TeamSwitchPopup({
  targetTeam,
  acceptedX,
  acceptedO,
  myTeam,
  isRequester,
  onAccept,
  onDismiss
}: {
  targetTeam: "X" | "O";
  acceptedX: boolean;
  acceptedO: boolean;
  myTeam: "X" | "O";
  isRequester: boolean;
  onAccept: () => void;
  onDismiss: () => void;
}) {
  const canAccept = !isRequester && myTeam === targetTeam;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/65 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-800 bg-neutral-900 p-5 shadow-2xl">
        <h3 className="text-lg font-extrabold">Switch to Team {targetTeam}?</h3>
        <p className="mt-1 text-sm text-neutral-400">
          Both teams must confirm before the switch happens.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className={`rounded-xl border p-3 text-center text-sm ${acceptedX ? "border-tagyellow/60 text-tagyellow" : "border-neutral-800 text-neutral-500"}`}>
            Team X<br /><span className="text-xs">{acceptedX ? "Confirmed ✓" : "Waiting…"}</span>
          </div>
          <div className={`rounded-xl border p-3 text-center text-sm ${acceptedO ? "border-marko/60 text-marko" : "border-neutral-800 text-neutral-500"}`}>
            Team O<br /><span className="text-xs">{acceptedO ? "Confirmed ✓" : "Waiting…"}</span>
          </div>
        </div>
        {canAccept && (
          <button onClick={onAccept} className="mt-4 w-full rounded-xl bg-tagyellow py-2.5 text-sm font-extrabold text-black">
            Confirm switch
          </button>
        )}
        {isRequester && (
          <p className="mt-4 text-center text-xs text-neutral-500">Waiting for Team {targetTeam} to confirm…</p>
        )}
        <button onClick={onDismiss} className="mt-3 w-full py-2 text-xs text-neutral-500">Close</button>
      </div>
    </div>
  );
}
