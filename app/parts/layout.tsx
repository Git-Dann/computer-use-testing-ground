import './parts.css';
export default function PartsLayout({ children }: { children: React.ReactNode }) {
  return <div className="parts-root">{children}</div>;
}
