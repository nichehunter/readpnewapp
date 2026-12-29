import DashboardOverview from "@/features/rea/dashboard/DashboardOverview";

export const metadata = {
  title: "Dashboard | READP",
  description:
    "READP Dashboard — Monitor rural electrification, project implementation, GIS coverage, funding, and energy transformation across Tanzania.",
};

export default function DashboardPage() {
  return <DashboardOverview />;
}
