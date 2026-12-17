import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { supabase, isConfigured } from './supabase.js';
import Welcome from './pages/Welcome.jsx';
import Auth from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import WorkoutEdit from './pages/WorkoutEdit.jsx';
import WorkoutRun from './pages/WorkoutRun.jsx';
import Progress from './pages/Progress.jsx';
import Tools from './pages/Tools.jsx';
import ExerciseDetail from './pages/ExerciseDetail.jsx';
import Muscles from './pages/Muscles.jsx';
import MonthSummary from './pages/MonthSummary.jsx';
import Body from './pages/Body.jsx';
import Profile from './pages/Profile.jsx';
import TabBar from './components/TabBar.jsx';
import Pro from './pages/Pro.jsx';
import Onboarding from './pages/Onboarding.jsx';
import History from './pages/History.jsx';
import SessionDetail from './pages/SessionDetail.jsx';
import { Terms, Privacy } from './pages/Legal.jsx';
import { PlanProvider } from './plan.jsx';
import SyncBanner from './components/SyncBanner.jsx';

const SessionContext = createContext({ session: null, loading: true });
export const useSession = () => useContext(SessionContext);

function RequireAuth({ children }) {
  const { session, loading } = useSession();
  if (!isConfigured) return children; // modo demonstração
  if (loading) return <div className="screen center"><div className="spinner" aria-label="Carregando" /></div>;
  if (!session) return <Navigate to="/entrar" replace />;
  return children;
}

// Telas principais com a barra de abas embaixo.
function Tabs({ children }) {
  return (
    <RequireAuth>
      {children}
      <TabBar />
    </RequireAuth>
  );
}

function GuestOnly({ children }) {
  const { session, loading } = useSession();
  if (loading) return <div className="screen center"><div className="spinner" aria-label="Carregando" /></div>;
  if (session) return <Navigate to="/app" replace />;
  return children;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isConfigured);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <SessionContext.Provider value={{ session, loading }}>
      <PlanProvider session={session}>
      {!isConfigured && (
        <div className="config-banner" role="status">
          Modo demonstração: o login ainda não está ligado e os dados ficam só neste aparelho.
        </div>
      )}
      {session && <SyncBanner />}
      <Routes>
        <Route path="/" element={<GuestOnly><Welcome /></GuestOnly>} />
        <Route path="/criar-conta" element={<GuestOnly><Auth mode="signup" /></GuestOnly>} />
        <Route path="/entrar" element={<GuestOnly><Auth mode="login" /></GuestOnly>} />
        <Route path="/termos" element={<Terms />} />
        <Route path="/privacidade" element={<Privacy />} />
        <Route path="/app/comecar" element={<RequireAuth><Onboarding /></RequireAuth>} />
        <Route path="/app" element={<Tabs><Home /></Tabs>} />
        <Route path="/app/corpo" element={<Tabs><Body /></Tabs>} />
        <Route path="/app/perfil" element={<Tabs><Profile /></Tabs>} />
        <Route path="/app/treino/:id" element={<RequireAuth><WorkoutEdit /></RequireAuth>} />
        <Route path="/app/evolucao" element={<Tabs><Progress /></Tabs>} />
        <Route path="/app/calculadoras" element={<RequireAuth><Tools /></RequireAuth>} />
        <Route path="/app/exercicio/:nome" element={<RequireAuth><ExerciseDetail /></RequireAuth>} />
        <Route path="/app/musculos" element={<RequireAuth><Muscles /></RequireAuth>} />
        <Route path="/app/resumo" element={<RequireAuth><MonthSummary /></RequireAuth>} />
        <Route path="/app/historico" element={<RequireAuth><History /></RequireAuth>} />
        <Route path="/app/historico/:id" element={<RequireAuth><SessionDetail /></RequireAuth>} />
        <Route path="/app/pro" element={<RequireAuth><Pro /></RequireAuth>} />
        <Route path="/app/treino/:id/iniciar" element={<RequireAuth><WorkoutRun /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PlanProvider>
    </SessionContext.Provider>
  );
}
