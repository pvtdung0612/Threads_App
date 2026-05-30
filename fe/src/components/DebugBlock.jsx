export default function DebugBlock({ data }) {
  if (!data) return null;
  return (
    <div className="debug-box">
      <strong>Debug</strong>
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}
