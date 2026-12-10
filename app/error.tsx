"use client";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export default function ErrorPage() {
  return (
    <main className="mx-auto grid max-w-sm gap-4 p-6 pt-20 text-center">
      <h1 className="text-xl font-semibold">{t.common.errorTitle}</h1>
      <p>{t.common.errorBody}</p>
      <Button onClick={() => window.location.reload()}>{t.common.retry}</Button>
    </main>
  );
}
