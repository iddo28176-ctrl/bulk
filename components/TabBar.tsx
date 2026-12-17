"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavPending } from "./ui/LinkPending";

/** Board / Workouts / Me. Bottom of the screen on phones (thumb reach), top on desktop. */
export default function TabBar({ username }: { username: string | null }) {
  const path = usePathname();
  if (path === "/login") return null;
  const meHref = username ? `/u/${username}` : "/login";
  const tabs = [
    { href: "/", label: "Board", icon: "📈", on: path === "/" },
    { href: "/workouts", label: "Workouts", icon: "🏋️", on: path.startsWith("/workouts") },
    { href: "/guilds", label: "Guilds", icon: "🛡️", on: path.startsWith("/guilds") },
    {
      href: meHref,
      label: username ? "Me" : "Join",
      icon: "🫧",
      on: path === "/settings" || (username != null && path.toLowerCase() === `/u/${username.toLowerCase()}`),
    },
  ];
  return (
    <nav className="tabbar" aria-label="Sections">
      {tabs.map((t) => (
        <Link key={t.label} href={t.href} className={t.on ? "on" : ""} aria-current={t.on ? "page" : undefined}>
          <span className="tab-ico" aria-hidden>
            {t.icon}
          </span>
          {t.label}
          <NavPending />
        </Link>
      ))}
    </nav>
  );
}
