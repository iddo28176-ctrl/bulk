"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  changePassword,
  deleteAccount,
  removeAvatar,
  updateProfile,
  uploadAvatar,
  type FormState,
} from "@/app/actions";
import Avatar from "./Avatar";
import { Button, useDoneFlash } from "./ui/Button";

const SWATCHES = ["#ff6b2c", "#ffd23f", "#3ddc84", "#2ec4ff", "#7b61ff", "#ff4fa3", "#ff5470", "#e8e8e8"];

function Status({ state }: { state: FormState }) {
  if (state?.error) return <p className="err">{state.error}</p>;
  return null;
}

/* ---------- Profile picture ---------- */

const AVATAR_PX = 256;

/** Center-crop to a square and shrink in the browser, so uploads are ~10–30 KB. */
async function toSquareImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = AVATAR_PX;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    AVATAR_PX,
    AVATAR_PX,
  );
  bitmap.close();
  const encode = (type: string) =>
    new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.85));
  // Older Safari can't encode WebP and silently returns PNG, so fall back to JPEG.
  const webp = await encode("image/webp");
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await encode("image/jpeg");
  if (!jpeg) throw new Error("Could not process image");
  return jpeg;
}

export function AvatarForm({ name, color, url }: { name: string; color: string; url: string | null }) {
  const [state, setState] = useState<FormState>();
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const avatarDone = useDoneFlash(state?.ok ? state : null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setState({ error: "That's not an image" });
    try {
      const blob = await toSquareImage(file);
      setPreview(URL.createObjectURL(blob));
      const fd = new FormData();
      fd.set("avatar", new File([blob], "avatar", { type: blob.type }));
      start(async () => setState(await uploadAvatar(fd)));
    } catch {
      setState({ error: "Couldn't read that image. Try a JPG or PNG." });
    }
  }

  const shown = preview ?? url;

  return (
    <div className="avatar-row">
      <Avatar name={name} color={color} url={shown} size={88} />
      <div className="stack-tight">
        <input ref={input} type="file" accept="image/*" hidden onChange={onPick} />
        <Button
          busy={pending}
          done={avatarDone}
          busyLabel="Uploading…"
          doneLabel="Updated"
          onClick={() => input.current?.click()}
        >
          {shown ? "Change picture" : "Upload picture"}
        </Button>
        {shown && (
          <button
            type="button"
            className="ghost"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setPreview(null);
                setState(await removeAvatar());
              })
            }
          >
            Remove
          </button>
        )}
        <Status state={state} />
      </div>
    </div>
  );
}

/* ---------- Nickname, motto, color, goal ---------- */

export function ProfileForm(props: {
  username: string;
  displayName: string;
  bio: string;
  color: string;
  goal: number | null;
  heightCm: number | null;
}) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  const done = useDoneFlash(state?.ok ? state : null);
  const [color, setColor] = useState(props.color);
  const [name, setName] = useState(props.displayName);

  return (
    <form action={action} className="stack">
      <label>
        Nickname
        <input
          name="display_name"
          maxLength={24}
          placeholder={props.username}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <small className="hint">Shown on the board. Your login stays @{props.username}.</small>
      </label>

      <label>
        Motto
        <input name="bio" maxLength={80} defaultValue={props.bio} placeholder="Eat. Lift. Sleep. Repeat." />
      </label>

      <div className="two-col">
      <label>
        Height (cm)
        <input
          name="height"
          type="number"
          inputMode="decimal"
          step="0.5"
          min="120"
          max="230"
          defaultValue={props.heightCm ?? ""}
          placeholder="Optional"
        />
      </label>
      <label>
        Goal weight (kg)
        <input
          name="goal"
          type="number"
          inputMode="decimal"
          step="0.1"
          min="30"
          max="300"
          defaultValue={props.goal ?? ""}
          placeholder="Optional"
        />
      </label>
      </div>

      <div>
        <span className="field-label">Chart color</span>
        <div className="swatches">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              className={`swatch ${c === color ? "on" : ""}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
              aria-label={`Use color ${c}`}
            />
          ))}
          <label className="swatch custom" style={{ background: color }} title="Custom color">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
            🎨
          </label>
        </div>
        <input type="hidden" name="color" value={color} />
        <div className="preview-chip">
          <span className="dot big" style={{ background: color }} />
          <span>{name || props.username}</span>
          <span className="muted small-text">your line on the chart</span>
        </div>
      </div>

      <Status state={state} />
      <Button type="submit" busy={pending} done={done} busyLabel="Saving…" doneLabel="Saved">
        Save profile
      </Button>
    </form>
  );
}

/* ---------- Password ---------- */

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  const done = useDoneFlash(state?.ok ? state : null, 2000);
  return (
    <form action={action} className="stack">
      <label>
        Current password
        <input name="current" type="password" autoComplete="current-password" required />
      </label>
      <label>
        New password
        <input name="next" type="password" autoComplete="new-password" minLength={6} required />
      </label>
      <Status state={state} />
      <Button type="submit" busy={pending} done={done} busyLabel="Changing…" doneLabel="Password changed">
        Change password
      </Button>
    </form>
  );
}

/* ---------- Delete account ---------- */

export function DangerZone({ username }: { username: string }) {
  const [state, action, pending] = useActionState(deleteAccount, undefined);
  return (
    <form action={action} className="stack">
      <p className="muted small-text">
        This permanently deletes your account and every weigh-in. It can&apos;t be undone.
      </p>
      <label>
        Type <strong>{username}</strong> to confirm
        <input name="confirm" autoComplete="off" autoCapitalize="none" />
      </label>
      <Status state={state} />
      <Button type="submit" className="btn btn-danger" busy={pending} busyLabel="Deleting…">
        Delete my account
      </Button>
    </form>
  );
}
