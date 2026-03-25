'use client';

export type ModalKind = 'success' | 'error' | 'info';

export type FeedbackModalState = {
  open: boolean;
  title: string;
  message: string;
  kind: ModalKind;
  countdown: number;
  onOk?: () => void;
};

type FeedbackModalProps = {
  modal: FeedbackModalState;
  okEnabled: boolean;
  onConfirm: () => void;
};

export function FeedbackModal({ modal, okEnabled, onConfirm }: FeedbackModalProps) {
  if (!modal.open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,.4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 9999,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          background: '#fff',
          color: '#111',
          borderRadius: 12,
          border: '1px solid #e5e7eb',
          boxShadow: '0 10px 40px rgba(0,0,0,.15)',
          padding: 20,
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div style={{ marginBottom: 8 }}>
          <h3 style={{ margin: 0, fontSize: 18 }}>{modal.title}</h3>
          <p className="modal-message" style={{ margin: '8px 0 0', color: '#555' }}>
            {modal.message}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
          <button onClick={onConfirm} disabled={!okEnabled} title={!okEnabled ? 'Aguarde a leitura' : 'Confirmar'}>
            {okEnabled ? 'OK' : `OK (${modal.countdown})`}
          </button>
        </div>
      </div>
    </div>
  );
}
