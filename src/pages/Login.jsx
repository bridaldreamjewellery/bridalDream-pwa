// UI only. No login logic yet. This page is shown without the app Layout.
const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-surface px-4 text-base text-text placeholder:text-muted";

export default function Login() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold">Bridal Dream admin</h1>
        <p className="mt-2 text-sm text-muted">
          Log in once while you have internet. After that, the app opens without it.
        </p>

        <form
          onSubmit={(e) => e.preventDefault()}
          className="mt-8 space-y-4 rounded-2xl border border-border bg-surface p-6"
        >
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Email</span>
            <input type="email" autoComplete="username" placeholder="you@example.com" className={inputClass} />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-medium">Password</span>
            <input type="password" autoComplete="current-password" placeholder="Your password" className={inputClass} />
          </label>

          <button
            type="submit"
            className="min-h-11 w-full rounded-xl bg-accent px-4 font-medium text-on-accent transition-colors hover:bg-accent-hover"
          >
            Log in
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-muted">Only shop staff with an account can log in.</p>
      </div>
    </main>
  );
}