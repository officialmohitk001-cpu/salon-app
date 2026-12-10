"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Field } from "@/components/field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";
import { formatMobile } from "@/lib/mobile";
import { previewImport, runImport, type Preview } from "./actions";

const SHOWN = 20;

function Problems({ title, rows }: { title: string; rows: Preview["skipped"] }) {
  if (rows.length === 0) return null;
  return (
    <section className="grid gap-1">
      <h2 className="font-medium">{title} ({rows.length})</h2>
      <ul className="text-sm text-muted-foreground">
        {rows.slice(0, SHOWN).map((problem, index) => (
          <li key={index}>{t.import.row} {problem.row}: {problem.reason}</li>
        ))}
        {rows.length > SHOWN && <li>+ {rows.length - SHOWN} {t.import.moreProblems}</li>}
      </ul>
    </section>
  );
}

export function ImportForm({ maxBytes }: { maxBytes: number }) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<{ added: number; updated: number } | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function change(next: string, problem = "") {
    setText(next);
    setPreview(null);
    setError(problem);
  }

  function run<T extends object>(action: (text: string) => Promise<T | { error: string }>, done: (data: T) => void) {
    if (new Blob([text]).size > maxBytes) return setError(t.import.tooBig);
    setError("");
    startTransition(async () => {
      try {
        const answer = await action(text);
        if ("error" in answer) setError(answer.error);
        else done(answer);
      } catch {
        setError(t.common.errorBody);
      }
    });
  }

  if (result) {
    return (
      <div className="grid gap-4">
        <p role="status" className="rounded-lg bg-green-100 p-4 text-green-900">
          {t.import.added}: {result.added}. {t.import.updated}: {result.updated}.
        </p>
        <p className="text-sm text-muted-foreground">{t.import.consent}</p>
        <Button asChild><Link href="/clients">{t.import.view}</Link></Button>
        <Button variant="outline" onClick={() => { change(""); setResult(null); }}>{t.import.another}</Button>
      </div>
    );
  }

  const total = preview ? preview.newCount + preview.knownCount : 0;
  return (
    <div className="grid gap-5">
      <Field label={t.import.file} htmlFor="file" hint={t.import.fileHint}>
        <Input
          id="file"
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          className="py-2"
          onChange={async (event) => {
            const content = (await event.target.files?.[0]?.text()) ?? "";
            if (content.startsWith("PK")) change("", t.import.notCsv); // how every .xlsx file begins
            else change(content);
          }}
        />
      </Field>
      <Field label={t.import.paste} htmlFor="list" hint={t.import.pasteHint}>
        <Textarea id="list" rows={6} className="max-h-60" value={text} onChange={(event) => change(event.target.value)} />
      </Field>
      {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-destructive">{error}</p>}

      {preview && (
        <div className="grid gap-4">
          {total === 0 ? (
            <p role="status" className="rounded-lg bg-muted p-4">{t.import.nothing}</p>
          ) : (
            <>
              <div role="status" className="rounded-lg bg-muted p-4">
                <p>{t.import.ready}: <strong>{preview.newCount}</strong></p>
                {preview.knownCount > 0 && <p>{t.import.known}: <strong>{preview.knownCount}</strong>. {t.import.knownHint}</p>}
              </div>
              <section className="grid gap-2">
                <h2 className="font-medium">{t.import.sample}</h2>
                <ul className="divide-y rounded-lg border">
                  {preview.sample.map((client) => (
                    <li key={client.mobile} className="flex items-center justify-between gap-4 px-4 py-2">
                      <span className="min-w-0">
                        <span className="block truncate">{client.name}</span>
                        <span className="text-sm text-muted-foreground">{formatMobile(client.mobile)}</span>
                      </span>
                      <Badge variant={client.known ? "outline" : "secondary"}>{client.known ? t.import.isKnown : t.import.isNew}</Badge>
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
          <Problems title={t.import.skippedTitle} rows={preview.skipped} />
          <Problems title={t.import.ignoredTitle} rows={preview.ignored} />
        </div>
      )}

      {total > 0 ? (
        <Button disabled={pending} onClick={() => run(runImport, setResult)}>{pending ? t.common.saving : t.import.confirm}</Button>
      ) : (
        <Button disabled={pending || !text.trim()} onClick={() => run(previewImport, setPreview)}>
          {pending ? t.common.saving : t.import.check}
        </Button>
      )}
      <Button asChild variant="ghost"><Link href="/clients">{t.common.cancel}</Link></Button>
    </div>
  );
}
