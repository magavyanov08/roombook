import type { ReactNode } from 'react';
import { useModalDialog } from '../hooks/useModalDialog';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ title, onClose, children }: ModalProps) {
  const dialogRef = useModalDialog();

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal__body">
        <button type="button" className="modal__close" aria-label="Закрыть" onClick={onClose}>
          ×
        </button>
        {children}
      </div>
    </dialog>
  );
}
