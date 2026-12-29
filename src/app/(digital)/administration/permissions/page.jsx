import PermissionManagement from "@/features/administration/permission/PermissionManagement";

export const metadata = {
  title: "Permissions | READP",
  description: "Manage permissions in the REA Digital Platform.",
};

export default function PermissionsPage() {
  return <PermissionManagement />;
}
