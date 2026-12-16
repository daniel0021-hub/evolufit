// Página inicial pública: apresenta o Evolufit e leva ao cadastro.
import { Link, useSearchParams } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import MuscleMap from '../components/MuscleMap.jsx';
import { isConfigured } from '../supabase.js';
import { PRICES, FREE_WORKOUTS } from '../plan.jsx';

const SETS = [
  { n: 1, prev: '60 × 12', kg: 62.5, reps: 12, done: true },
  { n: 2, prev: '70 × 10', kg: 72.5, reps: 10, done: true },
  { n: 3, prev: '75 × 8', kg: 77.5, reps: 8, done: true },
  { n: 4, prev: '75 × 8', kg: 77.5, reps: 8, done: false },
];

const DEMO_MUSCLES = { Peito: 14, Costas: 12, Ombros: 9, Bíceps: 7, Tríceps: 8, Abdômen: 4, Quadríceps: 16, Posterior: 10, Glúteos: 12, Panturrilha: 3 };

const Icon = ({ d }) => (
  <span className="lp-icon" aria-hidden="true">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
  </span>
);

const FEATURES = [
  { icon: <><path d="M4 6h16M4 12h16M4 18h10" /></>, title: 'Registro em segundos', desc: 'Veja o que fez na última vez ao lado de cada série e repita com um toque.' },
  { icon: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></>, title: 'Cronômetro de descanso', desc: 'Começa sozinho quando você marca a série e avisa a hora de voltar.' },
  { icon: <><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /></>, title: 'IA que monta o treino', desc: 'Conte seu objetivo, nível e dias livres e receba uma divisão completa.' },
  { icon: <><path d="M4 20l6-6 4 4 6-8" /><path d="M16 10h4v4" /></>, title: 'Gráficos e recordes', desc: 'Carga, 1RM estimado e volume de cada exercício, com aviso de recorde.' },
  { icon: <><circle cx="12" cy="6" r="3" /><path d="M7 21l1-7-3-3 4-2h6l4 2-3 3 1 7" /></>, title: 'Mapa de músculos', desc: 'Descubra quais músculos você treinou e onde está deixando de lado.' },
  { icon: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></>, title: 'Funciona como app', desc: 'Instale na tela inicial do celular. Sem loja, sem ocupar espaço.' },
];

const STEPS = [
  { n: '1', title: 'Crie a conta', desc: 'Com Google ou e-mail, em menos de um minuto.' },
  { n: '2', title: 'Monte o treino', desc: 'Pela IA, por um modelo pronto ou do seu jeito.' },
  { n: '3', title: 'Treine e evolua', desc: 'Marque as séries e acompanhe cada quilo a mais.' },
];

const FAQ = [
  { q: 'Preciso pagar para usar?', a: `Não. O plano grátis deixa você salvar até ${FREE_WORKOUTS} treinos e registrar quantos treinos quiser. Toda conta nova ganha 7 dias do Pro para testar tudo.` },
  { q: 'Preciso cadastrar cartão no teste grátis?', a: 'Não. O teste de 7 dias começa sozinho quando você cria a conta. Quando acabar, a conta volta para o plano grátis, sem cobrança.' },
  { q: 'Como cancelo o Pro?', a: 'No app, em Perfil, Plano, Gerenciar assinatura. O Pro continua liberado até o fim do período pago. E se pedir em até 7 dias depois da primeira cobrança, você recebe o valor de volta.' },
  { q: 'Funciona no iPhone e no Android?', a: 'Sim. O Evolufit abre no navegador de qualquer celular ou computador, e dá para instalar na tela inicial como um app.' },
  { q: 'Meus dados ficam seguros?', a: 'Seus treinos ficam salvos na nuvem, só a sua conta tem acesso, e você pode baixar ou apagar tudo quando quiser.' },
  { q: 'A IA substitui um personal?', a: 'Não. Ela monta um ponto de partida bom e organizado, mas não conhece o seu corpo. Se tiver dor ou lesão, fale com um profissional.' },
];

function Check() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
}

function Cta({ children = 'Começar grátis' }) {
  return (
    <div className="stack-8">
      <Link to="/criar-conta" className="btn btn-primary">{children}</Link>
      <p className="muted small center-text">7 dias de Pro grátis · sem cartão</p>
    </div>
  );
}

