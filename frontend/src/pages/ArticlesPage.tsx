import { AppShell } from '../components/shell/AppShell';

export function ArticlesPage() {
  return (
    <AppShell
      sidebar={<p className="placeholder">Filtros, feeds e pastas</p>}
      list={<p className="placeholder">Lista de artigos</p>}
      reader={<p className="placeholder">Selecione um artigo para ler</p>}
    />
  );
}
