import Link from "next/link";

/** Tabs between the main sections. */
export default function Nav({ active, upcoming = 0 }: { active: "board" | "workouts"; upcoming?: number }) {
  return (
    <nav className="nav">
      <Link href="/" className={active === "board" ? "on" : ""}>
        📈 Board
      </Link>
      <Link href="/workouts" className={active === "workouts" ? "on" : ""}>
        🏋️ Workouts
        {upcoming > 0 && <span className="nav-count">{upcoming}</span>}
      </Link>
    </nav>
  );
}
