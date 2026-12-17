import Link from "next/link";
import Figure from "./Figure";
import CreationThumb from "./CreationThumb";
import ActionButton from "./ActionButton";
import type { FigureStyle } from "@/lib/figure";
import { KIND_LABEL, SLOT_FOR_KIND, type Creation, type Parts } from "@/lib/creations-shared";
import { deleteCreation, hideCreation, unhideCreation, unuseCreation, useCreation, wearCreation } from "@/app/creation-actions";

/**
 * A person's creations on their profile. Each card shows it worn by the
 * creator; viewers can Use (add to their closet), Wear, or Hide it.
 */
export default function CreationsSection({
  creations,
  owner,
  isMe,
  loggedIn,
  inCloset,
  hidden,
  wearing,
  uses,
}: {
  creations: Creation[];
  owner: { name: string; figure: FigureStyle; parts: Parts; weight: number | null; height: number | null };
  isMe: boolean;
  loggedIn: boolean;
  inCloset: Set<number>;
  hidden: Set<number>;
  wearing: Set<number>;
  uses: Map<number, number>;
}) {
  const visible = creations.filter((c) => !hidden.has(c.id));
  const hiddenOnes = creations.filter((c) => hidden.has(c.id));
  if (creations.length === 0 && !isMe) return null;

  return (
    <section className="card" id="creations">
      <h2>
        Creations · {creations.length}
        {isMe && (
          <Link href="/settings#figure" className="h2-link">
            Make more
          </Link>
        )}
      </h2>
      {visible.length === 0 ? (
        <p className="muted">{isMe ? "Nothing yet. In Settings → Your figure, tap “＋ Make your own” in any category." : "Nothing to show."}</p>
      ) : (
        <div className="creation-grid">
          {visible.map((c) => {
            const slot = SLOT_FOR_KIND[c.kind];
            const style = { ...owner.figure, [slot]: `c:${c.id}` } as FigureStyle;
            const parts = { ...owner.parts, [slot]: c } as Parts;
            const n = uses.get(c.id) ?? 0;
            return (
              <article key={c.id} className="creation-card">
                <div className="creation-preview">
                  <Figure style={style} parts={parts} weightKg={owner.weight} heightCm={owner.height} size={150} animate={false} />
                </div>
                <div className="creation-meta">
                  <CreationThumb c={c} style={owner.figure} size={26} />
                  <span className="min0">
                    <strong className="ellipsis">{c.name}</strong>
                    <small className="muted">
                      {KIND_LABEL[c.kind]}
                      {n > 0 && ` · used by ${n}`}
                    </small>
                  </span>
                </div>
                <div className="row-btns creation-actions">
                  {isMe ? (
                    <>
                      {wearing.has(c.id) ? (
                        <span className="host-tag">Wearing</span>
                      ) : (
                        <ActionButton action={wearCreation.bind(null, c.id)} className="btn small" busyLabel="…" doneLabel="Wearing">
                          Wear
                        </ActionButton>
                      )}
                      <Link href={`/create/${c.kind}?id=${c.id}`} className="ghost small">
                        ✎ Edit
                      </Link>
                      <ActionButton action={deleteCreation.bind(null, c.id)} confirm="Tap again" busyLabel="…">
                        Delete
                      </ActionButton>
                    </>
                  ) : loggedIn ? (
                    <>
                      {wearing.has(c.id) ? (
                        <span className="host-tag">Wearing</span>
                      ) : (
                        <ActionButton action={wearCreation.bind(null, c.id)} className="btn small" busyLabel="…" doneLabel="Wearing">
                          Wear
                        </ActionButton>
                      )}
                      {inCloset.has(c.id) ? (
                        <ActionButton action={unuseCreation.bind(null, c.id)} busyLabel="…">
                          ✓ In your closet
                        </ActionButton>
                      ) : (
                        <ActionButton action={useCreation.bind(null, c.id)} busyLabel="Adding…" doneLabel="Added">
                          Use
                        </ActionButton>
                      )}
                      <ActionButton action={hideCreation.bind(null, c.id)} busyLabel="…">
                        Hide
                      </ActionButton>
                    </>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {hiddenOnes.length > 0 && (
        <details className="hidden-creations">
          <summary className="muted small-text">Hidden by you · {hiddenOnes.length}</summary>
          <ul className="people">
            {hiddenOnes.map((c) => (
              <li key={c.id} className="hidden-row">
                <span>{c.name}</span>
                <ActionButton action={unhideCreation.bind(null, c.id)} busyLabel="…">
                  Show again
                </ActionButton>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
