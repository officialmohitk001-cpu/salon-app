import { requireFrontDesk } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { MAX_BYTES } from "@/lib/import-clients";
import { ImportForm } from "./import-form";

export default async function ImportPage() {
  await requireFrontDesk();
  return (
    <>
      <h1 className="text-2xl font-semibold">{t.import.title}</h1>
      <ImportForm maxBytes={MAX_BYTES} />
    </>
  );
}
