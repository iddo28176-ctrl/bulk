"use client";

import { useLinkStatus } from "next/link";
import { Spinner } from "./Button";

/** Tab bar item: a breathing dot while the next page loads. */
export function NavPending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="nav-pending" aria-hidden="true" /> : null;
}

/** Card link: a bar grows across the top edge after 120ms. Parent needs position: relative. */
export function CardPending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="card-pending" aria-hidden="true" /> : null;
}

/** Button-styled link: a spinner while the next page loads. */
export function LinkSpinner() {
  const { pending } = useLinkStatus();
  return pending ? <Spinner /> : null;
}
