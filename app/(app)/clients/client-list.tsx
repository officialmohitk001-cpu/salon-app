"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Field } from "@/components/field";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { ClientRow } from "@/lib/clients";
import { t } from "@/lib/i18n";
import { formatMobile } from "@/lib/mobile";
import { searchClients } from "./actions";

export function ClientList({ initial, limit }: { initial: ClientRow[]; limit: number }) {
  const [clients, setClients] = useState(initial);
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);

  function search(text: string) {
    setQuery(text);
    clearTimeout(timer.current);
    const turn = ++latest.current; // a slow answer must not replace a newer one
    timer.current = setTimeout(async () => {
      try {
        const found = await searchClients(text);
        if (turn !== latest.current) return;
        setClients(found);
        setFailed(false);
      } catch {
        if (turn === latest.current) setFailed(true);
      }
    }, 250);
  }

  return (
    <>
      <Field label={t.clients.search} htmlFor="search">
        <Input id="search" type="search" autoComplete="off" maxLength={100} value={query} onChange={(event) => search(event.target.value)} />
      </Field>
      <p aria-live="polite" className={failed || clients.length === 0 ? "rounded-lg bg-muted p-4" : "sr-only"}>
        {failed ? t.common.errorBody : clients.length === 0 ? (query ? t.clients.noMatch : t.clients.empty) : `${clients.length} ${t.clients.found}`}
      </p>
      <ul className="grid gap-2">
        {clients.map((client) => (
          <li key={client.id}>
            <Link href={`/clients/${client.id}`} className="flex min-h-16 items-center justify-between gap-4 rounded-lg border px-4 py-2 hover:border-primary">
              <span className="min-w-0">
                <span className="block truncate font-medium">{client.name}</span>
                <span className="text-sm text-muted-foreground">{formatMobile(client.mobile)}</span>
              </span>
              <span className="flex flex-wrap justify-end gap-1">
                {client.tags.slice(0, 3).map((tag) => <Badge key={tag} variant="secondary">{tag}</Badge>)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {clients.length === limit && <p className="text-sm text-muted-foreground">{t.clients.more}</p>}
    </>
  );
}
