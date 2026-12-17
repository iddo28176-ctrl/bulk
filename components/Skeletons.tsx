/** Content-shaped placeholders, one per screen. Server-safe; reuse the real layout classes. */

type Box = { w?: number | string; h: number; r?: number | string; style?: React.CSSProperties };

export function Sk({ w = "100%", h, r = 10, style }: Box) {
  return <div className="sk" style={{ width: w, height: h, borderRadius: r, flexShrink: 0, ...style }} />;
}

function Placeholders({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label={label}>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

function Header() {
  return (
    <header className="top">
      <h1>
        BULK<span>BOARD</span>
      </h1>
      <Sk w={120} h={44} r={999} />
    </header>
  );
}

function Title({ w = 140 }: { w?: number }) {
  return <Sk w={w} h={22} r={8} style={{ marginBottom: 16 }} />;
}

function Rows({ n = 4 }: { n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="sk-row">
          <Sk w={28} h={18} r={6} />
          <Sk w={32} h={32} r={999} />
          <Sk w={`${55 - i * 7}%`} h={14} />
          <Sk w={56} h={18} r={6} style={{ marginLeft: "auto" }} />
        </div>
      ))}
    </>
  );
}

function WorkoutSk() {
  return (
    <div className="workout">
      <div className="workout-top">
        <Sk w={60} h={64} r={18} />
        <div className="workout-main" style={{ display: "grid", gap: 8 }}>
          <Sk w="70%" h={20} />
          <Sk w="45%" h={13} />
          <Sk w="90%" h={13} />
        </div>
      </div>
      <div className="rsvp">
        <Sk h={42} r={999} />
        <Sk h={42} r={999} />
        <Sk h={42} r={999} />
      </div>
    </div>
  );
}

export function BoardSkeleton() {
  return (
    <main className="wrap">
      <Header />
      <Placeholders label="Loading the board">
        <div className="card">
          <Title w={170} />
          <div className="logform">
            <Sk h={52} r={14} />
            <Sk h={52} r={14} />
            <Sk w={96} h={48} r={999} />
          </div>
        </div>
        <div className="card">
          <Title w={110} />
          <Sk h={340} r={22} />
        </div>
        <div className="card">
          <Title w={120} />
          <div className="lineup" style={{ height: 250 }} />
        </div>
        <div className="grid2">
          <div className="card" style={{ marginBottom: 0 }}>
            <Title />
            <Rows />
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <Title w={90} />
            <Rows />
          </div>
        </div>
      </Placeholders>
    </main>
  );
}

export function WorkoutsSkeleton() {
  return (
    <main className="wrap">
      <Header />
      <Placeholders label="Loading workouts">
        <div className="card">
          <Sk w={190} h={26} r={8} />
        </div>
        <div className="card">
          <Title w={120} />
          <div className="workout-list">
            <WorkoutSk />
            <WorkoutSk />
            <WorkoutSk />
          </div>
        </div>
      </Placeholders>
    </main>
  );
}

export function WorkoutPageSkeleton() {
  return (
    <main className="wrap">
      <Header />
      <Placeholders label="Loading workout">
        <div className="card workout-hero">
          <div className="workout-top">
            <Sk w={76} h={84} r={18} />
            <div className="workout-main" style={{ display: "grid", gap: 10 }}>
              <Sk w="75%" h={30} />
              <Sk w="50%" h={14} />
              <Sk w="40%" h={24} r={999} />
            </div>
          </div>
          <Sk w="85%" h={14} style={{ margin: "18px 0 8px" }} />
          <Sk w="60%" h={14} style={{ marginBottom: 18 }} />
          <div className="rsvp big">
            <Sk h={50} r={999} />
            <Sk h={50} r={999} />
            <Sk h={50} r={999} />
          </div>
        </div>
        <div className="card">
          <Title w={100} />
          <div className="lineup" style={{ height: 210 }} />
        </div>
      </Placeholders>
    </main>
  );
}

export function ProfileSkeleton() {
  return (
    <main className="wrap">
      <Header />
      <Placeholders label="Loading profile">
        <div className="card profile-head">
          <Sk w={96} h={96} r={999} />
          <div style={{ display: "grid", gap: 10, flex: 1 }}>
            <Sk w="55%" h={28} />
            <Sk w="35%" h={14} />
            <Sk w={140} h={26} r={999} />
          </div>
        </div>
        <div className="stats">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card stat">
              <Sk w="50%" h={12} />
              <Sk w="70%" h={24} style={{ marginTop: 8 }} />
            </div>
          ))}
        </div>
        <div className="card">
          <Title w={70} />
          <div className="stage big" style={{ height: 340 }} />
        </div>
      </Placeholders>
    </main>
  );
}

export function SettingsSkeleton() {
  return (
    <main className="wrap narrow">
      <Header />
      <Placeholders label="Loading settings">
        {[150, 90, 120].map((t, i) => (
          <div key={i} className="card">
            <Title w={t} />
            <div style={{ display: "grid", gap: 14 }}>
              <Sk h={48} r={14} />
              <Sk h={48} r={14} />
              <Sk w={150} h={46} r={999} />
            </div>
          </div>
        ))}
      </Placeholders>
    </main>
  );
}
