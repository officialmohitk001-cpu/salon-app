import Link from "next/link";
import { requireSalon } from "@/lib/salon";
import { signOut } from "./login/actions";

export default async function Home() {
  const { salon } = await requireSalon();
  const branch = salon.branches[0];

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">{salon.name}</h1>
        {branch && <p className="text-zinc-600">{branch.name} branch</p>}
      </div>
      <Link
        href="/bookings/new"
        className="flex h-12 items-center justify-center rounded-lg bg-zinc-900 px-4 font-medium text-white"
      >
        New booking
      </Link>
      <Link
        href="/customers"
        className="flex h-12 items-center justify-center rounded-lg border border-zinc-300 px-4 font-medium"
      >
        Customers
      </Link>
      <Link
        href="/services"
        className="flex h-12 items-center justify-center rounded-lg border border-zinc-300 px-4 font-medium"
      >
        Services
      </Link>
      <p className="text-zinc-600">The list of bookings by day comes in the next step.</p>
      <form action={signOut} className="mt-auto">
        <button type="submit" className="h-12 w-full rounded-lg border border-zinc-300 font-medium">
          Sign out
        </button>
      </form>
    </main>
  );
}
