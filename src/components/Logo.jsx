// Logo do Evolufit: "full" mostra a marca grande com o nome embaixo (tela de boas-vindas).
export default function Logo({ full = false }) {
  if (full) {
    return <img className="logo-full" src="/logo-full.png" alt="Evolufit" width="720" height="281" />;
  }
  return (
    <div className="logo" role="img" aria-label="Evolufit">
      <img className="logo-mark-img" src="/logo-mark.png" alt="" width="251" height="96" />
      <img className="logo-word-img" src="/logo-word.png" alt="" width="667" height="72" />
    </div>
  );
}
