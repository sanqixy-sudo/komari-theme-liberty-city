import React, { useState } from "react";
import { Lock, LogIn, ShieldCheck } from "lucide-react";
import { useKomari } from "@/contexts/KomariContext";

export const PrivateSiteGate: React.FC = () => {
  const { t, publicInfo, themeSettings, loginAndReload } = useKomari();
  const brandTitle = themeSettings.org_name.trim() || publicInfo.sitename?.trim() || t.authTitle;
  const officeBg = themeSettings.ceo_bg_url.trim() || `${import.meta.env.BASE_URL}assets/ceo-office-bg.jpg`;
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [twoFactor, setTwoFactor] = useState("");
  const [show2fa, setShow2fa] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      await loginAndReload(username.trim(), password, twoFactor.trim() || undefined);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authentication failed";
      if (/2fa|two.?factor|otp/i.test(msg)) setShow2fa(true);
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#08090b] px-4">
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25"
        style={{ backgroundImage: `url(${officeBg})` }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/80 via-black/82 to-black/96" />

      <div className="km-login-dialog gta-panel relative z-10 w-full max-w-md border-t-2 border-t-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center border border-white/40 bg-white/10 text-white">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <div className="font-gta text-xl font-bold uppercase tracking-wider text-white">
              {brandTitle}
            </div>
            <div className="text-xs text-white/55">{t.authSubtitle}</div>
          </div>
        </div>

        {!publicInfo.disable_password_login && (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block font-mono-num text-[10px] uppercase tracking-widest text-white/55">
                {t.username}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className="km-ui-input w-full border border-white/18 bg-black/75 px-3 py-2 font-mono-num text-sm text-white outline-none focus:border-white"
                required
              />
            </div>

            <div>
              <label className="mb-1 block font-mono-num text-[10px] uppercase tracking-widest text-white/55">
                {t.password}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="km-ui-input w-full border border-white/18 bg-black/75 px-3 py-2 font-mono-num text-sm text-white outline-none focus:border-white"
                required
              />
            </div>

            {show2fa && (
              <div>
                <label className="mb-1 flex items-center gap-1 font-mono-num text-[10px] uppercase tracking-widest text-white">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{t.twoFactor}</span>
                </label>
                <input
                  type="text"
                  value={twoFactor}
                  onChange={(e) => setTwoFactor(e.target.value)}
                  placeholder="000000"
                  className="km-ui-input w-full border border-white/45 bg-black/75 px-3 py-2 font-mono-num text-sm tracking-[0.25em] text-white outline-none focus:border-white"
                />
              </div>
            )}

            {error && (
              <div className="border-l-2 border-l-[#d93832] bg-[#d93832]/15 px-3 py-2 text-xs text-white">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="km-ui-button flex w-full items-center justify-center gap-2 bg-white px-4 py-2.5 font-gta text-sm font-bold uppercase tracking-[0.18em] text-[#090a0c] transition-colors hover:bg-white/85 disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              <span>{busy ? "..." : t.signIn}</span>
            </button>
          </form>
        )}

        {publicInfo.oauth_enable && (
          <a
            href="/api/oauth"
            className="mt-3 flex w-full items-center justify-center border border-white/25 bg-transparent px-4 py-2 font-gta text-sm uppercase tracking-wider text-white transition-colors hover:bg-white hover:text-[#090a0c]"
          >
            {t.signInOAuth} {publicInfo.oauth_provider ? `(${publicInfo.oauth_provider})` : ""}
          </a>
        )}
      </div>
    </div>
  );
};
