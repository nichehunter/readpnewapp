import HouseholdManagement from "@/features/rea/boundary/household/HouseholdManagement";

export const metadata = {
  title: "Households | READP",
  description: "Manage households in the REA Digital Platform.",
};

export default function HouseholdsPage() {
  return <HouseholdManagement />;
}
