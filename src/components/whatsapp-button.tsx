import Link from "next/link";
import { confirmationMessage, whatsappLink } from "@/lib/whatsapp";

// Green button that opens WhatsApp with the confirmation ready; the owner presses send in WhatsApp.
export function WhatsAppButton(props: { customerName: string; phone: string | null; service: string; salon: string; startsAt: string }) {
  if (!props.phone) {
    return (
      <Link href={`/customers?q=${encodeURIComponent(props.customerName)}`} className="text-zinc-700 underline">
        Add a mobile number to send WhatsApp
      </Link>
    );
  }
  return (
    <a
      href={whatsappLink(props.phone, confirmationMessage({ ...props, startsAt: props.startsAt }))}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-12 items-center justify-center rounded-lg bg-green-700 px-4 font-medium text-white"
    >
      Send on WhatsApp
    </a>
  );
}
