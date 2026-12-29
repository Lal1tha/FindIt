import { useRef } from "react";
export default function ConfirmDialog({ label, prompt, onConfirm }) {
  const ref = useRef();
  return (
    <>
      <button
        className="outlineBtn"
        type="button"
        onClick={() => ref.current.showModal()}
      >
        {label}
      </button>
      <dialog ref={ref}>
        <h3>{prompt || label + "?"}</h3>
        <div className="row mt-5">
          <button type="button" onClick={() => ref.current.close()}>
            Cancel
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              ref.current.close();
              onConfirm();
            }}
          >
            Confirm
          </button>
        </div>
      </dialog>
    </>
  );
}
