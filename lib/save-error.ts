import { t } from "@/lib/i18n";

/** Turns a database refusal into a sentence the salon can act on. */
export function saveError(error: { code: string; message: string }) {
  if (error.message.includes("services_name")) return { error: t.errors.serviceExists };
  if (error.message.includes("clients_salon_id_mobile_key")) return { error: t.errors.clientExists };
  if (error.message.includes("staff_mobile_active")) return { error: t.errors.mobileTaken };
  if (error.message.includes("staff_email_active")) return { error: t.errors.emailTaken };
  if (error.message.includes("cannot_change_self")) return { error: t.errors.self };
  console.error("Save failed, database code", error.code); // never log the message: it can hold client data
  return { error: t.errors.generic };
}
