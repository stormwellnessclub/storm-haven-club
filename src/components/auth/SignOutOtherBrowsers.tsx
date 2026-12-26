import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Wraps a button. After a confirmation it ends this account's sign-in on every
 * other browser and device, and keeps the one in use signed in.
 */
export function SignOutOtherBrowsers({ children }: { children: ReactNode }) {
  const { signOutOtherBrowsers, user } = useAuth();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    const { error } = await signOutOtherBrowsers();
    setBusy(false);
    if (error) {
      toast.error("Couldn't sign out the other browsers. Nothing was changed. Please try again.");
      return;
    }
    toast.success("Signed out of all other browsers. You are still signed in here.");
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sign out of all other browsers?</AlertDialogTitle>
          <AlertDialogDescription>
            {user?.email ? `${user.email} ` : "This account "}
            will be signed out on every other browser, computer and phone. You stay signed in on this one.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={busy}>
            Sign out other browsers
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
