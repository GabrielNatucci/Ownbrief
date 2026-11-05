import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <main style={{ padding: 32 }}>
      <h1>Página não encontrada</h1>
      <Link to="/articles">Voltar para os artigos</Link>
    </main>
  );
}
