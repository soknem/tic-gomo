"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export default function ShareRoomModal({ roomId, onClose }: { roomId: string; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/rooms/${roomId}/invite`, { method: "POST" })
      .then((r) => r.json())
      .then((d) => setUrl(d.url));
  }, [roomId]);

  async function copy() {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 w-full max-w-xs text-center" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-extrabold mb-4">Invite to this room</h3>
        {url ? (
          <>
            <div className="bg-white p-3 rounded-xl inline-block mb-4">
              <QRCodeSVG value={url} size={160} />
            </div>
            <div className="flex gap-2">
              <input readOnly value={url} className="flex-1 text-xs bg-neutral-800 rounded-lg px-2 py-2 truncate" />
              <button onClick={copy} className="text-xs font-semibold px-3 py-2 rounded-lg bg-tagyellow text-black">
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
          </>
        ) : (
          <p className="text-sm text-neutral-500">Generating link…</p>
        )}
        <button onClick={onClose} className="mt-4 text-xs text-neutral-500">Close</button>
      </div>
    </div>
  );
}
