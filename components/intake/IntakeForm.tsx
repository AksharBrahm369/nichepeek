"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { EMPTY_INTAKE_FORM, intakeFormSchema, STAGE_LABELS, STAGES, type IntakeForm as IntakeFormValues } from "@/lib/schemas/intake";
import { requestAnalysis } from "@/lib/analyzeClient";
import { createClient } from "@/lib/supabase/client";
import type { AnalyzeStage } from "@/lib/schemas/report";
import { EXAMPLE_ANSWERS, STEPS, type FieldSpec } from "./fields";
import { AnalysisProgress, type ProgressLine } from "./AnalysisProgress";

const INTAKE_DRAFT_KEY = "nichepeek.intake-draft";

interface Props {
  ready: boolean;
  missing: string[];
}

export function IntakeForm({ ready, missing }: Props) {
  const router = useRouter();
  const top = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState<AnalyzeStage | null>(null);
  const [lines, setLines] = useState<ProgressLine[]>([]);
  const [found] = useState<{ name: string; url: string | null }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, reset, trigger, formState: { errors } } = useForm<IntakeFormValues>({
    resolver: zodResolver(intakeFormSchema),
    defaultValues: EMPTY_INTAKE_FORM,
    mode: "onTouched",
  });

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(INTAKE_DRAFT_KEY);
      if (!stored) return;
      window.localStorage.removeItem(INTAKE_DRAFT_KEY);
      const parsed = intakeFormSchema.safeParse(JSON.parse(stored));
      if (parsed.success) reset(parsed.data);
    } catch {
      setError("Your saved answers could not be restored. Please enter them again.");
    }
  }, [reset]);

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  function scrollToTop() {
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function next() {
    const ok = await trigger(current.fields.map((f) => f.key));
    if (!ok) return;
    setStep((s) => s + 1);
    scrollToTop();
  }

  async function onSubmit(values: IntakeFormValues) {
    try {
      if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") return startLocalOrSignedIn(values);
      const { data, error: authError } = await createClient().auth.getUser();
      if (authError) throw new Error("Could not verify your sign-in. Please try again.");
      if (!data.user) {
        window.localStorage.setItem(INTAKE_DRAFT_KEY, JSON.stringify(values));
        router.push(`/login?next=${encodeURIComponent("/?restoreIntake=1#start")}`);
        return;
      }
    } catch (authIssue) {
      setError(authIssue instanceof Error ? authIssue.message : "Could not verify your sign-in. Please try again.");
      return;
    }

    await startLocalOrSignedIn(values);
  }

  async function startLocalOrSignedIn(values: IntakeFormValues) {
    setRunning(true);
    setStage("plan");
    setLines([{ stage: "plan", message: "Starting the analysis", at: Date.now() }]);
    setError(null);
    scrollToTop();

    try {
      const { reportId } = await requestAnalysis(values);
      router.push(`/reports/${reportId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setRunning(false);
    }
  }

  if (running) {
    return (
      <div ref={top} className="scroll-mt-6">
        <AnalysisProgress stage={stage} lines={lines} found={found} />
      </div>
    );
  }

  return (
    <div ref={top} className="scroll-mt-6">
      {!ready && (
        <div className="mb-6 rounded-[14px] border border-caution/40 bg-card p-5">
          <p className="font-semibold">Add your API keys to run a real report</p>
          <p className="mt-1 text-[0.95rem] text-ink-2">
            The server needs {missing.join(" and ")} in <code className="rounded bg-paper px-1">.env.local</code>. Restart it after adding them. You can still look at the sample report.
          </p>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-6 rounded-[14px] border border-risk/40 bg-card p-5">
          <p className="font-semibold text-risk">The report did not finish</p>
          <p className="mt-1 text-[0.95rem]">{error}</p>
          <p className="mt-1 text-[0.95rem] text-ink-2">Your answers are still here. Check them and try again.</p>
        </div>
      )}

      <form
        onSubmit={(event) => {
          // Enter on steps 1 and 2 moves to the next step instead of sending the form early.
          if (!isLast) {
            event.preventDefault();
            void next();
            return;
          }
          void handleSubmit(onSubmit)(event);
        }}
        noValidate className="rounded-[14px] border border-rule bg-card">
        <div className="border-b border-rule px-6 pb-5 pt-6 md:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[0.92rem] font-semibold text-ink-2">
              Step {step + 1} of {STEPS.length}
            </p>
            <button type="button" onClick={() => reset(EXAMPLE_ANSWERS)} className="text-[0.92rem] font-semibold text-cobalt hover:underline">
              Fill in an example
            </button>
          </div>
          <ol className="mt-3 grid grid-cols-3 gap-2" aria-hidden>
            {STEPS.map((s, i) => (
              <li key={s.title} className={`h-1.5 rounded-full ${i <= step ? "bg-cobalt" : "bg-rule"}`} />
            ))}
          </ol>
          <h3 className="mt-5 text-[1.6rem]">{current.title}</h3>
          <p className="mt-1 text-ink-2">{current.intro}</p>
        </div>

        <div className="space-y-6 px-6 py-7 md:px-8">
          {STEPS.map((s, i) => (
            <div key={s.title} className={i === step ? "space-y-6" : "hidden"}>
              {s.fields.map((field) => (
                <Field key={field.key} field={field} error={errors[field.key]?.message} register={register} />
              ))}
            </div>
          ))}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-rule px-6 py-5 sm:flex-row sm:items-center sm:justify-between md:px-8">
          {step > 0 ? (
            <button type="button" onClick={() => setStep((s) => s - 1)} className="btn btn-quiet">
              Back
            </button>
          ) : (
            <span />
          )}
          {isLast ? (
            <button key="submit" type="submit" disabled={!ready} className="btn btn-primary">
              Make my report
            </button>
          ) : (
            <button key={`next-${step}`} type="button" onClick={next} className="btn btn-primary">
              Next: {STEPS[step + 1].title.toLowerCase()}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function formatResetTime(date: Date): string {
  const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const dateLabel = date.toDateString() === today.toDateString()
    ? "today"
    : date.toDateString() === tomorrow.toDateString()
      ? "tomorrow"
      : date.toLocaleDateString([], { month: "short", day: "numeric" });
  return `${dateLabel} at ${time}`;
}

function Field({
  field,
  error,
  register,
}: {
  field: FieldSpec;
  error?: string;
  register: ReturnType<typeof useForm<IntakeFormValues>>["register"];
}) {
  const describedBy = [field.hint && `${field.key}-hint`, error && `${field.key}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={field.key} className="block font-semibold">
        {field.label}
        {field.optional && <span className="ml-1.5 font-normal text-ink-2">(optional)</span>}
      </label>
      {field.hint && (
        <p id={`${field.key}-hint`} className="text-[0.92rem] text-ink-2">
          {field.hint}
        </p>
      )}
      <div className="mt-2">
        {field.key === "stage" ? (
          <select id="stage" className="field" {...register("stage")}>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_LABELS[s]}
              </option>
            ))}
          </select>
        ) : field.multiline ? (
          <textarea id={field.key} rows={3} className="field resize-y" placeholder={field.placeholder} aria-invalid={Boolean(error)} aria-describedby={describedBy} {...register(field.key)} />
        ) : (
          <input
            id={field.key}
            type={field.type === "email" ? "email" : "text"}
            inputMode={field.type === "url" ? "url" : undefined}
            autoComplete={field.type === "email" ? "email" : "off"}
            className="field"
            placeholder={field.placeholder}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            {...register(field.key)}
          />
        )}
      </div>
      {error && (
        <p id={`${field.key}-error`} className="mt-1.5 text-[0.92rem] text-risk">
          {error}
        </p>
      )}
    </div>
  );
}
