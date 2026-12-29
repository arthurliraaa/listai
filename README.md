<div align="center">

<img src="public/icons/icon.svg" width="112" alt="Logo do Listaí: uma cesta com uma folha">

# Listaí

**A feira da casa no celular:** o que há, o que está acabando,<br>o que comprar e o que usar antes de vencer.

<p>
  <a href="https://listai-pi.vercel.app"><b>📲 Usar agora</b></a> ·
  <a href="docs/projeto.md">🗺️ Plano do projeto</a> ·
  <a href="docs/supabase.md">⚙️ Configurar</a>
</p>

<p>
  <img alt="PWA" src="https://img.shields.io/badge/PWA-34503A?style=flat-square&logo=pwa&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React_19-34503A?style=flat-square&logo=react&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-34503A?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS_4-34503A?style=flat-square&logo=tailwindcss&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-34503A?style=flat-square&logo=supabase&logoColor=white">
</p>

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/telas/inicio.png" alt="Tela Início"><br><b>Início</b><br><sub>o que usar primeiro</sub></td>
    <td align="center" width="25%"><img src="docs/telas/despensa.png" alt="Tela Despensa"><br><b>Despensa</b><br><sub>o que há em casa</sub></td>
    <td align="center" width="25%"><img src="docs/telas/lista.png" alt="Tela Lista"><br><b>Lista</b><br><sub>por setor do mercado</sub></td>
    <td align="center" width="25%"><img src="docs/telas/receita.png" alt="Tela Receita"><br><b>Receita</b><br><sub>o que falta</sub></td>
  </tr>
</table>

</div>

O Listaí é um aplicativo web que se instala no celular (PWA). Ele ajuda quem cuida das compras a não esquecer item, não comprar repetido, não deixar comida estragar e saber quanto está gastando.

## Sumário

