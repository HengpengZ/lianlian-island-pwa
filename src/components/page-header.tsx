export function PageHeader({
  title,
  subtitle,
  kicker,
}: {
  title: string;
  subtitle: string;
  kicker?: string;
}) {
  return (
    <header className="page-header">
      {kicker ? <p className="eyebrow">{kicker}</p> : null}
      <h2>{title}</h2>
      <p>{subtitle}</p>
    </header>
  );
}

