import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import TextInput from "../ui/custom/inputs/TextInput";
import { login } from "../lib/auth";
import { loginSchema } from "../schemas";

export default function Login() {
  const navigate = useNavigate();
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
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            error={errors.password?.message}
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
