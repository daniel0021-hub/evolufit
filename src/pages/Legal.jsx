// Termos de uso e Política de privacidade (páginas públicas).
import { Link, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo.jsx';

// E-mail de contato mostrado nas páginas. Vazio: as páginas indicam o próprio app.
export const CONTATO = 'evolufittreino@gmail.com';
export const ATUALIZADO = '16 de dezembro de 2026';

function Contato() {
  return CONTATO
    ? <>pelo e-mail <a href={`mailto:${CONTATO}`}>{CONTATO}</a></>
    : <>pelo próprio app, em <strong>Perfil</strong>, onde você baixa seus dados e exclui a sua conta quando quiser</>;
}

function Shell({ title, children }) {
  const navigate = useNavigate();
  return (
    <main className="screen legal">
      <div className="row-between">
        <button type="button" className="icon-btn" aria-label="Voltar" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <Link to="/" aria-label="Página inicial do Evolufit"><Logo /></Link>
      </div>
      <h1 className="title">{title}</h1>
      <p className="muted small">Atualizado em {ATUALIZADO}</p>
      {children}
      <p className="muted small legal-foot">
        <Link to="/termos">Termos de uso</Link> · <Link to="/privacidade">Política de privacidade</Link>
      </p>
    </main>
  );
}

export function Terms() {
  return (
    <Shell title="Termos de uso">
      <section>
        <h2>1. O que é o Evolufit</h2>
        <p>O Evolufit é um app para montar treinos, registrar séries, cargas e repetições e acompanhar a sua evolução. Ao criar uma conta ou usar o app, você concorda com estes termos e com a <Link to="/privacidade">Política de privacidade</Link>.</p>
      </section>
      <section>
        <h2>2. Sua conta</h2>
        <ul>
          <li>Você precisa ter pelo menos 13 anos. Menores de 18 anos devem usar o app com a autorização de um responsável.</li>
          <li>Você é responsável por manter a sua senha em segredo e pelas informações que coloca no app.</li>
          <li>Você pode excluir a sua conta a qualquer momento em <strong>Perfil → Excluir minha conta</strong>.</li>
        </ul>
      </section>
      <section>
        <h2>3. Saúde e segurança</h2>
        <p>O Evolufit é uma ferramenta de registro e organização. <strong>Ele não substitui um profissional de educação física, médico ou nutricionista.</strong> Os treinos sugeridos pelo app ou pela inteligência artificial são gerais e podem não servir para o seu caso. Antes de começar ou mudar a sua rotina de exercícios, principalmente se você tiver dor, lesão ou alguma condição de saúde, procure um profissional. Você treina por sua conta e risco.</p>
      </section>
      <section>
        <h2>4. Plano grátis e Evolufit Pro</h2>
        <ul>
          <li>O plano grátis permite até 3 treinos salvos e o registro ilimitado de treinos feitos.</li>
          <li>Toda conta nova ganha <strong>7 dias de teste grátis</strong> do Pro, sem precisar de cartão. Ao fim do teste, a conta volta para o plano grátis, a menos que você assine.</li>
          <li>O Pro custa <strong>R$ 14,90 por mês</strong> ou <strong>R$ 119,90 por ano</strong>. O pagamento é feito pelo Stripe, e o Evolufit não vê nem guarda os dados do seu cartão.</li>
          <li>A assinatura é <strong>renovada automaticamente</strong> no fim de cada período, até você cancelar.</li>
          <li>Você cancela quando quiser em <strong>Perfil → Plano → Gerenciar assinatura</strong>. O Pro continua liberado até o fim do período já pago, e não há novas cobranças.</li>
          <li><strong>Direito de arrependimento:</strong> se pedir em até 7 dias depois da primeira cobrança, você recebe o valor de volta por inteiro, como prevê o Código de Defesa do Consumidor.</li>
          <li>Se o preço mudar, avisamos antes. O novo valor só vale a partir da renovação seguinte.</li>
        </ul>
      </section>
      <section>
        <h2>5. Uso correto</h2>
        <p>Não é permitido usar o app para fins ilegais, tentar acessar dados de outras pessoas, sobrecarregar o serviço ou copiar o app para revender. Podemos suspender contas que fizerem isso.</p>
      </section>
      <section>
        <h2>6. Seus dados e seu conteúdo</h2>
        <p>Os treinos, cargas, fotos e medidas que você registra são seus. Usamos esses dados só para fazer o app funcionar, como explica a <Link to="/privacidade">Política de privacidade</Link>. Você pode baixar uma cópia de tudo em <strong>Perfil → Baixar meus dados</strong>.</p>
      </section>
      <section>
        <h2>7. Disponibilidade</h2>
        <p>Trabalhamos para o app ficar sempre no ar, mas podem acontecer falhas e pausas para manutenção. Recomendamos baixar os seus dados de vez em quando. Na medida permitida pela lei, não respondemos por perdas causadas por falhas de internet, do seu aparelho ou de serviços de terceiros.</p>
      </section>
      <section>
        <h2>8. Mudanças nestes termos</h2>
        <p>Podemos atualizar estes termos. Quando a mudança for importante, avisamos no app antes de ela valer.</p>
      </section>
      <section>
        <h2>9. Contato e lei aplicável</h2>
        <p>Fale com a gente <Contato />. Estes termos seguem as leis do Brasil.</p>
      </section>
    </Shell>
  );
}

export function Privacy() {
  return (
    <Shell title="Política de privacidade">
      <p className="lead">Resumo: guardamos só o necessário para o app funcionar, não vendemos os seus dados e você pode baixar ou apagar tudo quando quiser.</p>
      <section>
        <h2>1. Quais dados coletamos</h2>
        <ul>
          <li><strong>Conta:</strong> e-mail e, se você entrar com o Google, o nome e o e-mail da sua conta Google.</li>
          <li><strong>Perfil:</strong> nome, altura e meta de peso, se você preencher.</li>
          <li><strong>Treinos:</strong> treinos montados, exercícios, séries, cargas, repetições, anotações, datas e duração dos treinos feitos.</li>
          <li><strong>Corpo:</strong> registros de peso corporal.</li>
          <li><strong>Fotos:</strong> fotos que você adicionar aos exercícios.</li>
          <li><strong>Lembretes:</strong> dias, horário e o endereço técnico de notificação do seu aparelho, se você ligar o lembrete.</li>
          <li><strong>Assinatura:</strong> plano, situação e datas da assinatura. Os dados do cartão ficam só com o Stripe.</li>
        </ul>
        <p>Peso, medidas e dados de treino podem dizer algo sobre a sua saúde. Por isso, tratamos esses dados com cuidado extra e só para as finalidades abaixo.</p>
      </section>
      <section>
        <h2>2. Para que usamos</h2>
        <ul>
          <li>Guardar e mostrar os seus treinos, gráficos, recordes e evolução (execução do contrato com você).</li>
          <li>Montar treinos com inteligência artificial, quando você pede (execução do contrato).</li>
          <li>Enviar o lembrete de treino que você configurou (consentimento, que você pode desligar quando quiser).</li>
          <li>Cobrar e controlar a assinatura do Pro (execução do contrato e obrigação legal).</li>
          <li>Manter o app seguro e corrigir falhas (interesse legítimo).</li>
        </ul>
        <p><strong>Não vendemos seus dados e não usamos seus dados para anúncios.</strong></p>
      </section>
      <section>
        <h2>3. Com quem compartilhamos</h2>
        <p>Só com os serviços que fazem o app funcionar, cada um para a sua parte:</p>
        <ul>
          <li><strong>Supabase:</strong> banco de dados, login e armazenamento das fotos.</li>
          <li><strong>Netlify:</strong> hospedagem do site.</li>
          <li><strong>Stripe:</strong> pagamentos da assinatura.</li>
          <li><strong>Google:</strong> login com a conta Google, se você escolher.</li>
          <li><strong>Anthropic (Claude):</strong> quando você pede um treino à IA, enviamos só as respostas do questionário (objetivo, nível, dias, tempo, equipamento, foco e a observação que você escrever). Seu nome e e-mail não são enviados.</li>
        </ul>
        <p>Alguns desses serviços guardam dados fora do Brasil. Nesses casos, a transferência segue a Lei Geral de Proteção de Dados (LGPD).</p>
      </section>
      <section>
        <h2>4. Por quanto tempo guardamos</h2>
        <p>Enquanto a sua conta existir. Ao excluir a conta, apagamos os seus treinos, medidas, fotos e lembretes na hora. Registros de pagamento podem ficar guardados pelo prazo que a lei exige.</p>
      </section>
      <section>
        <h2>5. Seus direitos (LGPD)</h2>
        <p>Você pode, a qualquer momento:</p>
        <ul>
          <li>ver e corrigir seus dados no próprio app;</li>
          <li>baixar uma cópia de todos os seus dados em <strong>Perfil → Baixar meus dados</strong>;</li>
          <li>excluir a sua conta e todos os dados em <strong>Perfil → Excluir minha conta</strong>;</li>
          <li>desligar o lembrete de treino;</li>
          <li>pedir informações sobre como seus dados são usados.</li>
        </ul>
      </section>
      <section>
        <h2>6. Segurança</h2>
        <p>Os dados trafegam com criptografia (HTTPS). Cada conta só consegue ler os próprios dados, por regras aplicadas no banco de dados.</p>
      </section>
      <section>
        <h2>7. Cookies e armazenamento no aparelho</h2>
        <p>Usamos o armazenamento do navegador só para manter você conectado, guardar um treino em andamento, as suas preferências e uma cópia dos seus treinos para o app funcionar sem internet. Essa cópia fica só no seu aparelho. Não usamos cookies de propaganda nem de rastreamento.</p>
      </section>
      <section>
        <h2>8. Contato</h2>
        <p>Dúvidas ou pedidos sobre seus dados: fale com a gente <Contato />.</p>
      </section>
    </Shell>
  );
}
