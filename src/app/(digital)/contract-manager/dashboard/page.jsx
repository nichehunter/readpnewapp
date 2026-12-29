import ContractManagerDashboard from "@/features/contractmanager/dashboard/Dashboard";

export const metadata = {
  title: "Contract Manager Dashboard | READP",
  description:
    "READP Contract Manager Dashboard — Manage assigned contracts, monitor construction progress, track inspections, certificates, invoices, and payments for rural electrification projects.",
};

export default function DashboardPage() {
  return <ContractManagerDashboard />;
}
