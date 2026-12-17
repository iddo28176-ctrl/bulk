"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button, useDoneFlash } from "./ui/Button";
import { useToast } from "./ui/Toast";
import WavingFlag from "./WavingFlag";
import { EMBLEMS, FLAG_PALETTES, PATTERNS, cleanEmblem, flagDataUri, type FlagStyle, type Pattern } from "@/lib/flag";

type Result = { error?: string; ok?: string } | undefined;
type Mode = "open" | "request" | "invite";
type Source = "design" | "photo";
const MODES: Record<Mode, string> = { open: "🔓 Open to anyone", request: "✋ Approval needed", invite: "🔒 Invite only" };

export type GuildFormValues = {
  name: string;
  tag: string;
  motto: string;
  description: string;
  joinMode: Mode;
  flag: FlagStyle;
};

/** Crop any photo to a 3:2 flag and shrink it in the browser (~20–60 KB). */
async function photoToFlag(file: File): Promise<Blob> {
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
  const webp = await enc("image/webp");
  if (webp && webp.type === "image/webp") return webp;
  const jpg = await enc("image/jpeg");
  if (!jpg) throw new Error("encode failed");
  return jpg;
}

/**
 * Create or edit a guild. The flag is either designed (pattern, colours, emblem)
 * or any photo, picked like a profile picture and shown waving instantly.
 * One Save applies everything.
 */
