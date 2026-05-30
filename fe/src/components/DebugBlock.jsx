import { useState } from 'react';

export default function DebugBlock({ data }) {
  const [open, setOpen] = useState(false);
  if (!data) return null;
  return (
    <div className="debug-panel">
      <button type="button" className="debug-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {open ? 'Ẩn' : 'Hiện'} chi tiết kỹ thuật (debug)
      </button>
      {open ? (
        <div className="debug-box">
          <pre>{JSON.stringify(data, null, 2)}</pre>
        </div>
      ) : null}
    </div>
  );
}
