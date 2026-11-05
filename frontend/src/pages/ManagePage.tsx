import { Link } from 'react-router-dom';

export function ManagePage() {
  return (
    <main style={{ padding: 32 }}>
      <h1>Gerenciar feeds e pastas</h1>
      <p>Esta tela será implementada na fase 6.</p>
      <Link to="/articles">Voltar para os artigos</Link>
    </main>
  );
}
