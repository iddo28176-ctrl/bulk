"use client";

import { useRef, useState, useTransition } from "react";
import { inviteToGuild, uploadGuildFlag } from "@/app/guild-actions";
import { Button, useDoneFlash } from "./ui/Button";
import { useToast } from "./ui/Toast";

/** Upload a photo as the guild flag: cropped to 3:2 and shrunk in the browser first. */
export function FlagUpload({ guildId }: { guildId: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [ok, setOk] = useState<object | null>(null);
  const done = useDoneFlash(ok);
  const toast = useToast();

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      const W = 360;
      const H = 240;
      const scale = Math.max(W / bmp.width, H / bmp.height);
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, (W - bmp.width * scale) / 2, (H - bmp.height * scale) / 2, bmp.width * scale, bmp.height * scale);
      bmp.close();
      const enc = (t: string) => new Promise<Blob | null>((r) => c.toBlob(r, t, 0.85));
      let blob = await enc("image/webp");
      if (!blob || blob.type !== "image/webp") blob = await enc("image/jpeg");
      if (!blob) throw new Error();
      const fd = new FormData();
      fd.set("flag", new File([blob], "flag", { type: blob.type }));
      start(async () => {
        const res = await uploadGuildFlag(guildId, fd);
        if (res?.error) toast.error(res.error);
        else setOk({});
      });
    } catch {
      toast.error("Couldn't read that image. Try a JPG or PNG.");
    }
  }

  return (
    <>
      <input ref={input} type="file" accept="image/*" hidden onChange={onPick} />
      <Button busy={pending} done={done} busyLabel="Uploading…" doneLabel="Uploaded" onClick={() => input.current?.click()}>
        📷 Upload a photo as the flag
      </Button>
    </>
  );
}

/** Leader/officers: pick someone who isn't in a guild yet and invite them. */
export function InvitePicker({ guildId, people }: { guildId: number; people: { id: number; name: string; username: string }[] }) {
  const [sel, setSel] = useState<string>("");
  const [pending, start] = useTransition();
  const [ok, setOk] = useState<object | null>(null);
  const done = useDoneFlash(ok);
  const toast = useToast();
  if (people.length === 0) return <p className="muted small-text">Everyone is already in a guild or invited.</p>;
  return (
    <div className="invite-row">
      <select value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Person to invite">
        <option value="">Choose someone…</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} (@{p.username})
          </option>
        ))}
      </select>
      <Button
        busy={pending}
        done={done}
        busyLabel="Inviting…"
        doneLabel="Invited"
        disabled={!sel}
        onClick={() =>
          start(async () => {
            const res = await inviteToGuild(guildId, Number(sel));
            if (res?.error) toast.error(res.error);
            else {
              setOk({});
              setSel("");
            }
          })
        }
      >
        Invite
      </Button>
    </div>
  );
}
