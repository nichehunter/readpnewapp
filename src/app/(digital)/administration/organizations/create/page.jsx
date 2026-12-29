import OrganizationCreate from "@/features/administration/organization/OrganizationCreate";

export const metadata = {
  title: "Organizations | READP",
  description: "Manage organizations in the REA Digital Platform.",
};

export default function OrganizationCreatePage() {
  return <OrganizationCreate />;
}
