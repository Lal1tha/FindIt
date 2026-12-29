export default function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="stat">
      {Icon && <Icon size={26} />}
      <div>
        <strong>{value}</strong>
        <small>{label}</small>
      </div>
    </div>
  );
}
