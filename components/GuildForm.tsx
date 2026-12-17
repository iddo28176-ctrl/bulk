"use client";

import { useActionState, useState } from "react";
import { Button, useDoneFlash } from "./ui/Button";
import WavingFlag from "./WavingFlag";
import { EMBLEMS, FLAG_PALETTES, PATTERNS, cleanEmblem, flagDataUri, type FlagStyle, type Pattern } from "@/lib/flag";

type Result = { error?: string; ok?: string } | undefined;
type Mode = "open" | "request" | "invite";
const MODES: Record<Mode, string> = { open: "Open to anyone", request: "Request to join", invite: "Invite only" };

export type GuildFormValues = {
  name: string;
  tag: string;
  motto: string;
  description: string;
  joinMode: Mode;
  flag: FlagStyle;
};

/** Create or edit a guild: details, how people join, and the designed flag with a live waving preview. */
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
  const [flag, setFlag] = useState<FlagStyle>(initial.flag);
  const [mode, setMode] = useState<Mode>(initial.joinMode);
  const [name, setName] = useState(initial.name);
  const [tag, setTag] = useState(initial.tag);
  const set = <K extends keyof FlagStyle>(k: K, v: FlagStyle[K]) => setFlag((f) => ({ ...f, [k]: v }));
  const preview = uploadedFlagUrl ?? flagDataUri(flag);

  return (
    <form action={formAction} className="stack">
      <div className="flag-preview">
        <WavingFlag url={preview} width={150} title={name || "Your guild"} />
        <div>
          <div className="guild-name-preview">{name || "Guild name"}</div>
          <div className="guild-tag">[{tag || "TAG"}]</div>
        </div>
      </div>
      {uploadedFlagUrl && (
        <p className="hint">Your uploaded photo is the flag. Remove it below to use this design instead.</p>
      )}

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
        <textarea name="description" maxLength={500} rows={3} defaultValue={initial.description} placeholder="Who you are, when you train, house rules…" />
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
        <input type="hidden" name="join_mode" value={mode} />
      </div>

      <div>
        <span className="field-label">Flag pattern</span>
        <div className="chips">
          {(Object.keys(PATTERNS) as Pattern[]).map((p) => (
            <button key={p} type="button" className={`chip ${flag.pattern === p ? "on" : ""}`} onClick={() => set("pattern", p)}>
              {PATTERNS[p]}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="field-label">Flag colors</span>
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
          Or type your own (an emoji or 2 letters)
          <input value={flag.emblem} maxLength={8} onChange={(e) => set("emblem", cleanEmblem(e.target.value))} placeholder="🦖" />
        </label>
      </div>
      <input type="hidden" name="pattern" value={flag.pattern} />
      <input type="hidden" name="flag_a" value={flag.a} />
      <input type="hidden" name="flag_b" value={flag.b} />
      <input type="hidden" name="emblem" value={flag.emblem} />

      {state?.error && <p className="err">{state.error}</p>}
      <Button type="submit" busy={pending} done={done} busyLabel={busyLabel} doneLabel="Saved">
        {submitLabel}
      </Button>
    </form>
  );
}
