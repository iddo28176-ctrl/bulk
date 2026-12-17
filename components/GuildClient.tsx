"use client";

import { useState, useTransition } from "react";
import { inviteToGuild } from "@/app/guild-actions";
import { Button, useDoneFlash } from "./ui/Button";
import { useToast } from "./ui/Toast";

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
