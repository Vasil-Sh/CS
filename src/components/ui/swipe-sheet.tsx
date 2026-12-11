import type { ReactNode } from "react";
import { DialogContent } from "@/components/ui/dialog";
import { useSwipeClose } from "@/hooks/useSwipeClose";

/**
 * Dialog content that is a bottom sheet on phones: a grab handle on top and
 * drag-down-to-close. On wider screens it stays a normal centred dialog.
 */
export function SwipeSheet({
  className,
  onClose,
  children,
}: {
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useSwipeClose(onClose);
  return (
    <DialogContent ref={ref} className={className} hideCloseButton>
      <span className="mq-grab" aria-hidden="true" />
      {children}
    </DialogContent>
  );
}
