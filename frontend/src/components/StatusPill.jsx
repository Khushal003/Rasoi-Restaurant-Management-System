export default function StatusPill({ map, status }) {
  const s = map[status] || { label: status, cls: 'grey' };
  return (
    <span className={`pill pill-${s.cls}`}>
      <i />
      {s.label}
    </span>
  );
}