export default function GuildForm({
  action,
  initial,
  submitLabel,
  busyLabel,
  uploadedFlagUrl,
}: {
  action: (prev: Result, form: FormData) => Promise<Result>;
  initial: GuildFormValues;
  submitLabel: string;
  busyLabel: string;
  uploadedFlagUrl?: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const done = useDoneFlash(state?.ok ? state : null);
  const toast = useToast();
  const [flag, setFlag] = useState<FlagStyle>(initial.flag);
  const [mode, setMode] = useState<Mode>(initial.joinMode);
  const [name, setName] = useState(initial.name);
  const [tag, setTag] = useState(initial.tag);
  const [source, setSource] = useState<Source>(uploadedFlagUrl ? "photo" : "design");
  const [photoUrl, setPhotoUrl] = useState<string | null>(uploadedFlagUrl ?? null);
  const [reading, setReading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const carrier = useRef<HTMLInputElement>(null); // hidden file input that carries the shrunk photo to the server
  const set = <K extends keyof FlagStyle>(k: K, v: FlagStyle[K]) => setFlag((f) => ({ ...f, [k]: v }));

  // free local previews
  useEffect(() => () => {
    if (photoUrl?.startsWith("blob:")) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("That's not an image");
    setReading(true);
    try {
      const blob = await photoToFlag(file);
      const f = new File([blob], "flag", { type: blob.type });
      const dt = new DataTransfer();
      dt.items.add(f);
      if (carrier.current) carrier.current.files = dt.files;
      setPhotoUrl(URL.createObjectURL(blob));
      setSource("photo");
    } catch {
      toast.error("Couldn't read that image. Try a JPG or PNG.");
    } finally {
      setReading(false);
    }
  }

  const preview = source === "photo" && photoUrl ? photoUrl : flagDataUri(flag);

  return (
    <form action={formAction} className="guild-form">
      {/* ---------- left: the flag ---------- */}
      <div className="gf-flag">
        <div className="flag-preview">
          <WavingFlag url={preview} width={170} title={name || "Your guild"} />
          <div className="gf-names">
            <div className="guild-name-preview">{name || "Guild name"}</div>
            <div className="guild-tag">[{tag || "TAG"}]</div>
          </div>
        </div>

        <div className="tabs flag-source" role="tablist" aria-label="Flag">
          <button type="button" className={source === "design" ? "on" : ""} onClick={() => setSource("design")}>
            🎨 Design
          </button>
          <button type="button" className={source === "photo" ? "on" : ""} onClick={() => setSource("photo")}>
            📷 Photo
          </button>
        </div>

        {source === "photo" ? (
          <div className="stack-tight photo-pick">
            <Button busy={reading} busyLabel="Reading photo…" onClick={() => picker.current?.click()}>
              {photoUrl ? "Change photo" : "Choose a photo"}
            </Button>
            <p className="hint">Any picture works: a logo, your gym, a meme. It&apos;s cropped to a flag shape.</p>
          </div>
        ) : (
          <div className="stack design-controls">
            <div>
              <span className="field-label">Pattern</span>
              <div className="chips">
                {(Object.keys(PATTERNS) as Pattern[]).map((p) => (
                  <button key={p} type="button" className={`chip ${flag.pattern === p ? "on" : ""}`} onClick={() => set("pattern", p)}>
                    {PATTERNS[p]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="field-label">Colors</span>
              <div className="palettes">
                {FLAG_PALETTES.map(([a, b]) => (
                  <button
                    key={a + b}
                    type="button"
                    className={`palette ${flag.a === a && flag.b === b ? "on" : ""}`}
                    onClick={() => setFlag((f) => ({ ...f, a, b }))}
                    aria-label={`Colors ${a} and ${b}`}
                  >
                    <span style={{ background: a }} />
                    <span style={{ background: b }} />
                  </button>
                ))}
              </div>
              <div className="tone-pickers">
                <label>
                  Main
                  <input type="color" value={flag.a} onChange={(e) => set("a", e.target.value)} />
                </label>
                <button type="button" className="ghost small" onClick={() => setFlag((f) => ({ ...f, a: f.b, b: f.a }))}>
                  ⇄ Swap
                </button>
                <label>
                  Second
                  <input type="color" value={flag.b} onChange={(e) => set("b", e.target.value)} />
                </label>
              </div>
            </div>
            <div>
              <span className="field-label">Emblem</span>
              <div className="chips">
                {EMBLEMS.map((e) => (
                  <button key={e || "none"} type="button" className={`chip emblem ${flag.emblem === e ? "on" : ""}`} onClick={() => set("emblem", e)}>
                    {e || "None"}
                  </button>
                ))}
              </div>
              <label className="emblem-own">
                Or your own (an emoji or 2 letters)
                <input value={flag.emblem} maxLength={8} onChange={(e) => set("emblem", cleanEmblem(e.target.value))} placeholder="🦖" />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* ---------- right: the details ---------- */}
      <div className="stack gf-fields">
        <div className="two-col">
          <label>
            Guild name
            <input name="name" maxLength={24} required value={name} onChange={(e) => setName(e.target.value)} placeholder="Iron Bellies" />
          </label>
          <label>
            Tag
            <input
              name="tag"
              maxLength={5}
              required
              value={tag}
              onChange={(e) => setTag(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
              placeholder="IRON"
              autoCapitalize="characters"
            />
          </label>
        </div>
        <label>
          Motto <span className="opt">(optional)</span>
          <input name="motto" maxLength={80} defaultValue={initial.motto} placeholder="Nobody skips leg day" />
        </label>
        <label>
          About <span className="opt">(optional)</span>
          <textarea name="description" maxLength={500} rows={4} defaultValue={initial.description} placeholder="Who you are, when you train, house rules…" />
        </label>
        <div>
          <span className="field-label">Who can join</span>
          <div className="chips">
            {(Object.keys(MODES) as Mode[]).map((k) => (
              <button key={k} type="button" className={`chip ${mode === k ? "on" : ""}`} onClick={() => setMode(k)}>
                {MODES[k]}
              </button>
            ))}
          </div>
        </div>

        <input type="hidden" name="join_mode" value={mode} />
        <input type="hidden" name="pattern" value={flag.pattern} />
        <input type="hidden" name="flag_a" value={flag.a} />
        <input type="hidden" name="flag_b" value={flag.b} />
        <input type="hidden" name="emblem" value={flag.emblem} />
        <input type="hidden" name="flag_source" value={source} />
        <input ref={carrier} type="file" name="flag_photo" hidden tabIndex={-1} aria-hidden />
        <input ref={picker} type="file" accept="image/*" hidden onChange={onPick} />

        {state?.error && <p className="err">{state.error}</p>}
        <Button type="submit" busy={pending} done={done} busyLabel={busyLabel} doneLabel="Saved" disabled={reading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
