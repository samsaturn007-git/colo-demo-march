import { Sidebar } from "@/components/dashboard/sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-[#f8f9fb] dark:bg-slate-950 text-slate-900 dark:text-slate-50 font-sans">
      <Sidebar />
      <main className="flex-1 overflow-y-auto min-w-0">
        <div className="p-6 md:p-8 max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
