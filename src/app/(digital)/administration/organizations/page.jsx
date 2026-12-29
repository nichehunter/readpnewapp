import OrganizationManagement from "@/features/administration/organization/OrganizationManagement";

export const metadata = {
  title: "Organizations | READP",
  description: "Manage organizations in the REA Digital Platform.",
};

export default function OrganizationsPage() {
  return <OrganizationManagement />;
}
