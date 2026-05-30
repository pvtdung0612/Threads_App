export default function WarningsBlock({ warnings }) {
  if (!warnings?.length) return null;
  return (
    <div className="warn-box">
      <strong>Lưu ý</strong>
      <ul>
        {warnings.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ul>
    </div>
  );
}
