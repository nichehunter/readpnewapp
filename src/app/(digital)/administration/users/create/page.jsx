import UserCreate from "@/features/administration/user/UserCreate";

export const metadata = {
  title: "Users | READP",
  description: "Manage users in the REA Digital Platform.",
};

export default function UserCreatePage() {
  return <UserCreate />;
}
