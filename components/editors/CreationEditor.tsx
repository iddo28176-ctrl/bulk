"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import DrawEditor from "./DrawEditor";
import PoseEditor from "./PoseEditor";
import AnimEditor from "./AnimEditor";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";
import ActionButton from "../ActionButton";
import { deleteCreation, saveCreation } from "@/app/creation-actions";
import { useAction } from "@/lib/useAction";
import type { FigureStyle } from "@/lib/figure";
import { POSE_PRESETS, type Pose } from "@/lib/rig";
import { KIND_LABEL, type Anim, type Drawing, type Kind, type Parts } from "@/lib/creations-shared";

const DEFAULT_NAME: Record<Kind, string> = {
  head: "My hat",
  extra: "My headwear",
  face: "My face",
  item: "My item",
  tail: "My tail",
  top: "My top",
  bottom: "My bottoms",
  sticker: "My sticker",
  pose: "My pose",
  anim: "My moves",
};

export default function CreationEditor({
  kind,
  existing,
  style,
  parts,
  weightKg,
  heightCm,
  savedPoses,
}: {
  kind: Kind;
  existing: { id: number; name: string; data: unknown } | null;
  style: FigureStyle;
  parts: Parts;
  weightKg: number | null;
  heightCm: number | null;
  savedPoses: { id: number; name: string; pose: Pose }[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [id, setId] = useState<number | undefined>(existing?.id);
  const [name, setName] = useState(existing?.name ?? DEFAULT_NAME[kind]);
  const [drawing, setDrawing] = useState<Drawing>(
    (kind !== "pose" && kind !== "anim" && (existing?.data as Drawing)) || { items: [], ...(kind === "sticker" ? { anchor: "chest" as const } : {}) },
  );
  const [pose, setPose] = useState<Pose>((kind === "pose" && (existing?.data as Pose)) || { ...POSE_PRESETS.relaxed });
  const [anim, setAnim] = useState<Anim>(
    (kind === "anim" && (existing?.data as Anim)) || { frames: [{ ...POSE_PRESETS.relaxed }, { ...POSE_PRESETS.flex }], speed: "normal" },
  );
  const data = kind === "pose" ? pose : kind === "anim" ? anim : drawing;

  const save = useAction(async (wear: boolean) => {
    const res = await saveCreation(kind, name, data, id, wear);
    if (res.error) throw new Error(res.error);
    return res;
  });

  async function onSave(wear: boolean) {
    try {
      const res = await save.run(wear);
      if (!res) return;
      if (wear) router.push("/settings#figure");
      else if (!id && res.id) {
        setId(res.id);
        router.replace(`/create/${kind}?id=${res.id}`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    }
  }

  const common = { style, parts, weightKg, heightCm };
  return (
    <div className="creation-editor">
      {kind === "pose" ? (
        <PoseEditor pose={pose} onChange={setPose} {...common} />
      ) : kind === "anim" ? (
        <AnimEditor value={anim} onChange={setAnim} savedPoses={savedPoses} {...common} />
      ) : (
        <DrawEditor kind={kind} value={drawing} onChange={setDrawing} {...common} />
      )}

      <div className="save-bar">
        <label className="name-field">
          Name
          <input value={name} maxLength={32} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="row-btns">
          <Button className="ghost" busy={save.busy} done={save.done} busyLabel="Saving…" doneLabel="Saved" onClick={() => onSave(false)}>
            Save
          </Button>
          <Button busy={save.busy} busyLabel="Saving…" onClick={() => onSave(true)}>
            Save &amp; wear
          </Button>
          {id && (
            <ActionButton
              action={async () => {
                const r = await deleteCreation(id);
                if (!r.error) router.push("/settings#figure");
                return r;
              }}
              confirm="Tap again to delete"
              busyLabel="Deleting…"
            >
              Delete
            </ActionButton>
          )}
        </div>
        <p className="hint">
          Shared on your profile under Creations, where friends can tap Use. {KIND_LABEL[kind]}s you edit update for everyone using them.
        </p>
      </div>
    </div>
  );
}
