// Como fazer cada exercício: fotos do começo e do fim do movimento (public/exercicios),
// 3 pontos-chave e o erro mais comum.
// Fotos: free-exercise-db (domínio público), https://github.com/yuhonas/free-exercise-db

const g = (slug, steps, mistake) => ({ slug, steps, mistake });

const GUIDE = {
  'Supino reto': g('supino-reto', [
    'Deite com os olhos embaixo da barra e os pés firmes no chão.',
    'Junte as escápulas e segure a barra um pouco mais aberto que os ombros.',
    'Desça controlando até encostar no meio do peito e empurre de volta.',
  ], 'Tirar o quadril do banco ou deixar a barra quicar no peito.'),
  'Supino reto com halteres': g('supino-reto-com-halteres', [
    'Deite com os halteres na altura do peito, palmas para frente.',
    'Mantenha as escápulas juntas e os cotovelos uns 45° do corpo.',
    'Empurre para cima aproximando os halteres, sem bater um no outro.',
  ], 'Descer pouco, cortando a amplitude do movimento.'),
  'Supino inclinado': g('supino-inclinado', [
    'Banco entre 30° e 45°, barra alinhada com a parte de cima do peito.',
    'Escápulas juntas e pés firmes no chão.',
    'Desça até a parte alta do peito e empurre em linha reta.',
  ], 'Banco muito inclinado, que transfere o esforço para o ombro.'),
  'Supino inclinado com halteres': g('supino-inclinado-com-halteres', [
    'Banco entre 30° e 45°, halteres na altura dos ombros.',
    'Cotovelos levemente para dentro, não abertos em 90°.',
    'Suba até quase estender os braços, sem travar os cotovelos.',
  ], 'Arquear demais as costas para levantar mais peso.'),
  'Supino declinado': g('supino-declinado', [
    'Prenda bem as pernas no apoio antes de pegar a barra.',
    'Desça a barra até a parte de baixo do peito.',
    'Empurre controlando, sem tirar a cabeça do banco.',
  ], 'Pegar a barra sem ajuda: nessa posição é mais difícil de tirar do suporte.'),
  'Crucifixo': g('crucifixo', [
    'Deite com os halteres acima do peito, palmas viradas uma para a outra.',
    'Mantenha os cotovelos levemente dobrados o tempo todo.',
    'Abra os braços até sentir o peito alongar e feche como num abraço.',
  ], 'Dobrar e esticar o cotovelo, virando um supino.'),
  'Crucifixo na máquina (peck deck)': g('crucifixo-na-maquina-peck-deck', [
    'Ajuste o banco para as mãos ficarem na altura do peito.',
    'Costas apoiadas e peito aberto.',
    'Feche os braços contraindo o peito e volte devagar.',
  ], 'Deixar os ombros irem para frente no fim do movimento.'),
  'Crossover': g('crossover', [
    'Polias no alto, um pé à frente e tronco levemente inclinado.',
    'Cotovelos levemente dobrados e fixos.',
    'Traga as mãos para baixo e para o centro, apertando o peito.',
  ], 'Usar o peso do corpo para puxar em vez do peito.'),
  'Flexão de braço': g('flexao-de-braco', [
    'Mãos um pouco mais abertas que os ombros, corpo reto da cabeça ao pé.',
    'Contraia abdômen e glúteos para o quadril não cair.',
    'Desça até o peito quase tocar o chão e empurre.',
  ], 'Deixar o quadril afundar ou empinar.'),
  'Paralelas': g('paralelas', [
    'Segure firme e suba com os braços estendidos.',
    'Incline o tronco um pouco à frente para focar no peito.',
    'Desça até os cotovelos chegarem a 90° e suba.',
  ], 'Descer demais e forçar o ombro.'),

  'Puxada frontal': g('puxada-frontal', [
    'Pegada um pouco mais aberta que os ombros, coxas presas no apoio.',
    'Peito para cima e tronco levemente inclinado para trás.',
    'Puxe a barra até a parte alta do peito levando os cotovelos para baixo.',
  ], 'Puxar com os braços e balançar o tronco para trás.'),
  'Barra fixa': g('barra-fixa', [
    'Pegada um pouco mais aberta que os ombros, palmas para frente.',
    'Comece com os braços esticados e o abdômen firme.',
    'Suba até o queixo passar da barra e desça devagar.',
  ], 'Fazer meia repetição ou balançar o corpo para subir.'),
  'Remada curvada': g('remada-curvada', [
    'Joelhos levemente dobrados, tronco inclinado à frente e costas retas.',
    'Segure a barra com os braços esticados abaixo dos ombros.',
    'Puxe a barra até o umbigo apertando as costas.',
  ], 'Arredondar a lombar durante o movimento.'),
  'Remada baixa': g('remada-baixa', [
    'Sente com os joelhos levemente dobrados e as costas retas.',
    'Puxe o puxador até a barriga levando os cotovelos para trás.',
    'Volte esticando os braços sem curvar a coluna.',
  ], 'Jogar o tronco para trás e para frente a cada repetição.'),
  'Remada unilateral (serrote)': g('remada-unilateral-serrote', [
    'Apoie mão e joelho do mesmo lado no banco, costas retas.',
    'Segure o halter com o braço esticado.',
    'Puxe o halter em direção ao quadril, cotovelo junto ao corpo.',
  ], 'Girar o tronco para levantar o peso.'),
  'Remada cavalinho': g('remada-cavalinho', [
    'Pés firmes, joelhos dobrados e tronco inclinado à frente.',
    'Mantenha a coluna reta e o peito aberto.',
    'Puxe a pegada até o peito e desça controlando.',
  ], 'Levantar o tronco junto com a barra.'),
  'Pulldown com braços estendidos': g('pulldown-com-bracos-estendidos', [
    'Polia alta, braços esticados e tronco levemente inclinado.',
    'Cotovelos quase retos o tempo todo.',
    'Leve a barra até as coxas usando as costas.',
  ], 'Dobrar os cotovelos e virar um tríceps.'),
  'Levantamento terra': g('levantamento-terra', [
    'Barra encostada na canela, pés na largura do quadril.',
    'Costas retas, peito aberto e barra perto do corpo.',
    'Suba empurrando o chão com as pernas e estenda o quadril no fim.',
  ], 'Arredondar a lombar ao tirar a barra do chão.'),
  'Hiperextensão lombar': g('hiperextensao-lombar', [
    'Apoie o quadril no aparelho e prenda os pés.',
    'Cruze os braços no peito e desça com a coluna reta.',
    'Suba até o corpo ficar alinhado, sem passar disso.',
  ], 'Subir demais e arquear a lombar no topo.'),

  'Desenvolvimento com halteres': g('desenvolvimento-com-halteres', [
    'Sente com as costas apoiadas e os halteres na altura dos ombros.',
    'Abdômen firme, sem arquear as costas.',
    'Empurre para cima até quase esticar os braços e desça controlando.',
  ], 'Descer pouco os halteres, cortando a amplitude.'),
  'Desenvolvimento militar': g('desenvolvimento-militar', [
    'Em pé, barra na altura da clavícula, pegada na largura dos ombros.',
    'Contraia abdômen e glúteos.',
    'Empurre a barra para cima passando perto do rosto.',
  ], 'Inclinar o tronco para trás para empurrar o peso.'),
  'Desenvolvimento na máquina': g('desenvolvimento-na-maquina', [
    'Ajuste o banco para as pegadas ficarem na altura dos ombros.',
    'Costas apoiadas no encosto.',
    'Empurre para cima e desça sem bater o peso.',
  ], 'Tirar as costas do encosto.'),
  'Elevação lateral': g('elevacao-lateral', [
    'Em pé, halteres ao lado do corpo e cotovelos levemente dobrados.',
    'Suba os braços para os lados até a altura dos ombros.',
    'Desça devagar, sem deixar o peso cair.',
  ], 'Balançar o corpo e subir os braços acima dos ombros.'),
  'Elevação lateral na polia': g('elevacao-lateral-na-polia', [
    'Polia baixa, segure o puxador com a mão do lado oposto.',
    'Cotovelo levemente dobrado.',
    'Suba o braço para o lado até a altura do ombro.',
  ], 'Encolher o ombro durante a subida.'),
  'Elevação frontal': g('elevacao-frontal', [
    'Em pé, halteres à frente das coxas.',
    'Suba os braços à frente até a altura dos ombros.',
    'Desça controlando.',
  ], 'Jogar o tronco para trás para subir o peso.'),
  'Crucifixo invertido': g('crucifixo-invertido', [
    'Incline o tronco à frente com as costas retas.',
    'Cotovelos levemente dobrados, halteres embaixo do peito.',
    'Abra os braços para os lados apertando a parte de trás dos ombros.',
  ], 'Usar peso demais e puxar com as costas.'),
  'Face pull': g('face-pull', [
    'Polia na altura do rosto, segure a corda com as palmas para baixo.',
    'Dê um passo para trás com os braços esticados.',
    'Puxe a corda em direção ao rosto abrindo os cotovelos.',
  ], 'Puxar com os cotovelos baixos, como uma remada.'),
  'Encolhimento': g('encolhimento', [
    'Em pé, halteres ao lado do corpo e braços esticados.',
    'Suba os ombros em direção às orelhas.',
    'Segure um segundo no alto e desça devagar.',
  ], 'Girar os ombros em círculo.'),

  'Rosca direta': g('rosca-direta', [
    'Em pé, barra na largura dos ombros, palmas para frente.',
    'Cotovelos colados ao corpo.',
    'Suba a barra dobrando os cotovelos e desça devagar.',
  ], 'Balançar o tronco para levantar a barra.'),
  'Rosca alternada': g('rosca-alternada', [
    'Em pé, halteres ao lado do corpo.',
    'Suba um braço de cada vez girando a palma para cima.',
    'Desça controlando antes de subir o outro braço.',
  ], 'Levar o cotovelo para frente no fim da subida.'),
  'Rosca martelo': g('rosca-martelo', [
    'Halteres ao lado do corpo, palmas viradas uma para a outra.',
    'Cotovelos fixos ao lado do corpo.',
    'Suba sem girar o punho e desça devagar.',
  ], 'Usar impulso das costas.'),
  'Rosca Scott': g('rosca-scott', [
    'Apoie a parte de trás dos braços no banco Scott.',
    'Segure a barra com as palmas para cima.',
    'Suba a barra e desça até quase esticar os braços.',
  ], 'Tirar os braços do apoio para ajudar a subir.'),
  'Rosca concentrada': g('rosca-concentrada', [
    'Sentado, apoie o cotovelo na parte interna da coxa.',
    'Braço esticado com o halter embaixo.',
    'Suba o halter em direção ao ombro e desça devagar.',
  ], 'Mexer o ombro em vez de só o cotovelo.'),
  'Rosca na polia': g('rosca-na-polia', [
    'Polia baixa, segure a barra com as palmas para cima.',
    'Cotovelos colados ao corpo.',
    'Suba até o peito e volte controlando.',
  ], 'Deixar os cotovelos irem para frente.'),

  'Tríceps pulley': g('triceps-pulley', [
    'Polia alta, segure a barra com as palmas para baixo.',
    'Cotovelos colados ao corpo e fixos.',
    'Empurre a barra para baixo até esticar os braços.',
  ], 'Abrir os cotovelos e usar o peso do corpo.'),
  'Tríceps corda': g('triceps-corda', [
    'Polia alta, segure a corda com as palmas viradas uma para a outra.',
    'Cotovelos fixos ao lado do corpo.',
    'Empurre para baixo e abra a corda no final.',
  ], 'Mexer os ombros junto com os braços.'),
  'Tríceps testa': g('triceps-testa', [
    'Deite com a barra acima do peito, braços esticados.',
    'Dobre só os cotovelos levando a barra até a testa.',
    'Estique os braços de volta sem mexer os ombros.',
  ], 'Abrir os cotovelos para os lados.'),
  'Tríceps francês': g('triceps-frances', [
    'Sentado, segure o halter com as duas mãos acima da cabeça.',
    'Cotovelos apontando para cima e perto da cabeça.',
    'Desça o halter atrás da cabeça e estique de volta.',
  ], 'Arquear as costas para subir o peso.'),
  'Tríceps banco': g('triceps-banco', [
    'Mãos no banco atrás de você, pernas esticadas à frente.',
    'Mantenha as costas perto do banco.',
    'Desça até os cotovelos chegarem a 90° e suba.',
  ], 'Descer demais e forçar a frente do ombro.'),
  'Supino fechado': g('supino-fechado', [
    'Deite e segure a barra na largura dos ombros.',
    'Cotovelos perto do corpo durante a descida.',
    'Desça até a parte de baixo do peito e empurre.',
  ], 'Pegada fechada demais, que machuca o punho.'),

  'Agachamento livre': g('agachamento-livre', [
    'Barra apoiada no trapézio, pés na largura dos ombros.',
    'Peito aberto e abdômen firme.',
    'Desça como se fosse sentar, até a coxa passar da linha do joelho, e suba.',
  ], 'Deixar os joelhos caírem para dentro ou o calcanhar sair do chão.'),
  'Agachamento no smith': g('agachamento-no-smith', [
    'Barra no trapézio, pés um pouco à frente do corpo.',
    'Coluna reta durante todo o movimento.',
    'Desça até a coxa ficar paralela ao chão e suba.',
  ], 'Pés muito para trás, jogando o peso nos joelhos.'),
  'Agachamento búlgaro': g('agachamento-bulgaro', [
    'Apoie o peito do pé de trás em um banco.',
    'Pé da frente longe o bastante para o joelho não passar muito da ponta.',
    'Desça até a coxa da frente ficar paralela ao chão e suba.',
  ], 'Pé da frente perto demais do banco.'),
  'Agachamento goblet': g('agachamento-goblet', [
    'Segure o halter junto ao peito com as duas mãos.',
    'Pés um pouco mais abertos que os ombros.',
    'Desça com o tronco reto até a coxa passar da paralela e suba.',
  ], 'Inclinar o tronco demais para frente.'),
  'Leg press 45°': g('leg-press-45', [
    'Costas e quadril bem apoiados, pés no meio da plataforma.',
    'Solte a trava e desça até os joelhos chegarem perto do peito.',
    'Empurre sem travar os joelhos no final.',
  ], 'Tirar o quadril do banco na descida.'),
  'Hack machine': g('hack-machine', [
    'Costas apoiadas e ombros encaixados no aparelho.',
    'Pés na largura dos ombros no meio da plataforma.',
    'Desça até a coxa passar da paralela e empurre.',
  ], 'Deixar os joelhos caírem para dentro.'),
  'Cadeira extensora': g('cadeira-extensora', [
    'Ajuste o encosto para o joelho ficar alinhado com o eixo da máquina.',
    'Apoio logo acima do tornozelo.',
    'Estique as pernas, segure um segundo e desça devagar.',
  ], 'Descer o peso de uma vez, batendo na máquina.'),
  'Mesa flexora': g('mesa-flexora', [
    'Deite de barriga para baixo com o apoio logo acima do calcanhar.',
    'Quadril colado no banco.',
    'Dobre os joelhos trazendo o apoio até perto do glúteo e desça devagar.',
  ], 'Levantar o quadril para ajudar a subir.'),
  'Cadeira flexora': g('cadeira-flexora', [
    'Sente com as costas apoiadas e o joelho alinhado ao eixo da máquina.',
    'Prenda a trava em cima das coxas.',
    'Dobre os joelhos puxando o apoio para baixo e volte devagar.',
  ], 'Deixar o peso voltar rápido.'),
  'Stiff': g('stiff', [
    'Em pé, barra na frente das coxas, joelhos levemente dobrados.',
    'Desça a barra rente às pernas empurrando o quadril para trás.',
    'Suba contraindo glúteos e posterior da coxa.',
  ], 'Arredondar as costas para descer mais.'),
  'Afundo': g('afundo', [
    'Dê um passo largo à frente com os halteres ao lado do corpo.',
    'Desça até o joelho de trás quase tocar o chão.',
    'Empurre com a perna da frente para voltar.',
  ], 'Passo curto demais, com o joelho da frente muito à frente do pé.'),
  'Cadeira adutora': g('cadeira-adutora', [
    'Sente com as costas apoiadas e as pernas abertas nos apoios.',
    'Feche as pernas contraindo a parte interna da coxa.',
    'Abra devagar, sem deixar o peso bater.',
  ], 'Usar impulso do corpo para fechar.'),

  'Elevação pélvica (hip thrust)': g('elevacao-pelvica-hip-thrust', [
    'Costas apoiadas no banco na altura das escápulas, barra no quadril.',
    'Pés firmes, joelhos dobrados em 90° no alto.',
    'Suba o quadril apertando o glúteo e desça controlando.',
  ], 'Arquear a lombar no topo em vez de contrair o glúteo.'),
  'Cadeira abdutora': g('cadeira-abdutora', [
    'Sente com as costas apoiadas e as pernas fechadas nos apoios.',
    'Abra as pernas empurrando para fora com o glúteo.',
    'Feche devagar, sem bater o peso.',
  ], 'Fazer rápido e perder o controle.'),
  'Glúteo na polia (coice)': g('gluteo-na-polia-coice', [
    'Prenda a tornozeleira na polia baixa e segure no aparelho.',
    'Tronco levemente inclinado e abdômen firme.',
    'Leve a perna para trás apertando o glúteo e volte devagar.',
  ], 'Arquear a lombar para subir mais a perna.'),
  'Ponte de glúteo': g('ponte-de-gluteo', [
    'Deite de barriga para cima com os joelhos dobrados.',
    'Pés no chão perto do glúteo.',
    'Suba o quadril até alinhar com os joelhos e desça.',
  ], 'Empurrar com a lombar em vez do glúteo.'),

  'Panturrilha em pé': g('panturrilha-em-pe', [
    'Apoie a ponta dos pés no degrau, calcanhares para fora.',
    'Desça os calcanhares até alongar a panturrilha.',
    'Suba na ponta dos pés o máximo que der e segure um segundo.',
  ], 'Fazer rápido, quicando no fundo.'),
  'Panturrilha sentado': g('panturrilha-sentado', [
    'Sente com o apoio em cima dos joelhos e a ponta dos pés no degrau.',
    'Desça os calcanhares devagar.',
    'Suba o máximo que der e segure no alto.',
  ], 'Amplitude curta, só mexendo um pouco.'),
  'Panturrilha no leg press': g('panturrilha-no-leg-press', [
    'Apoie só a ponta dos pés na parte de baixo da plataforma.',
    'Pernas esticadas, sem travar os joelhos.',
    'Empurre com a ponta dos pés e volte alongando.',
  ], 'Deixar o pé escorregar da plataforma: use peso que você controla.'),

  'Abdominal supra': g('abdominal-supra', [
    'Deite com os joelhos dobrados e as mãos atrás da cabeça ou no peito.',
    'Tire os ombros do chão contraindo o abdômen.',
    'Desça devagar sem relaxar totalmente.',
  ], 'Puxar a cabeça com as mãos.'),
  'Abdominal infra': g('abdominal-infra', [
    'Deite com as pernas dobradas e as mãos ao lado do corpo.',
    'Traga os joelhos ao peito tirando o quadril do chão.',
    'Desça devagar controlando.',
  ], 'Usar impulso das pernas em vez do abdômen.'),
  'Prancha': g('prancha', [
    'Apoie antebraços e ponta dos pés, cotovelos embaixo dos ombros.',
    'Corpo reto da cabeça ao calcanhar.',
    'Contraia abdômen e glúteos e respire normalmente.',
  ], 'Deixar o quadril cair ou subir demais.'),
  'Abdominal na polia': g('abdominal-na-polia', [
    'Ajoelhe de frente para a polia alta, segurando a corda perto da cabeça.',
    'Quadril parado durante o movimento.',
    'Enrole o tronco levando os cotovelos em direção às coxas.',
  ], 'Sentar sobre os calcanhares em vez de enrolar o tronco.'),
  'Elevação de pernas na barra': g('elevacao-de-pernas-na-barra', [
    'Pendure na barra com os braços esticados.',
    'Suba as pernas até a altura do quadril ou mais.',
    'Desça devagar sem balançar.',
  ], 'Balançar o corpo para subir as pernas.'),
  'Abdominal oblíquo': g('abdominal-obliquo', [
    'Deite com os joelhos dobrados e mãos atrás da cabeça.',
    'Suba girando o tronco, levando o cotovelo em direção ao joelho oposto.',
    'Volte e repita para o outro lado.',
  ], 'Mexer só o cotovelo, sem girar o tronco.'),

  'Esteira': g('esteira', [
    'Comece caminhando por 3 a 5 minutos para aquecer.',
    'Postura ereta, olhar para frente e braços soltos.',
    'Aumente a velocidade ou a inclinação aos poucos.',
  ], 'Segurar no corrimão o tempo todo.'),
  'Bicicleta ergométrica': g('bicicleta-ergometrica', [
    'Ajuste o banco para o joelho ficar levemente dobrado embaixo.',
    'Costas retas e mãos leves no guidão.',
    'Mantenha um ritmo constante e ajuste a carga.',
  ], 'Banco baixo demais, forçando o joelho.'),
  'Elíptico': g('eliptico', [
    'Suba com os pés inteiros nos pedais.',
    'Use braços e pernas juntos.',
    'Mantenha o tronco ereto e um ritmo constante.',
  ], 'Apoiar o peso do corpo nas alças.'),
  'Escada': g('escada', [
    'Pise com o pé inteiro em cada degrau.',
    'Tronco ereto, sem se debruçar no apoio.',
    'Escolha um ritmo que dê para manter.',
  ], 'Se apoiar com força nos braços.'),
  'Pular corda': g('pular-corda', [
    'Cotovelos perto do corpo, gire a corda com os punhos.',
    'Pule baixo, na ponta dos pés.',
    'Joelhos levemente dobrados para amortecer.',
  ], 'Pular alto demais e cansar rápido.'),
};

export function guideFor(name) {
  const key = Object.keys(GUIDE).find((k) => k.toLocaleLowerCase('pt-BR') === (name || '').trim().toLocaleLowerCase('pt-BR'));
  if (!key) return null;
  const e = GUIDE[key];
  return {
    ...e,
    images: [`/exercicios/${e.slug}-0.webp`, `/exercicios/${e.slug}-1.webp`],
    video: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${key} execução correta`)}`,
  };
}
