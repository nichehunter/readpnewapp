import ContractorDashboard from "@/features/contractor/dasboard/Dashboard";

export const metadata = {
  title: "Contractor Dashboard | READP",
  description:
    "READP Contractor Dashboard — Manage assigned contracts, monitor construction progress, track inspections, certificates, invoices, and payments for rural electrification projects.",
};

export default function DashboardPage() {
  return <ContractorDashboard />;
}