- [Como funciona](#-como-funciona)
- [O que ele faz](#-o-que-ele-faz)
- [Privacidade](#-privacidade)
- [Tecnologias](#-tecnologias)
- [Rodar no computador](#-rodar-no-computador)
- [Publicar](#-publicar)
- [Testes](#-testes)
- [Pastas](#-pastas)

---

## 🔄 Como funciona

1. 🏠 **Cadastre o que há em casa** e marque cada item como *Tem*, *Acabando* ou *Falta*.
2. 📝 **A lista se monta sozinha** com o que está acabando ou faltando, separada por setor do mercado.
3. 🛍️ **No mercado**, leia os códigos, anote os preços e acompanhe o total do carrinho.
4. ✅ **Ao finalizar**, as compras voltam para a despensa com quantidade e validade.

---

## ✨ O que ele faz

### 🏠 Em casa

| Recurso | Explicação |
|---|---|
| 🥫 **Despensa** | Situação, local, quantidade, validade e marca preferida. O setor e o local são sugeridos pelo nome. |
| 🏷️ **Situação em um toque** | Toque na etiqueta do item para trocar entre *Tem*, *Acabando* e *Falta*, com **Desfazer**. |
| ⏰ **Alerta de validade** | Opcional. Ao finalizar a compra, o app pergunta a validade do que estraga rápido. Avisa no dia ou 1, 3, 7, 15 ou 30 dias antes. Aparece no Início e como número na barra, só com o app aberto. |
| 🗑️ **Desperdício** | O que estragou nos últimos 6 meses e o que mais se perde. |
| 👨‍👩‍👧 **Casa compartilhada** | Conta obrigatória por e-mail e senha, convite por link e sincronização entre os aparelhos ([como configurar](docs/supabase.md)). |

### 🛍️ No mercado

| Recurso | Explicação |
|---|---|
| 📝 **Lista em lote** | Escreva `2 kg de arroz, leite, pão` ou cole uma lista do WhatsApp. O que foi marcado vai para **No carrinho**. |
| 🔁 **Hora de repor?** | Depois de três compras, sugere o item pelo intervalo de costume. |
| 📷 **Modo mercado** | Código de barras pela câmera, por foto ou digitado. Item sem código é escolhido pelo nome. Preço por unidade ou por kg. |
| 🏷️ **Preço por foto** | Fotografe a etiqueta da prateleira e confira o valor preenchido. Na primeira vez precisa de internet para baixar o leitor (cerca de 5 MB). |
| 🧮 **Carrinho e previsão** | Total do carrinho mais a estimativa do que falta na lista, comparados com a última feira. |

### 💰 Dinheiro

| Recurso | Explicação |
|---|---|
| 📈 **Preços e mercados** | Histórico com gráfico, preço anterior na hora da compra e onde o quilo ou litro sai mais em conta. |
| 📊 **Gastos** | Total de cada um dos últimos 6 meses, as compras de cada mês e os preços que mais mudaram. |
| 🗓️ **Feiras planejadas** | Várias ao mesmo tempo (dia, semana ou mês), com receitas e avulsos. Desconta o que há em casa, mostra a previsão, aceita um limite e depois compara com a compra. |

### 🍳 Na cozinha

| Recurso | Explicação |
|---|---|
| 📖 **Receitas** | Mostra o que há, o que falta e quanto custa completar, em meia, uma, duas ou três receitas. O que falta vai para a lista, e **Fiz a receita** desconta da despensa. |
| 🥄 **Medidas** | Xícara, copo e colheres viram ml e, nos ingredientes conhecidos, um peso aproximado. |
| 🇺🇸 **Receitas em inglês** | *cups*, *tbsp*, *oz* e *lb* viram as medidas do app, ingredientes comuns ganham nome em português e °F aparece também em °C. O texto do preparo não é traduzido. |

> 🖥️ Feito para o celular e adaptado ao computador, com menu na lateral e telas em colunas.
>
> 🌙 Tem tema claro e escuro, e funciona sem internet depois de publicado em HTTPS.

---

## 🔒 Privacidade

- 🔑 É preciso entrar para usar o app publicado, e só quem é da casa vê os dados dela.
- 📊 O app conta **quais ferramentas são usadas** e quantas vezes por dia, por conta. Nunca o que está escrito nelas. Quem administra vê só os totais.
- 📦 Em **Casa**, dá para baixar uma cópia dos dados e excluir a conta.
- 🖼️ A foto da etiqueta é lida no próprio celular e **não é enviada**.
- 🔎 Para achar o nome de um produto novo, **só o código de barras** é enviado ao [Open Food Facts](https://world.openfoodfacts.org) (licença ODbL). Muitos produtos podem não estar lá.

---

## 🧰 Tecnologias

| Para quê | Ferramenta |
|---|---|
| Linguagem | TypeScript |
| Interface | React 19 e React Router |
| Estilo | Tailwind CSS 4 |
| Build e servidor local | Vite |
| Instalação e uso sem internet | vite-plugin-pwa (Workbox) |
| Banco, login e tempo real | Supabase (PostgreSQL) |
| Validação | Zod |
| Leitor de código de barras | barcode-detector (motor ZXing) e o leitor nativo do navegador |
| Ícones | Lucide |
| Testes | Vitest e Playwright |
| Qualidade do código | ESLint e Prettier |

---

## 💻 Rodar no computador

Requer **Node 22.22** ou mais novo.

```bash
npm install
npm run dev
```

Abra <http://localhost:5600>. Sem Supabase configurado, os dados ficam só no navegador.

📱 **Para ver no celular**, conecte-o à mesma rede Wi-Fi e abra o endereço "Network" que o comando mostra. Sem HTTPS o app funciona, mas não pode ser instalado nem abrir sem internet, e a câmera ao vivo fica bloqueada (use "Tirar foto do código" ou digite).

## 🚀 Publicar

`npm run build` gera a pasta `dist/`. O [vercel.json](vercel.json) já traz os cabeçalhos de segurança para a Vercel; as variáveis do `.env.example` são cadastradas no painel.

## 🧪 Testes

| Comando | O que confere |
|---|---|
| `npm run check` | lint, formatação, tipos e testes unitários |
| `npm run test:e2e` | uso real no Google Chrome, em tela de celular, com Supabase simulado |
| `npm run test:db` | migrações e regras de acesso em um PostgreSQL temporário (Podman ou Docker) |
| `npm run test:isolamento` | no projeto Supabase **real** (`.env.local`): visitante sem login e uma segunda conta tentam ler e alterar a casa de outra pessoa. Pede e-mail e senha de duas contas no terminal |

## 📁 Pastas

| Pasta | Conteúdo |
|---|---|
| `src/domain/` | Regras puras, sem tela nem armazenamento |
| `src/data/` | Armazenamento no aparelho, sincronização, Supabase e busca de produtos |
| `src/screens/`, `src/ui/` | Telas e componentes |
| `supabase/` | Migrações do banco e testes |
| `tests/` | Testes unitários e no navegador |
