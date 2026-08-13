"use client";

export default function ConsensusPopup({
  title, accepted, myTeam, onAccept, onDismiss
}: {
  title: string;
  accepted: { acceptedX: boolean; acceptedO: boolean };
  myTeam: "X" | "O";
  onAccept: () => void;
  onDismiss: () => void;
}) {
  const myAccepted = myTeam === "X" ? accepted.acceptedX : accepted.acceptedO;

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 w-full max-w-xs text-center">
        <h3 className="font-extrabold mb-3">{title}</h3>
        <div className="flex justify-center gap-4 mb-4 text-sm">
          <span className={accepted.acceptedX ? "text-tagyellow" : "text-neutral-500"}>Team X {accepted.acceptedX ? "✓" : "…"}</span>
          <span className={accepted.acceptedO ? "text-tagyellow" : "text-neutral-500"}>Team O {accepted.acceptedO ? "✓" : "…"}</span>
        </div>
        {myAccepted ? (
          <p className="text-xs text-neutral-500 mb-3">Waiting for the other team…</p>
        ) : (
          <button onClick={onAccept} className="w-full py-2 rounded-lg bg-tagyellow text-black font-bold text-sm mb-2">Accept</button>
        )}
        <button onClick={onDismiss} className="text-xs text-neutral-500">Dismiss</button>
      </div>
    </div>
  );
}
