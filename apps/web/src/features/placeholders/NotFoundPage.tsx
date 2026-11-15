import { Link } from "react-router-dom";
import { EmptyState } from "@/components/ui";
import { useDict } from "@/i18n";

export default function NotFoundPage() {
  const d = useDict();
  return (
    <div className="page">
      <EmptyState title={d.errors.notFound}>
        <p className="small">{d.errors.notFoundHint}</p>
        <Link to="/" className="btn btn--primary" style={{ marginTop: 8 }}>
          {d.nav.home}
        </Link>
      </EmptyState>
    </div>
  );
}
