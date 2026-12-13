import { useCallback, useEffect, useId, useRef } from "react";
import "./ReviewDialog.css";
import "./AdminDialog.css";

// A modal <dialog> in the same look as ReviewDialog (it reuses its rd-* styles): focus stays
// inside, Esc closes it (unless `busy`), and onClose() runs once it has really closed.
// `children` is the body; `footer` the buttons. Pass `onSubmit` to make the dialog a form.
export default function AdminDialog({ title, subtitle, busy = false, onClose, onSubmit, footer, children, wide = false }) {
  const dialogRef = useRef(null);
  const titleId = `${useId()}-title`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const close = useCallback(() => dialogRef.current?.close(), []);
  const Wrapper = onSubmit ? "form" : "div";

  return (
    <dialog
      ref={dialogRef}
      className={`review-dialog${wide ? " is-wide" : ""}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
    >
      <Wrapper {...(onSubmit ? { onSubmit: (e) => onSubmit(e, close), noValidate: true } : {})}>
        <header className="rd-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {subtitle && <p className="rd-sub">{subtitle}</p>}
          </div>
          <button type="button" className="rd-close" onClick={close} disabled={busy} aria-label="Close">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <div className="rd-body">{children}</div>
        {footer && <footer className="rd-foot">{typeof footer === "function" ? <FooterSlot render={footer} close={close} /> : footer}</footer>}
      </Wrapper>
    </dialog>
  );
}

// Renders a footer given as (close) => buttons; close() only runs on click, never during render.
function FooterSlot({ render, close }) {
  return render(close);
}
