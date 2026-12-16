"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { SavingButtonLabel } from "@/components/common/saving-button-label"

type UnsavedChangesDialogProps = {
  open: boolean
  onStay: () => void
  onDiscard: () => void
  onSaveAndLeave?: () => void
  saving?: boolean
  title?: string
  description?: string
  discardLabel?: string
  saveLabel?: string
  savingLabel?: string
}

export function UnsavedChangesDialog({
  open,
  onStay,
  onDiscard,
  onSaveAndLeave,
  saving = false,
  title = "Neuložené změny",
  description = "Máte rozepsané změny, které nejsou uložené. Co chcete udělat?",
  discardLabel = "Odejít bez uložení",
  saveLabel = "Uložit a odejít",
  savingLabel = "Ukládám…",
}: UnsavedChangesDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onStay()}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:flex-col sm:items-stretch">
          {onSaveAndLeave && (
            <AlertDialogAction
              className="w-full whitespace-normal bg-[#00847C] py-2.5 text-white hover:bg-[#0B6D73]"
              onClick={onSaveAndLeave}
              disabled={saving}
            >
              <SavingButtonLabel
                saving={saving}
                savingText={savingLabel}
                idleText={saveLabel}
              />
            </AlertDialogAction>
          )}
          <AlertDialogAction
            className="w-full whitespace-normal bg-destructive py-2.5 text-destructive-foreground hover:bg-destructive/90"
            onClick={onDiscard}
          >
            {discardLabel}
          </AlertDialogAction>
          <AlertDialogCancel onClick={onStay} className="w-full py-2.5">
            Zůstat
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
