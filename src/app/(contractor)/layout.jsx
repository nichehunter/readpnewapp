import DigitalLayout from "@/layouts/DigitalLayout";
import AuthGuard from "@/features/auth/components/AuthGuard";
import AuthSessionProvider from "@/features/auth/components/AuthSessionProvider";
import { AUTH_STAGES } from "@/store/authStore";
import { WORKSPACES } from "@/config/navigation/workspace";
export default function ContractorRootLayout({ children }) {
  return (
    <AuthGuard
      allowedStage={AUTH_STAGES.AUTHENTICATED}
      allowedUserTypes={["contractor"]}
      allowedWorkspaces={[WORKSPACES.CONTRACTOR]}
    >
      <AuthSessionProvider>
        <DigitalLayout>{children}</DigitalLayout>
      </AuthSessionProvider>
    </AuthGuard>
  );
}
