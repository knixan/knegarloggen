"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import JobForm from "./job-form";
import { createJob } from "../../../lib/job-actions";
import type { JobInput, Customer } from "../../../lib/job-schema";

interface Props {
  customers: Customer[];
}

export default function NyttJobbClient({ customers }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleSubmit(
    data: JobInput,
    bilder: { url: string; key: string }[],
  ) {
    startTransition(async () => {
      const result = await createJob(data, bilder);
      if ("id" in result) {
        // Vidare till jobbets sida – där fylls material, tid och pris på.
        toast.success("Jobbet är skapat!");
        router.push(`/mina-sidor/jobb/${result.id}/redigera`);
      } else {
        toast.error(result.error ?? "Kunde inte spara jobb");
      }
    });
  }

  return (
    <JobForm
      lage="ny"
      onSubmit={handleSubmit}
      submitLabel="Skapa jobb"
      isPending={isPending}
      customers={customers}
    />
  );
}
