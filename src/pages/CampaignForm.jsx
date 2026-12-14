import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import ActionButton from "../ui/custom/buttons/ActionButton";
import SelectInput from "../ui/custom/inputs/SelectInput";
import SwitchField from "../ui/custom/inputs/SwitchField";
import TextInput from "../ui/custom/inputs/TextInput";
import { saveCampaign } from "../lib/repo";
import { campaignSchema } from "../schemas";

const discountTypes = [
  { value: "percentage", label: "Percentage" },
  { value: "fixed", label: "Fixed amount" },
];

export default function CampaignForm() {
  const navigate = useNavigate();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(campaignSchema),
    defaultValues: {
      title: "",
      description: "",
      discountType: "percentage",
      discountValue: "",
      scope: "all",
      startsAt: "",
      endsAt: "",
      active: true,
    },
  });

  async function submit(values) {
    try {
      await saveCampaign(values);
      navigate("/campaigns");
    } catch (error) {
      setError("root", { message: error?.message ?? "Could not save the campaign." });
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <header>
        <h1 className="text-3xl font-semibold sm:text-4xl">New discount campaign</h1>
        <p className="mt-1 text-sm text-muted">The sales table contains discount campaigns, not counter sales.</p>
      </header>

      <form onSubmit={handleSubmit(submit)} className="space-y-4 rounded-2xl border border-border bg-surface p-6">
        <TextInput label="Title" required error={errors.title?.message} {...register("title")} />
        <TextInput label="Description" as="textarea" rows={3} error={errors.description?.message} {...register("description")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller name="discountType" control={control} render={({ field }) => <SelectInput label="Discount type" value={field.value} onChange={field.onChange} options={discountTypes} />} />
          <TextInput label="Discount value" required inputMode="numeric" error={errors.discountValue?.message} {...register("discountValue")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Starts" type="datetime-local" required error={errors.startsAt?.message} {...register("startsAt")} />
          <TextInput label="Ends" type="datetime-local" required error={errors.endsAt?.message} {...register("endsAt")} />
        </div>
        <Controller name="active" control={control} render={({ field }) => <SwitchField checked={field.value} onChange={field.onChange} label="Campaign active" />} />
        {errors.root && <p className="text-sm text-error">{errors.root.message}</p>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <ActionButton type="submit" loading={isSubmitting}>Save campaign</ActionButton>
          <ActionButton variant="secondary" onClick={() => navigate("/campaigns")}>Cancel</ActionButton>
        </div>
      </form>
    </div>
  );
}
