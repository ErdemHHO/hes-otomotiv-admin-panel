import React from "react";
import { Modal } from "react-bootstrap";

function ConfirmDialog({ show, title, children, confirmLabel = "Sil", busy = false, onConfirm, onCancel }) {
  return (
    <Modal show={show} onHide={onCancel} centered size="sm" backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title as="h5">{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>{children}</Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={busy}>
          Vazgeç
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy} autoFocus>
          {busy ? "Siliniyor…" : confirmLabel}
        </button>
      </Modal.Footer>
    </Modal>
  );
}

export default ConfirmDialog;
