"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { EMPTY_INTAKE_FORM, intakeFormSchema, STAGE_LABELS, STAGES, type IntakeForm as IntakeFormValues } from "@/lib/schemas/intake";
import type { AnalyzeStage } from "@/lib/schemas/report";
import { requestAnalysis } from "@/lib/analyzeClient";
import { saveReport } from "@/lib/storage";
import { rememberReport } from "@/lib/reportMemory";
import { EXAMPLE_ANSWERS, FIELD_GROUPS, type FieldSpec } from "./fields";
import { AnalysisProgress, type ProgressLine } from "./AnalysisProgress";

interface Props {
  ready: boolean;
  missing: string[];
}

export function IntakeForm({ ready, missing }: Props) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [lines, setLines] = useState<ProgressLine[]>([]);
  const [currentStage, setCurrentStage] = useState<AnalyzeStage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<IntakeFormValues>({
    resolver: zodResolver(intakeFormSchema),
    defaultValues: EMPTY_INTAKE_FORM,
  });

  async function onSubmit(values: IntakeFormValues) {
    setRunning(true);
    setError(null);
    setLines([]);
    setCurrentStage("plan");

    try {
      const report = await requestAnalysis(values, {
        onProgress: (stage, message) => {
          setCurrentStage(stage);
          setLines((prev) => [...prev, { stage, message, at: Date.now() }]);
        },
      });
      rememberReport(report);
      saveReport(report);
      router.push(`/reports/${report.meta.reportId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setRunning(false);
    }
  }

  if (running) {
    return <AnalysisProgress currentStage={currentStage} lines={lines} />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
      {!ready && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100">
          <p className="font-semibold">Setup needed before running a live analysis</p>
          <p className="mt-1 text-amber-100/80">
            Add {missing.join(" and ")} to <code>.env.local</code> and restart the server. You can still open the
            sample report.
          </p>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100">
          <p className="font-semibold">The analysis did not finish</p>
          <p className="mt-1 text-rose-100/80">{error}</p>
        </div>
      )}

      {FIELD_GROUPS.map((group) => (
        <fieldset key={group.title} className="rounded-2xl border border-line bg-surface p-6">
          <legend className="px-2 text-xs font-semibold uppercase tracking-[0.2em] text-accent">{group.title}</legend>
          <div className="grid gap-5 md:grid-cols-2">
            {group.fields.map((field) => (
              <div key={field.key} className={field.multiline ? "md:col-span-2" : undefined}>
                <FieldLabel field={field} />
                {field.key === "stage" ? (
                  <select id={field.key} className="field" {...register("stage")}>
                    {STAGES.map((stage) => (
                      <option key={stage} value={stage}>
                        {STAGE_LABELS[stage]}
                      </option>
                    ))}
                  </select>
                ) : field.multiline ? (
                  <textarea
                    id={field.key}
                    rows={3}
                    className="field resize-y"
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(errors[field.key])}
                    {...register(field.key)}
                  />
                ) : (
                  <input
                    id={field.key}
                    type={field.type === "email" ? "email" : "text"}
                    inputMode={field.type === "url" ? "url" : undefined}
                    className="field"
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(errors[field.key])}
                    {...register(field.key)}
                  />
                )}
                {errors[field.key] && (
                  <p className="mt-1.5 text-sm text-rose-300">{errors[field.key]?.message}</p>
                )}
              </div>
            ))}
          </div>
        </fieldset>
      ))}

      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => reset(EXAMPLE_ANSWERS)}
          className="rounded-xl border border-line px-5 py-3 text-sm font-medium text-muted hover:border-accent hover:text-ink"
        >
          Fill with an example
        </button>
        <button
          type="submit"
          disabled={!ready}
          className="rounded-xl bg-accent px-7 py-3 text-base font-semibold text-accent-ink shadow-lg shadow-cyan-500/20 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Analyse my competitors
        </button>
      </div>
    </form>
  );
}

function FieldLabel({ field }: { field: FieldSpec }) {
  return (
    <label htmlFor={field.key} className="mb-2 block">
      <span className="flex items-baseline gap-2 text-sm font-medium text-ink">
        <span className="text-xs tabular-nums text-accent">{String(field.number).padStart(2, "0")}</span>
        {field.label}
        {field.optional && <span className="text-xs font-normal text-muted">(optional)</span>}
      </span>
      {field.hint && <span className="mt-0.5 block pl-7 text-xs text-muted">{field.hint}</span>}
    </label>
  );
}
