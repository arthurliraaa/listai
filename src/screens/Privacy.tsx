import { styles } from '../ui/styles';
import { EntryScreen } from './Entry';

const CONTACT = 'contato.granaleve@gmail.com';
const SECTIONS: [string, string[]][] = [
  [
    'O que guardamos',
    [
      'Sua conta: o e-mail e a senha, que fica embaralhada e ninguém consegue ler. Se você entrar com o Google, recebemos dele seu nome, seu e-mail e o endereço da sua foto. Não recebemos sua senha do Google nem acessamos seus e-mails, contatos ou arquivos.',
      'O que você anota: o nome da casa, o seu nome nela, despensa, lista, preços, mercados, receitas, cardápio e limites de gastos.',
      'Uso do app: quais ferramentas você abre e quantas vezes por dia, sem o que está escrito nelas. Guardamos por cerca de 6 meses.',
    ],
  ],
  [
    'Para que usamos',
    [
      'Para o app funcionar, manter a casa igual nos aparelhos de todos e saber o que melhorar. Não vendemos seus dados nem mostramos anúncios.',
    ],
  ],
  [
    'Quem vê',
    [
      'As pessoas da sua casa veem o que está nela. Quem administra o Listaí vê os totais de uso e cuida do servidor onde os dados ficam.',
      'Serviços que fazem o app funcionar: Supabase (contas e dados), Vercel (site), Gmail (envio dos links por e-mail) e Google (só se você entrar com ele). Eles podem guardar dados fora do Brasil.',
      'Para achar o nome de um produto, só o código de barras vai para o Open Food Facts. A foto da etiqueta é lida no seu aparelho e não é enviada.',
    ],
  ],
  [
    'No seu aparelho',
    [
      'O app guarda uma cópia dos dados e o seu acesso no navegador, para abrir rápido e sem internet. Ao sair da conta, a cópia dos dados da casa é apagada.',
    ],
  ],
  [
    'Suas escolhas',
    [
      'Em Casa, você pode baixar uma cópia dos dados e excluir a conta. Se você está só na casa, tudo é apagado junto; se há mais gente, os dados da casa continuam com elas.',
      'Você também pode pedir para ver, corrigir ou apagar seus dados, como garante a LGPD, pelo e-mail abaixo.',
    ],
  ],
];

/** Pública: abre sem entrar na conta (o Google exige este endereço). */
export const Privacy = () => (
  <EntryScreen title="Privacidade" back>
    <p className="text-muted">Como o Listaí cuida dos seus dados. Atualizado em 29 de dezembro de 2026.</p>
    {SECTIONS.map(([title, texts]) => (
      <section key={title} className={`${styles.card} flex flex-col gap-2.5`}>
        <h2>{title}</h2>
        {texts.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </section>
    ))}
    <p className="px-1.5 wrap-anywhere">
      Dúvidas ou pedidos:{' '}
      <a href={`mailto:${CONTACT}`} className="text-accent font-bold">
        {CONTACT}
      </a>
    </p>
  </EntryScreen>
);
