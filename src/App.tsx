import { AccountGate } from "./components/AccountGate";
import { DashboardShell } from "./components/DashboardShell";
import { RoleCard } from "./components/RoleCard";
import { roles } from "./data/roles";

export default function App() {
  return (
    <AccountGate>
      {({ user, onLogout, isLoggingOut }) => (
        <DashboardShell user={user} onLogout={onLogout} isLoggingOut={isLoggingOut}>
          <main className="flex flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
            <section className="mx-auto w-full max-w-6xl" aria-labelledby="role-selection-title">
              <div className="mx-auto mb-8 max-w-2xl text-center">
                <p className="text-sm font-semibold uppercase tracking-normal text-action-dark">NetTransit command</p>
                <h1 id="role-selection-title" className="mt-3 text-4xl font-semibold tracking-normal text-white sm:text-5xl">
                  Select your shift role
                </h1>
                <p className="mt-4 text-base leading-7 text-white/68 sm:text-[17px]">
                  Open the workspace built for your current duty position across routes, fleet movement, and field response.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                {roles.map((role) => (
                  <RoleCard key={role.title} {...role} />
                ))}
              </div>
            </section>
          </main>
        </DashboardShell>
      )}
    </AccountGate>
  );
}
