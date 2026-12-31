import { FrontDeskShell } from "./FrontDeskShell";
import { BareAdminLayoutProvider } from "@/components/admin/BareAdminLayoutContext";
import CafeMenuManager from "@/pages/admin/CafeMenuManager";

export default function FrontDeskMenuPage() {
  return (
    <FrontDeskShell>
      <BareAdminLayoutProvider>
        <CafeMenuManager />
      </BareAdminLayoutProvider>
    </FrontDeskShell>
  );
}