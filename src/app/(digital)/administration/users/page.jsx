import UserManagement from "@/features/administration/user/UserManagement";

export const metadata = {
  title: "Users | READP",
  description: "Manage users in the REA Digital Platform.",
};

export default function UsersPage() {
  return <UserManagement />;
}