export default function Welcome() {
  const [params] = useSearchParams();
  const deleted = params.get('conta') === 'excluida';

  return (
    <main className="screen landing">
      <header className="row-between">
        <Logo full />
        <Link to="/entrar" className="btn-small lp-login">Entrar</Link>
      </header>

      {deleted && <p className="msg info" role="status">Sua conta e todos os seus dados foram excluídos.</p>}

      <section className="stack-16 lp-hero">
        <h1 className="hero">Registre cada série.<br /><span className="accent">Veja cada evolução.</span></h1>
        <p className="muted lead">O app de treino para quem leva a academia a sério: monte o treino com IA, registre cargas em segundos e veja seu progresso em gráficos.</p>
        <Cta />
        {!isConfigured && <Link to="/app" className="btn btn-ghost">Testar sem conta</Link>}
      </section>

      <section className="card" aria-label="Exemplo de treino no app">
        <div className="card-head">
          <div>
            <div className="muted small">Treino A · Peito e tríceps</div>
            <div className="card-title">Supino reto</div>
          </div>
          <span className="pill">Em andamento</span>
        </div>
        <div className="sets lp-sets">
          <span className="th">SÉRIE</span>
          <span className="th">ANTERIOR</span>
          <span className="th">KG</span>
          <span className="th">REPS</span>
          <span />
          {SETS.map((s) => (
            <div className="set-row" key={s.n}>
              <span className="set-n">{s.n}</span>
              <span className="muted small">{s.prev}</span>
              <span className="cell">{s.kg.toLocaleString('pt-BR')}</span>
              <span className="cell">{s.reps}</span>
              {s.done ? (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Série concluída"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#5B6068" strokeWidth="2" role="img" aria-label="Série pendente"><circle cx="12" cy="12" r="8" /></svg>
              )}
            </div>
          ))}
        </div>
        <div className="card-foot muted small">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 20l6-6 4 4 6-8" /></svg>
          +2,5 kg desde a semana passada
        </div>
      </section>

      <section className="stack-16" aria-labelledby="lp-feat">
        <h2 id="lp-feat" className="lp-h2">Tudo o que você precisa no treino</h2>
        <div className="lp-features">
          {FEATURES.map((f) => (
            <div key={f.title} className="lp-feature">
              <Icon d={f.icon} />
              <span className="strong">{f.title}</span>
              <span className="muted small">{f.desc}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card stack-12" aria-labelledby="lp-map">
        <h2 id="lp-map" className="lp-h2">Veja onde você está treinando</h2>
        <p className="muted small">O mapa mostra quantas séries cada músculo recebeu na semana. Quanto mais forte a cor, mais treinado.</p>
        <MuscleMap perWeek={DEMO_MUSCLES} compact />
      </section>

      <section className="stack-16" aria-labelledby="lp-how">
        <h2 id="lp-how" className="lp-h2">Comece em 3 passos</h2>
        <ol className="lp-steps">
          {STEPS.map((s) => (
            <li key={s.n}>
              <span className="lp-step-n" aria-hidden="true">{s.n}</span>
              <span className="stack-0"><span className="strong">{s.title}</span><span className="muted small">{s.desc}</span></span>
            </li>
          ))}
        </ol>
      </section>

      <section className="stack-16" aria-labelledby="lp-price">
        <h2 id="lp-price" className="lp-h2">Planos</h2>
        <div className="card lp-plan">
          <span className="strong">Grátis</span>
          <span className="lp-price">R$ 0</span>
          <ul className="lp-list">
            <li><Check /> Até {FREE_WORKOUTS} treinos salvos</li>
            <li><Check /> Registro ilimitado de treinos feitos</li>
            <li><Check /> Cronômetro de descanso e histórico</li>
            <li><Check /> Biblioteca de exercícios e calculadoras</li>
          </ul>
        </div>
        <div className="card lp-plan lp-plan-pro">
          <div className="row-between">
            <span className="strong">Evolufit Pro</span>
            <span className="pill">7 dias grátis</span>
          </div>
          <span className="lp-price">{PRICES.monthly.price}<small className="muted small"> /mês</small></span>
          <span className="muted small">ou {PRICES.yearly.price} por ano ({PRICES.yearly.monthly})</span>
          <ul className="lp-list">
            <li><Check /> Treinos ilimitados</li>
            <li><Check /> IA que monta o seu treino</li>
            <li><Check /> Gráficos, 1RM e recordes por exercício</li>
            <li><Check /> Mapa de músculos e resumo do mês</li>
            <li><Check /> Lembrete de treino no celular</li>
            <li><Check /> Fotos nos exercícios</li>
          </ul>
          <Link to="/criar-conta" className="btn btn-primary">Testar o Pro grátis</Link>
        </div>
      </section>

      <section className="stack-12" aria-labelledby="lp-faq">
        <h2 id="lp-faq" className="lp-h2">Perguntas frequentes</h2>
        <div className="lp-faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p className="muted small">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="stack-16 lp-final">
        <h2 className="lp-h2 center-text">Seu próximo recorde começa hoje.</h2>
        <Cta>Criar conta grátis</Cta>
        <Link to="/entrar" className="btn btn-outline">Já tenho conta · Entrar</Link>
      </section>

      <footer className="lp-footer">
        <Logo />
        <nav className="lp-links" aria-label="Links">
          <Link to="/termos">Termos de uso</Link>
          <Link to="/privacidade">Política de privacidade</Link>
        </nav>
        <p className="muted small">© {new Date().getFullYear()} Evolufit</p>
      </footer>
    </main>
  );
}
