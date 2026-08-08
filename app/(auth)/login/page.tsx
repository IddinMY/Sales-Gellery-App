import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Card } from "@/components/ui";
import { BuildingIcon } from "@/components/icons";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in · Skyline Sales Gallery" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");

  return (
    <main className="flex min-h-dvh flex-col justify-center bg-slate-100 px-4 py-10">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
            <BuildingIcon width={28} height={28} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Skyline Sales Gallery
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Appointments, duty roster and events in one place.
          </p>
        </div>

        <Card className="p-5">
          <LoginForm />
        </Card>

        <div className="mt-5 rounded-2xl bg-slate-200/60 p-4 text-xs text-slate-600">
          <p className="mb-1 font-semibold text-slate-700">Demo logins</p>
          <p>
            Admin — <code>admin@skylineproperties.my</code>
          </p>
          <p>
            Agent — <code>faizal@skylineproperties.my</code>
          </p>
          <p className="mt-1">
            Password for both: <code>password123</code>
          </p>
        </div>
      </div>
    </main>
  );
}
