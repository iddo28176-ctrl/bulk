"use client";

import { useActionState, useState } from "react";
import { login, register } from "@/app/actions";
import { Button } from "./ui/Button";

export default function AuthForm() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginState, loginAction, loginPending] = useActionState(login, undefined);
  const [regState, regAction, regPending] = useActionState(register, undefined);

  const isLogin = mode === "login";
  const state = isLogin ? loginState : regState;
  const pending = isLogin ? loginPending : regPending;

  return (
    <section className="card">
      <div className="tabs">
        <button className={isLogin ? "on" : ""} onClick={() => setMode("login")} type="button">
          Log in
        </button>
        <button className={!isLogin ? "on" : ""} onClick={() => setMode("register")} type="button">
          Create account
        </button>
      </div>

      <form action={isLogin ? loginAction : regAction} className="stack">
        <label>
          Username
          <input name="username" autoComplete="username" required autoCapitalize="none" />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            required
            minLength={isLogin ? undefined : 6}
          />
        </label>
        {state?.error && <p className="err">{state.error}</p>}
        {/* success navigates away, so it stays busy until the next page arrives */}
        <Button type="submit" busy={pending} busyLabel={isLogin ? "Logging in…" : "Creating account…"}>
          {isLogin ? "Log in" : "Create account"}
        </Button>
      </form>
    </section>
  );
}
