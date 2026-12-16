import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import TextInput from "../ui/custom/inputs/TextInput";
import { login } from "../lib/auth";
import { loginSchema } from "../schemas";

export default function Login() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function submit(values) {
    try {
      await login(values.email, values.password);
      navigate("/", { replace: true });
    } catch (error) {
      setError("root", { message: error?.message ?? "Could not log in." });
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold">Bridal Dream admin</h1>
        <p className="mt-2 text-sm text-muted">Sign in to sync this phone with Appwrite.</p>

        <form onSubmit={handleSubmit(submit)} className="mt-8 space-y-4 rounded-2xl border border-border bg-surface p-6">
          <TextInput
            label="Email"
            type="email"
            autoComplete="username"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register("email")}
          />
          <TextInput
            label="Password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Your password"
            error={errors.password?.message}
            suffix={
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="grid size-11 place-items-center rounded-r-md text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
              >
                {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
              </button>
            }
            {...register("password")}
          />
          {errors.root && <p className="text-sm text-error">{errors.root.message}</p>}
          <ActionButton type="submit" loading={isSubmitting} className="w-full">
            Log in
          </ActionButton>
        </form>

        <p className="mt-4 text-center text-sm text-muted">Only shop staff with an account can log in.</p>
      </div>
    </main>
  );
}
