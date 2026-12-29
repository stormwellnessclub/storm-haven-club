import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";

/** The panel that opens from the right for one piece of work at a time. */
export function Drawer({ title, about, onClose, children }: { title: string; about?: string; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="ea-shade" />
        <Dialog.Content className="ea-skin ea-drawer" {...(about ? {} : { "aria-describedby": undefined })}>
          <div className="ea-flex"><small className="ea-cap">Executive Office</small><Dialog.Close className="ea-button">Close</Dialog.Close></div>
          <Dialog.Title asChild><h2>{title}</h2></Dialog.Title>
          {about && <Dialog.Description className="ea-dim">{about}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
