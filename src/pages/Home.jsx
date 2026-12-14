import { supabase } from '../supabase.js';
import { useSession } from '../App.jsx';
import Logo from '../components/Logo.jsx';

export default function Home() {
  const { session } = useSession();
  const user = session?.user;
  const name = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email;

  return (
    <main className="screen">
      <div className="row-between">
        <Logo />
        <button type="button" className="btn-small" onClick={() => supabase.auth.signOut()}>Sair</button>
      </div>

      <div className="stack-12">
        <p className="muted small">Você entrou como</p>
        <h1 className="title" style={{ wordBreak: 'break-word' }}>Olá, {name}</h1>
      </div>

      <section className="card empty">
        <div className="card-title">Nenhum treino ainda</div>
        <p className="muted">Em breve você vai poder montar seus treinos aqui, com exercícios, séries e repetições.</p>
      </section>
    </main>
  );
}
