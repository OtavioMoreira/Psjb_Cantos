# Cantos PSJB: especificação de UX e layout

> Paróquia Catedral São João Batista, repertório litúrgico.
> Stack: Next.js (App Router) + Tailwind. Este documento traz só a especificação de UX.
> **Versão 2.0, de 25/09/2026:** atualizada com o que foi implementado (acesso, admin, Modo Missa objetivo, PDF da missa, responsividade). As regras de negócio completas estão em `.claude/skills/psjb-regras-de-negocio/SKILL.md`.

---

## 1. Princípios e público

**Público**
- **Músicos e cantores dos ministérios** (violão, teclado, coral): precisam de cifra legível, transposição e um fluxo rápido no domingo. Usam celular e tablet, muitas vezes com as mãos ocupadas.
- **Coordenadores de liturgia**: montam a missa da semana e compartilham com a equipe. Usam desktop ou notebook. No sistema, têm o papel músico ou admin.
- **Fiéis**: buscam a letra ou o áudio para ensaiar. Usam celular.

**Princípios**
1. **Encontrar em 5 segundos.** A busca fica sempre à vista e responde enquanto a pessoa digita. Os filtros falam a língua da liturgia (momento, tempo, ano) e não a do banco de dados.
2. **Sagrado sem ser pesado.** Fundo marfim, verde do logo, dourado só como filete e detalhe. Ornamentos entram com parcimônia: no máximo 1 por tela. **O tema claro é o padrão**, mesmo com o sistema em modo escuro; o escuro é opcional.
3. **Mãos no instrumento.** No Modo Missa, alvos de toque ≥ 56px e ações com 1 toque. Não usar gestos finos.
4. **Legibilidade antes de tudo.** O corpo do texto nunca fica abaixo de 16px, e a cifra usa fonte monoespaçada para alinhar os acordes.
5. **Tudo tem link.** Filtros, aba ativa e tom transposto vão para a URL, para compartilhar no grupo do ministério.

---

## 2. Design tokens

### 2.1 Paleta (tokens CSS em `:root` / `.dark`, mapeados no `tailwind.config`)

| Token | Light | Dark | Uso |
|---|---|---|---|
| `bg` | `#FAF6EE` (marfim) | `#1D2420` | fundo da página |
| `surface` | `#FFFDF8` | `#252D28` | cards, modais |
| `surface-2` | `#F3ECDD` (pergaminho) | `#2E3731` | faixas, header de seção, inputs |
| `border` | `#E4DAC6` | `#3D4A42` | bordas 1px |
| `ink` | `#1E2420` | `#EDE6D6` | texto principal |
| `ink-muted` | `#5B6159` | `#A9B0A6` | metadados, legendas |
| `primary` | `#1F3D2B` (verde do logo) | `#8FC4A0` | títulos, links, ícones ativos |
| `primary-solid` | `#1F3D2B` | `#3E7552` | fundo dos botões primários (texto `#FFFDF8`) |
| `primary-hover` | `#2A5239` | `#4A8661` | hover dos botões |
| `primary-soft` | `#E3ECE5` | `#2A3D31` | chip selecionado, destaque de linha |
| `gold` | `#B08D3E` | `#D4B36A` | filetes, ícones decorativos, foco |
| `gold-ink` | `#7A5E22` | `#E0C07A` | texto dourado (contraste AA) |
| `gold-soft` | `#F1E6CC` | `#2E2818` | badge "Novo", fundo de destaque |
| `danger` | `#B3261E` | `#F2A09A` | erros, remover |
| `success` | `#2E7D4F` | `#8FD1A6` | confirmações |
| `focus` | `#B08D3E` com anel de 2px e offset de 2px | `#D4B36A` | foco visível |

**Cores dos tempos litúrgicos** (acentos: faixa lateral de 4px, bolinha, borda de chip. Nunca como fundo de área grande.)

| Tempo | Cor | Soft (fundo do chip) |
|---|---|---|
| Advento / Quaresma | `#5B2C83` roxo | `#EEE6F4` |
| Gaudete / Laetare | `#C06C8A` rosa | `#F7E6ED` |
| Natal / Páscoa | `#C9A24A` dourado (com borda `#B08D3E` para o "branco") | `#FBF4E2` |
| Tempo Comum | `#2E7D4F` verde | `#E2F0E7` |
| Pentecostes / Mártires / Semana Santa | `#A4262C` vermelho | `#F6E3E3` |

**Paletas do Modo Missa** (alto contraste, próprias)

| Modo | Fundo | Letra | Acordes | Barra/UI |
|---|---|---|---|---|
| Dia (padrão) | `#FFFFFF` | `#000000` (**refrão em negrito**) | `#1F3D2B` negrito | `#F3ECDD` |
| Noite | `#000000` | `#F2E9D8` | `#F2B84B` negrito | `#141414` |
| Sépia (opcional) | `#F4ECD8` | `#2B2118` | `#7A1F1F` | `#E8DCC0` |

### 2.2 Tipografia (via `next/font/google`)

| Papel | Fonte | Pesos | Variável |
|---|---|---|---|
| Títulos / display | **Cormorant Garamond** | 500, 600, 700 (+ itálico 500) | `--font-serif` |
| Capitular e rótulos em versalete | **Cormorant SC** | 600 | `--font-sc` |
| UI e corpo | **Inter** | 400, 500, 600 | `--font-sans` |
| Cifra (letra + acordes) | **JetBrains Mono** | 400, 700 | `--font-mono` |

Escala (mobile → desktop):

| Token | Tamanho / altura de linha | Fonte |
|---|---|---|
| `display` | 40/44 → 56/60 | Serif 600 |
| `h1` | 32/38 → 40/48 | Serif 600 |
| `h2` | 24/30 → 28/34 | Serif 600 |
| `h3` | 20/26 | Serif 600 |
| `body` | 16/26 | Inter 400 |
| `small` | 14/20 | Inter 400 |
| `caption` | 12/16, tracking +0.08em, caixa-alta | Inter 600 |
| `chord` | 16/24 padrão, ajustável de 12 a 40 (no Modo Missa, 18 a 56) | Mono |

Número do canto: Cormorant **18px negrito**, com algarismos de **altura cheia** (`font-variant-numeric: lining-nums`; os old-style ficavam pequenos demais), cor `gold-ink`, exibido como "Nº 001". O tom aparece ao lado numa etiqueta (`surface-2`, 14px): "Tom G".

### 2.3 Espaçamento, raios e sombras
- Escala de espaçamento em base 4: `4, 8, 12, 16, 24, 32, 48, 64, 96`. Gutter lateral: 16 no mobile, 24 no tablet, 40 no desktop. Largura máxima do conteúdo: **1440px**, com margens moderadas, nada encostado na borda; texto corrido: 72ch.
- Raios: `sm 6px` (inputs, chips internos), `md 10px` (botões, cards), `lg 16px` (modais, drawers), `full` (chips e avatares).
- Sombras em tom quente, nunca cinza puro:
  - `shadow-1`: `0 1px 2px rgba(31,61,43,.06), 0 1px 1px rgba(31,61,43,.04)` (cards)
  - `shadow-2`: `0 6px 20px -6px rgba(31,61,43,.18)` (hover, dropdown)
  - `shadow-3`: `0 20px 48px -12px rgba(31,61,43,.28)` (modal, drawer)
  - No dark, as sombras são trocadas por borda `border` com 1px mais clara.

### 2.4 Ornamentos (sutis, em SVG inline e em `currentColor`)
- **Filete dourado**: linha de 1px em `gold` com um losango ou uma pequena cruz de 8px no centro (`──── ✣ ────`). Aparece sob o H1 das páginas e como separador de seções da home.
- **Cruz discreta**: cruz grega de 12px em `gold`, usada no footer, no estado vazio e no loader.
- **Capitular**: primeira letra da letra do canto (só na visualização "Letra", sem cifra) em Cormorant SC, 3 linhas de altura, cor `primary`.
- **Textura de pergaminho**: ruído SVG com 3% de opacidade, apenas no hero da home e no fundo do login. No dark, desativada.
- **Cantos de moldura**: cantoneiras de 16px em `gold` apenas no card "Missa de domingo" da home.

### 2.5 Movimento
- Durações: `fast 120ms`, `base 200ms`, `slow 320ms`. Easing: `cubic-bezier(.2,.8,.2,1)`.
- Com `prefers-reduced-motion` ativo, só fades de no máximo 100ms.

---

## 3. Arquitetura de informação e navegação

```
/                               Home
/cantos                         Listagem + busca + filtros (estado todo na URL)
/cantos/[slug]                  Detalhe, ex.: /cantos/001-a-feliz-espera (?aba=cifra|partitura|audio&tom=+2)
/entrar  ·  /entrar?aba=criar   Entrar / Criar conta
/confirmar-email?token=         Confirmação de e-mail (ativa a conta)
/recuperar-senha                Pedir link de nova senha
/redefinir-senha?token=         Criar nova senha
/painel                         Visão geral
/painel/perfil                  Meu perfil
/painel/missas                  Minhas Missas
/painel/missas/nova             Montar Missa (editor)
/painel/missas/editar?id=       Editor da missa salva
/painel/admin/usuarios          Admin de usuários (só papel admin)
/missa?id=                      Modo Missa (tela cheia, sem header)
```
As rotas com ID usam query string porque o site é exportado como estático (GitHub Pages).

Taxonomia de filtros (um canto pode ter N valores em cada eixo):
- **Momento da Missa**: Refrão orante, Velas, Entrada, Ato penitencial, Glória, Salmo, Aclamação, Creio, Preces, Ofertório, Prece Eucarística, Santo, Cordeiro, Comunhão, Pós-comunhão/Louvor, Saída.
- **Tempo Litúrgico**: Advento, Natal, Quaresma, Semana Santa, Tríduo Pascal, Páscoa, Pentecostes, Tempo Comum.
- **Ano**: A, B, C (vale só para Salmos e Aclamações).
- **Tema**: Crianças, Espírito Santo, Família, Marianos, Meditação e Louvor, Movimentos, Palavra, Paz, Perdão, Santos, Vocacionais e Missão, Exéquias, Sequências.
- **Recursos**: Cifra, Partitura, Áudio.

### Header (desktop ≥ 1024px), 72px de altura, fundo `bg`, filete dourado de 1px embaixo
```
┌──────────────────────────────────────────────────────────────────────────┐
│ [LOGO 140×67]   Cantos   Monte sua Missa   Sobre    [🔍 Buscar canto… ⌘K] (Entrar) │
└──────────────────────────────────────────────────────────────────────────┘
```
- Logo em `h-12` no desktop e `h-9` no mobile, com link para `/`. No dark, aplicar `filter: brightness(0) invert(.92) sepia(.2)` ou usar uma versão clara do SVG.
- A busca do header abre um **Command Palette** (modal) com resultados instantâneos. `Enter` leva a `/cantos?q=`.
- Logado, o botão "Entrar" vira um avatar com as iniciais e um menu: Painel, Minhas Missas, Perfil, **Usuários (admin)** (só para administradores), Sair.
- Ao lado do avatar fica o botão de tema, que alterna entre Claro, Escuro e Sistema.
- O item ativo recebe sublinhado dourado de 2px, deslocado 6px.

### Header mobile (< 768px), 56px, sticky
```
┌────────────────────────────────────┐
│ ☰   [LOGO]                   🔍  👤 │
└────────────────────────────────────┘
```
- ☰ abre um drawer à esquerda (largura de 85vw, máx. 360px) com os links grandes (48px), a seção "Tempos" (atalhos coloridos) e um toggle de tema (Claro/Escuro/Sistema).
- 🔍 expande a busca em tela cheia.
- **Modais** (`ui/Modal`) são desenhados direto no `<body>` (portal): dentro de uma barra com `backdrop-blur`, o `fixed` ficava preso à barra e o modal saía cortado (19/12/2026).
- Barra inferior fixa **só no painel**: Início · Missas · Nova · Perfil (+ **Admin** para administradores, 5 itens).

### Footer
```
────────────── ✣ ──────────────
[logo pequeno]   Paróquia Catedral São João Batista
                 Endereço · Horários de missa · Instagram
Cantos · Monte sua Missa · Sobre · Entrar   (links com área de toque de 44px)
"Quem canta reza duas vezes." (Sto. Agostinho)       © 2026
```
Fundo `surface-2`, texto `ink-muted`, 14px.

---

## 4. Telas

### 4.1 Home
```
┌──────────────────────────── HEADER ─────────────────────────────┐
│  (textura pergaminho)                                            │
│           Cantos para a Liturgia                    (display)    │
│        ──────────── ✣ ────────────                               │
│   O repertório da Catedral, com letra, cifra, partitura e áudio. │
│   ┌──────────────────────────────────────────────┐              │
│   │ 🔍  Busque por título, número ou trecho…     │  (56px)      │
│   └──────────────────────────────────────────────┘              │
│   Momentos: [Entrada][Glória][Salmo][Ofertório][Comunhão][+]     │
├──────────────────────────────────────────────────────────────────┤
│ ▌TEMPO ATUAL: Tempo Comum · 25º Domingo · Ano B   (faixa verde)  │
│  [card][card][card][card]   Ver cantos do tempo →                │
├──────────────────────────────────────────────────────────────────┤
│ Navegue por tempo                                                │
│ [● Advento][● Natal][● Quaresma][● Páscoa][● Pentecostes][● Comum]│
├──────────────────────────────────────────────────────────────────┤
│ ┌── Monte sua Missa ────────────┐ ┌── Salmos e Aclamações ─────┐ │
│ │ Escolha um canto por momento  │ │ Ano A · Ano B · Ano C      │ │
│ │ e cante com o Modo Missa.     │ │                            │ │
│ │ [Começar agora]               │ │                            │ │
│ └───────────────────────────────┘ └────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────┤
│ Adicionados recentemente   [SongCard ×6 em grid]                 │
└──────────────────────────── FOOTER ─────────────────────────────┘
```
- O "Tempo atual" é calculado pela data (o cálculo do calendário litúrgico pode ser mock). A cor da faixa segue o tempo.
- Os chips de momento levam a `/cantos?momento=entrada`.
- Os cards de tempo têm 120×88, com bolinha de cor de 12px e nome em serifada.

### 4.2 Listagem e busca (`/cantos`)
**Desktop**: sidebar de filtros com 280px, sticky, à esquerda. Resultados à direita.
```
┌─────────────────────────────── HEADER ───────────────────────────────┐
│ Cantos                                                    (h1)       │
│ ┌────────────────────────────────────────────────────┐ Ordenar: [Nº ▾]│
│ │ 🔍  "senhor"                                   ✕   │ [≣ lista|▦ grade]│
│ └────────────────────────────────────────────────────┘               │
│ 48 cantos · [Comunhão ✕] [Páscoa ✕] [Com cifra ✕]   Limpar tudo      │
├───────────────┬──────────────────────────────────────────────────────┤
│ MOMENTO       │ ┌──────────────────────────────────────────────────┐ │
│ ☐ Entrada  32 │ │▌Nº 045  Eu sou o Pão da Vida                      │ │
│ ☑ Comunhão 88 │ │ Comunhão · Páscoa                                 │ │
│ ☐ Ofertório 41│ │ "…quem comer deste pão, o SENHOR ressuscitará…"   │ │
│ [ver todos]   │ │ [♪ Cifra] [𝄞 Partitura] [▶ Áudio]      [▶] [+Missa]│ │
│ TEMPO         │ └──────────────────────────────────────────────────┘ │
│ ● Advento     │ ┌──────────────────────────────────────────────────┐ │
│ ● Páscoa  ☑   │ │▌Nº 046  …                                         │ │
│ ANO           │ └──────────────────────────────────────────────────┘ │
│ (A)(B)(C)     │                                                      │
│ TEMA  [▾]     │           [Carregar mais]  (ou scroll infinito)      │
│ RECURSOS      │                                                      │
│ ☑ Cifra ☐ Part│                                                      │
│ ☐ Áudio       │                                                      │
└───────────────┴──────────────────────────────────────────────────────┘
```
**Mobile**
```
┌────────────────────────────────┐
│ 🔍 Buscar…                  ✕  │ sticky abaixo do header
│ [⚙ Filtros (3)] [Ordenar ▾]    │
│ [Comunhão ✕][Páscoa ✕][Cifra ✕]→ scroll horizontal
│ 48 cantos                       │
│ ┌────────────────────────────┐ │
│ │▌Nº 045 Eu sou o Pão da Vida│ │
│ │ Comunhão · Páscoa          │ │
│ │ ♪ 𝄞 ▶            [+] [⋯]   │ │
│ └────────────────────────────┘ │
└────────────────────────────────┘
```
Comportamento:
- **Busca instantânea** com debounce de 150ms, feita no cliente sobre um índice pré-carregado (implementação própria, sem biblioteca, sem acento: "sao" encontra "São"; todos os termos precisam aparecer). Prioridade: número exato > título (começo vale mais) > compositor > letra. O índice com a letra completa (`/dados/cantos.json`) só é baixado quando a pessoa digita 3 ou mais caracteres. Um número digitado ("45" ou "045") coloca o canto no topo.
- O termo encontrado aparece em `<mark>` com fundo `gold-soft`. Se o match foi na letra, o card mostra um trecho de cerca de 80 caracteres com o termo.
- **Filtros**: OR dentro do mesmo eixo, AND entre eixos. Cada opção mostra a contagem ao vivo, e opções com contagem 0 ficam em `ink-muted` (continuam clicáveis).
- **URL**: `?q=senhor&momento=comunhao&tempo=pascoa&ano=b&tema=marianos&tem=cifra,audio&ordem=numero`. Usar `router.replace` sem scroll. Voltar do detalhe restaura a posição da lista.
- **Chips** aparecem acima dos resultados; ✕ remove o filtro. "Limpar tudo" só aparece com 2 ou mais chips.
- A faixa ▌ de 4px à esquerda do card usa a cor do tempo litúrgico principal do canto (neutro `border` se ele não tiver tempo).
- 🔜 O ▶ do card toca uma prévia num **mini-player** global (barra fixa no rodapé, 64px). Ainda não implementado; hoje o áudio fica na aba Áudio do canto.
- Ordenação: Número · Título A–Z · Recentes.
- Sem resultados: estado vazio (ver 5.3) com sugestões "Remover filtro X".

### 4.3 Detalhe do canto (`/cantos/045-eu-sou-o-pao-da-vida`)
```
┌──────────────────────────────── HEADER ───────────────────────────────┐
│ ← Voltar aos resultados                                               │
│ Nº 045                                                  (gold-ink)   │
│ Eu sou o Pão da Vida                                     (h1 serif)   │
│ [Comunhão] [● Páscoa] [Tempo Comum]                (chips com link)   │
│ ──────────── ✣ ────────────                                           │
│ [+ Adicionar à minha missa]  [⬇ Baixar ▾]  [⤢ Modo Missa]  [↗ Compartilhar]│
├───────────────────────────────────────────────────────────────────────┤
│  Letra e Cifra  │  Partitura  │  Áudio        (tabs, sublinhado dourado)│
├───────────────────────────────────────────────────────────────────────┤
│ Tom: [ − ] Ré (D) [ + ]  ↺ original   │ Aa [−][+] │ [Cifra ◉ | Só letra ○]│
│                                                                       │
│      D            A/C#     Bm                                         │
│   Eu sou o pão da vida, quem vem a mim                                │
│      G          A        D                                            │
│   jamais terá fome…                                                   │
│                                                                       │
│   REFRÃO (rótulo caption, recuo e barra dourada à esquerda)           │
│   …                                                                   │
├──────────────────────── desktop: coluna lateral 320px ────────────────┤
│  ▶ ━━━━━━━○──────  1:12 / 3:40   (player compacto sempre visível)     │
│  Downloads: Cifra (PDF) · Partitura (PDF) · Áudio (MP3)               │
│  Também em: Missa "25º Dom. TC" (se logado)                           │
└───────────────────────────────────────────────────────────────────────┘
```
- **Abas**: ficam em `?aba=`. Uma aba sem recurso aparece desabilitada, com tooltip "Partitura ainda não disponível". A aba padrão é a primeira disponível.
- **Letra e Cifra**: fonte mono, os acordes em `primary` 700 na linha de cima. Os acordes são parseados para `<span>` e posicionados pelos espaços originais. Linhas longas quebram mantendo cada acorde junto com sua sílaba (nunca scroll horizontal).
- **Transposição**: −/+ em semitons, o tom atual é mostrado por extenso ("Ré (D)"), e o ↺ só aparece se o tom foi alterado. Toggle ♯/♭ no menu ⋯. O valor fica em `?tom=+2` e no localStorage por canto.
- **Tamanho da fonte**: de 12 a 40px, em passos de 2, com valor global no localStorage.
- **Só letra**: esconde os acordes e ativa a capitular no primeiro verso.
- **Partitura**: PdfViewer (ver 5.1), com altura de `calc(100vh − 200px)`.
- **Áudio**: player grande com velocidade (0,75× / 1× / 1,25×) e loop A–B (útil para ensaio).
- **Áudio junto da cifra** (18/11/2026): com MP3, a aba Letra e Cifra mostra um player compacto ("Ouvir enquanto acompanha", com velocidade) logo acima da barra de Tom, para ouvir e seguir a cifra sem trocar de aba. Não é fixo na rolagem (a barra de Tom já é).
- **Adicionar à minha missa**: popover com a lista de missas do usuário e o momento sugerido (pré-selecionado pela categoria), mais "Nova missa…". Sem login, o botão leva a `/entrar?volta=…`.
- Mobile: o bloco de ações vira uma barra fixa inferior (Missa · Baixar · Modo Missa) e os controles de tom e fonte viram uma barra compacta sticky abaixo das abas.

### 4.4 Acesso: Entrar / Criar conta (`/entrar`)
```
┌───────────────────────────────────────────┐
│        (fundo pergaminho + cantoneiras)   │
│              [LOGO grande]                │
│         ───────── ✣ ─────────             │
│   [   Entrar   |  Criar conta  ]  (abas)  │
│                                           │
│ ENTRAR                                    │
│   E-mail   [______________________]       │
│   Senha    [__________________ 👁]        │
│   [✓] Manter conectado    Esqueci a senha │
│   [          Entrar            ] (48px)   │
│   ⓘ Contas de demonstração (admin/músico) │
│     com botão "Usar" que preenche         │
│                                           │
│ CRIAR CONTA (?aba=criar)                  │
│   Nome completo  [___________________]    │
│   E-mail         [___________________]    │
│   Telefone / WhatsApp (opcional) [_____]  │
│   Movimentos (opcional)                   │
│   (Catequese) (✓ RCC) (Pastoral…) …       │
│   Senha [________ 👁]  ▓▓▓░ Força: Boa    │
│   Confirmar senha [________ 👁]           │
│   [✓] Li e aceito os termos (LGPD)        │
│   ┌ reCAPTCHA ───────────────────┐        │
│   │ [☐] Não sou um robô   ↻      │        │
│   └──────────────────────────────┘        │
│   [        Criar conta         ]          │
└───────────────────────────────────────────┘
```
- Card de 460px centralizado; no celular, ocupa a largura toda com padding de 24.
- **Entrar:** valida ao sair do campo. As mensagens de erro, em caixa `danger` com ícone:
  - "E-mail ou senha não conferem. Tente de novo." (genérica)
  - Com a API: "Sua conta ainda não foi ativada. Assim que a coordenação liberar, você consegue entrar."
  - No modo demonstração: "Você ainda não confirmou seu e-mail." + [Reenviar e-mail de confirmação]
  - "Seu acesso está bloqueado. Motivo: … Procure a coordenação da paróquia."
- Ao enviar, o botão mostra spinner e "Entrando…" (com a API, o tempo real da chamada; no modo demonstração, 600 ms simulados) e depois vai para `?volta=` ou `/painel`.
- A caixa de contas mostra as contas de demonstração; com a API, mostra só a conta de teste do seed (`superadmin@psjb.org.br`), e só fora de produção.
- **Criar conta:**
  - os erros aparecem só depois da primeira tentativa de envio;
  - a senha precisa de 8 ou mais caracteres, com letras e números;
  - aceite dos termos e reCAPTCHA são obrigatórios;
  - com a API, o subtítulo é "Depois do cadastro, a coordenação da paróquia libera o seu acesso." e, ao enviar, o card vira **"Conta criada!"** (ícone de ampulheta, o e-mail cadastrado e [Voltar para o login]). A página volta ao topo, para o card não aparecer cortado no celular.
- **reCAPTCHA (visual):** imita o widget v2 (304×78, "Não sou um robô"). Ao clicar, mostra um spinner por 0,9 s e depois o ✓. É o único lugar com texto menor que 12px, de propósito, como no widget real.

### 4.4.0 Convite para a missa (`/convite?token=`)
- **Sem login:** vai para `/entrar?volta=/convite?token=…`. O login mostra, no lugar do subtítulo, a faixa `primary-soft` "Você recebeu o convite de uma missa. Entre na sua conta e ela já abre para você."
- **Logado:** card com spinner, "Abrindo a missa…" e "Estamos liberando o seu acesso. Já já você cai direto nos cantos.", e em seguida vai ao editor da missa.
- **Link inválido ou desativado** (ou sem API): ícone de link cortado em vermelho, "Convite indisponível", o motivo e [Ir para Minhas Missas].

### 4.4.1 Confirme seu e-mail · Confirmação · Recuperar senha
```
┌─────────────────────────────┐   ┌─────────────────────────────┐
│        (✉ círculo verde)    │   │  ✓  E-mail confirmado!      │
│   Confirme seu e-mail       │   │  Sua conta está ativa.      │
│ Enviamos um link para       │   │  [      Entrar agora      ] │
│ ana@exemplo.com. O link     │   └─────────────────────────────┘
│ vale por 24 horas.          │   ┌─────────────────────────────┐
│ [Reenviar e-mail em 58s]    │   │ 🔑 Esqueci a senha          │
│ [ Voltar para o login ]     │   │ E-mail [_______________]    │
│ ┌ Demonstração ──────────┐  │   │ [      Enviar link       ]  │
│ │ Abrir link de          │  │   │ → "Se houver uma conta para │
│ │ confirmação →          │  │   │  x, você receberá um link"  │
│ └────────────────────────┘  │   └─────────────────────────────┘
└─────────────────────────────┘
```
- A conta criada fica **pendente** até abrir o link; ao abrir `/confirmar-email?token=`, passa a **ativa** sozinha (spinner "Confirmando seu e-mail…" e depois o sucesso). Token inválido mostra "Link inválido ou expirado".
- O reenvio tem uma contagem regressiva de 60 s. "Voltar para o login" volta sempre para a aba **Entrar**.
- A recuperação responde sempre a mesma coisa, sem revelar se o e-mail existe. `/redefinir-senha?token=` tem nova senha + confirmação, com medidor de força.
- Na demonstração (sem API), uma caixa amarela **"Demonstração"** simula o link que chegaria na caixa de entrada. Com a API, o e-mail sai de verdade e a caixa não aparece.
- `/redefinir-senha?token=…&convite=1` (link do convite) troca os textos: "Bem-vindo! Crie sua senha", botão "Criar senha" e, no fim, "Conta pronta!". Abaixo das senhas, **"Movimentos (opcional)"** com as mesmas etiquetas marcáveis do cadastro e a dica "Dá para mudar depois no seu perfil." (somam aos que o admin já marcou). Depois de salvar, [Entrar] leva para `/entrar?email=…`, com o e-mail preenchido.
- `/confirmar-email?token=` com a API confirma a **troca de e-mail** feita no perfil: "E-mail alterado! A partir de agora, você entra com {novo}" + [Ir para o painel].
- **2FA (com a API, `LOGIN_2FA`):** depois da senha, o mesmo cartão mostra a etapa do código:
```
┌─────────────────────────────────────┐
│ ✉  Confirme que é você              │
│ Digite o código de 6 números que    │
│ enviamos para s***@psjb.org.br.     │
│ Ele vale por 10 minutos.            │
│ [ 7 ][ 0 ][ 3 ][ 5 ][ 5 ][ _ ]      │  grid de 6 colunas, h 56 px, mono
│ ☑ Confiar neste aparelho por 30 dias│
│   Não pede o código de novo aqui…   │
│ [          Confirmar          ]     │
│ ← Voltar        Reenviar código em 42 s │
│ Não chegou? Confira o spam…         │
└─────────────────────────────────────┘
```
  - Os campos ocupam a largura do cartão (grid de 6), então cabem em 360 px. Colar o código, ou aceitar a sugestão do teclado do celular (`autocomplete="one-time-code"`), preenche todos; ao completar, envia sozinho.
  - Código errado limpa os campos e diz quantas tentativas sobram; vencido ou com tentativas esgotadas mostra [Entrar de novo]. "Confiar neste aparelho" vem marcado.

### 4.5 Painel: visão geral (`/painel`)
```
┌─ sidebar 240px ─┬──────────────────────────────────────────────────┐
│ [avatar] Ana    │ A paz, Ana!                               (h1)   │
│ Min. de Música  │ ──── ✣ ────                                      │
│ ─────────────── │ ┌ Próxima missa ─────────────────────────────┐   │
│ ⌂ Visão geral   │ │ 25º Domingo do TC · dom 28/09 · 10h         │   │
│ ♫ Minhas Missas │ │ 9 de 10 momentos preenchidos ▓▓▓▓▓▓▓▓▓░     │   │
│ + Nova missa    │ │ [Continuar editando]  [⤢ Abrir Modo Missa]  │   │
│ 👤 Meu perfil   │ └─────────────────────────────────────────────┘   │
│ 🛡 Usuários*    │   * só para administradores                       │
│ ─────────────── │ Missas recentes  [card][card][card]  Ver todas → │
│ ↪ Sair          │ Cantos que você mais usa  [lista 5 itens]        │
└─────────────────┴──────────────────────────────────────────────────┘
```
No mobile, a sidebar vira a barra inferior de 4 itens (ver seção 3).

### 4.6 Meu perfil (`/painel/perfil`)
Seções em cards empilhados, com largura máxima de 640px:
```
┌ Dados pessoais ─────────────────────────────┐
│ [avatar 72px com as iniciais]                │
│ Nome     [Ana Souza                    ]     │
│ E-mail   [ana@exemplo.com              ]     │
│                          [Salvar alterações] │
├ Paróquia e movimentos ───────────────────────┤
│ Paróquia   [Catedral São João Batista ▾]     │
│ Movimentos (✓ Min. de Música) (✓ RCC) (…)    │
│ Instrumento / voz [Violão ▾]                 │
│ Instrumento/voz padrão → usado no Modo Missa │
├ Segurança ───────────────────────────────────┤
│ Senha atual [____] Nova [____] Confirmar [__]│
│ (medidor de força, 8+ com letras e números)  │
│                               [Alterar senha]│
├ Preferências ────────────────────────────────┤
│ Tema: (Claro)(Escuro)(Sistema)               │
│ Notação: (C D E)(Dó Ré Mi)   ♯/♭ padrão      │
└──────────────────────────────────────────────┘
```
- Cada card tem seu próprio botão "Salvar", que fica desabilitado até haver mudança. Ao salvar, um toast diz "Perfil atualizado".
- Ao tentar sair com alterações não salvas, um diálogo de confirmação aparece.

### 4.7 Minhas Missas (`/painel/missas`)
```
Minhas Missas                         [+ Nova missa]
┌ ✦ Sugestões da semana (gold-soft, borda gold) ───────────┐
│ Missas sugeridas pela coordenação para esta semana…       │
│ ┌▌1º Domingo do Advento — Missa das 10h ───────┐ ┌ … ┐   │
│ │ domingo, 29 de novembro de 2026 · 10h · Advento · Ano B│
│ │ Sugerida por Pe. Diego · 9 cantos              │       │
│ │ ˅ Ver os cantos  (Entrada  Nº 039 Ao Senhor…)  │       │
│ │ [⧉ Usar como base]  ([✎ Editar sugestão] admin)│       │
│ └────────────────────────────────────────────────┘       │
└───────────────────────────────────────────────────────────┘
[🔍 Buscar missa]  [Próximas | Passadas | Todas]
┌───────────────────────────────────────────────────┐
│▌ 25º Domingo do Tempo Comum        dom, 28 set    │
│  10 cantos · Ano B · editada há 2 h               │
│  (MM)(AB)(JM) Compartilhada com 3 pessoas          │
│  ▬▬▬▬▬▬▬▬▬▬▬▬░░  9 de 10 momentos · 9 cantos       │
│  [⤢ Modo Missa] [✎ Editar] [⬇ PDF] [👥 Compartilhar 3]  [⋯]│
└───────────────────────────────────────────────────┘
```
- **Sugestões da semana:** caixa `gold-soft` acima da busca, também no topo de **Nova missa** (texto mais curto). Cards em 1 coluna (2 a partir de 1024 px) com a faixa do tempo, data por extenso, "Sugerida por {nome}" e "N cantos"; "Ver os cantos" (44 px) abre a lista momento → Nº + título; [Usar como base] cria a missa da pessoa e abre o editor com o toast "Missa criada com base na sugestão. Agora é só ajustar." A caixa some quando não há sugestão de hoje até domingo. A missa sugerida do admin ganha o selo dourado "✦ Sugerida para todos" no card.
- **Roteiro da celebração (editor; admin ou missa que já tem roteiro):** sem roteiro, um cartão tracejado com [+ Criar roteiro]. Com roteiro, um `<details>` aberto "📄 Roteiro da celebração (N itens)": [⬇ Baixar roteiro (PDF)] [↺ Voltar ao modelo], a dica da formatação (**negrito**, *instrução em vermelho*, Padre:/R.:/T.:), Título, Lembretes e a lista numerada de itens (título editável, ↑ ↓ 🗑 de 40 px, para canto um seletor do momento com "→ 06, 01" ao lado, texto que cresce com o conteúdo e "Com moldura"; item com moldura fica com borda `gold`). No fim, [+ Item de texto] [+ Item de canto] e "Remover roteiro" em vermelho (todos com "Desfazer"). Na caixa de sugestões, o card ganha [⬇ Roteiro (PDF)].
- **Atalhos do canto no editor:** abaixo do título de cada canto, pílulas de 36 px [📄 Partitura (PDF)] [📄 Cifra (PDF)] [▶ Ouvir] (vira [⏸ Fechar áudio] e mostra o player na largura do card). Canto oculto mostra o selo `gold-soft` "Oculto: aguardando aprovação" (só o admin vê).
- **Editor (admin, na própria missa):** abaixo do cabeçalho, o cartão "✦ Sugerir esta missa para todos" com caixa de marcar (fundo `gold-soft` quando ligada). Sem data, fica desabilitado com "Defina a data primeiro: a sugestão aparece na semana dela."
- **Missa compartilhada comigo:** no lugar das iniciais, "👥 Compartilhada por {nome}". Não tem botão Compartilhar, o "✎ Editar" vira **"👁 Ver"** (quem recebeu só vê) e o ⋯ troca "Excluir" por "Sair desta missa" (com "Desfazer"). Se a pessoa for admin, continua "Editar" e "Compartilhar".
- O botão Compartilhar aparece para o dono da missa (qualquer papel) e para administradores.

**Modal "Compartilhar missa"** (bottom sheet no celular, centralizado no tablet/desktop):
```
Compartilhar missa                                  ✕
Quem tiver acesso vê {missa} em Minhas Missas, pode
editar os cantos, abrir no Modo Missa e baixar o PDF.
┌ ♫ Lista de cantos (PDF) ──────────────────────┐
│ Uma página com o momento, o número, o título  │
│ e o tom de cada canto, para o WhatsApp.       │
│ [↗ Enviar] [⤓ Baixar]                         │
└───────────────────────────────────────────────┘
┌ 🔗 Link de convite (só com a API) ────────────┐
│ Quem abrir o link e entrar na conta já passa  │
│ a ter acesso a esta missa.                    │
│ [https://…/convite?token=…              ]     │
│ [⧉ Copiar link] [↗ Enviar]  ⊘ Desativar link  │
└───────────────────────────────────────────────┘
  (antes de gerar: [🔗 Gerar link de convite])
Com acesso (2)
[(MM) Ministério de Música ✕] [(AB) Ana Beatriz Lima ✕]
[🔍 Buscar por nome, e-mail ou movimento        ]
┌──────────────────────────────────────────────┐
│ ☑ (AB) Ana Beatriz Lima                       │
│        Músico · Equipe de Liturgia · …        │
│ ☐ (CE) Carlos Eduardo Souza                   │
└──────────────────────────────────────────────┘
Só aparecem pessoas com conta ativa.
[Demonstração: salvo só neste aparelho…]
                 [Cancelar] [✓ Compartilhar com 2 pessoas]
```
- **Lista de cantos (PDF)** (10/12/2026): bloco em `surface-2` no topo do modal, para todos. "Enviar" (primário) só aparece onde o aparelho compartilha arquivos (`navigator.canShare({ files })`) e abre o compartilhamento já com o PDF; "Baixar" salva o arquivo. Sem cantos, os dois ficam desabilitados com "Escolha ao menos um canto para gerar a lista.".
- **Link de convite** (só com a API): bloco em `surface-2` logo abaixo.
  - "Copiar link" vira "✓ Copiado" por 2 s. "Enviar" só aparece onde existe `navigator.share` (celular), que abre WhatsApp e afins.
  - "Desativar link" fica em vermelho e avisa no toast: "Link desativado. Quem já entrou continua com acesso."
- **Busca:** com a API, vai ao servidor (com espera de 250 ms e "Buscando…"); na demonstração, filtra as contas do aparelho. Ignora acento e exige todos os termos. Cada linha é um alvo de 56 px que marca ou desmarca.
- No celular a lista acompanha a rolagem do modal; do tablet para cima ela tem rolagem própria (máx. 288 px).
- O botão de salvar fica desabilitado enquanto nada mudou. Ao salvar, o toast diz "Missa compartilhada com N pessoas.".
- A faixa ▌ usa a cor do tempo litúrgico da data.
- Excluir pede confirmação e oferece "Desfazer" no toast por 6s.
- Duplicar cria "Cópia de …" com a data vazia e abre o editor.

### 4.7.1 Administração (`/painel/admin`, só admin)
- **Painel:** 7 cards (Usuários, Cantos, Evangelhos, Flags, Salmos da diocese, Movimentos, Auditoria) com ícone, descrição, contagem e os selos `gold-soft` "N aguardando ativação" (Usuários) e "N a revisar" (Salmos). Uma coluna no celular, duas do tablet em diante.
- **Barra lateral (desktop):** dentro de `/painel/admin`, as cinco seções aparecem recuadas abaixo de "Administração". No celular, o item "Admin" da barra inferior leva ao painel.
- **Cabeçalho comum:** sobrelinha "🛡 ADMINISTRAÇÃO" em `gold-ink`, título em serifa e ações à direita (quebram para baixo no celular).
- **Cantos:**
  - lista em cards (2 colunas no desktop) com Nº em dourado, título, autor, até 4 flags, selo "Oculto" e ícones de cifra, partitura e áudio; busca com espera de 300 ms e "Mostrar mais (N)";
  - ações no topo: [Publicar no site] [＋ Novo canto];
  - **editor**: no desktop, duas colunas (dados e letra | flags, arquivos e visibilidade); no celular, uma. A letra tem abas Editar e Ver. Em Editar, uma barra em `surface-2` com os botões Negrito, Itálico e Sublinhado (44 px; atalhos Ctrl+B/I/U) sobre o texto em fonte mono; na pré-visualização, os acordes ficam em `primary` e a letra com a formatação;
  - flags como chips alternáveis por grupo (com a bolinha de cor);
  - cada arquivo é um bloco com "Abrir", [Enviar/Trocar] e [Remover];
  - a barra de ações (Excluir | Salvar canto) fica fixa acima da navegação no celular.
- **Flags:** um card por grupo, com "＋ Adicionar". Cada linha tem a bolinha de cor, o nome, o identificador, o número de cantos e os botões de editar e excluir (44 px). O modal tem grupo, nome, identificador (gerado do nome), cor (seletor + "Sem cor") e ordem.
- **Salmos da diocese** (`/painel/admin/salmos`): [Buscar agora] no topo; card "Rotina automática: segunda a quinta, às 3h" com as 5 últimas execuções (data, automática/manual, resumo "1 novos · 3 já existiam" ou o erro em `danger`); filtro Todos | A revisar (N); cada item em card com data, título, selo de status (Canto novo, Já existia, A revisar, Ignorado, Falhou), a mensagem, um quadro `surface-2` com a situação do canto ("👁‍🗨 Oculto: aguardando aprovação" em `gold-ink` + [✓ Aprovar] à direita e a dica "confira a letra em Abrir canto", ou "✓ Visível no repertório" em `success`), "Partitura (PDF)" e o player de áudio (preload none), e por fim "Abrir canto" e "PDF na diocese". Na revisão: "É um destes cantos?" com [É este] por candidato, [É um canto novo] e [Ignorar]. Na página do canto importado, "Fonte: Diocese de Montenegro" (link) aparece em Detalhes.
- **Evangelhos** (`/painel/admin/evangelhos`, 20/12/2026): card "Novo evangelho" com Título, Data da missa e o PDF (campo de arquivo; o botão mostra "Enviando N%" no arquivo grande) e [Cadastrar]; busca pelo título; lista em card com 📖, título, data e o selo `gold-soft` "Sem PDF: não aparece nas missas", e os botões abrir PDF, editar (modal com os mesmos campos; o PDF é opcional e troca o atual) e excluir (modal de confirmação; a API recusa se o folheto estiver em alguma missa).
- **Movimentos:** campo + [Adicionar] no topo; lista com o número de pessoas, renomear na própria linha (✓/✕) e excluir desabilitado quando há pessoas.
- **Publicar no site:** modal que explica que as páginas são geradas de antemão e que a atualização leva alguns minutos, com a linha de status ("Há alterações não publicadas (a última em …)" ou "Nenhuma alteração desde a última publicação. Última publicação: …, por …"). Toast: "Publicação pedida. O site atualiza em alguns minutos."
  - **Com alterações pendentes**, o botão vira `primary` com uma bolinha dourada e, abaixo dele, "Há alterações não publicadas" em `gold-ink`; sem pendências, "Publicado em 24 nov, 14:03 por {primeiro nome}" em `ink-muted`. O status é conferido ao abrir a tela, ao voltar para a aba e depois de cada alteração em cantos, flags ou salmos.
- **Auditoria** (`/painel/admin/auditoria`): filtros em pílulas (Tudo, Usuários, Cantos, Flags, Movimentos, Publicação, Salmos, ≥ 44 px), "N registros" e uma lista em card: à esquerda a data ("seg., 24 de nov., 14:03"), à direita "**Padre João** bloqueou “Maria Souza”" e, abaixo, o detalhe em `ink-muted` ("Motivo: …", "Alterou: letra, título"). Ações em cantos levam ao editor. No celular, a data fica em cima. "Mostrar mais (N)" no fim.
- **Perfil (com a API):** avatar de 72 px com as iniciais (sem troca de foto desde 26/11/2026). Nome, paróquia, movimentos, instrumento e senha salvam no servidor (botão com spinner enquanto salva). O e-mail fica só leitura (fundo `surface-2`), com a dica "É o seu login." e o link [✉ Trocar e-mail], que abre um modal com "Novo e-mail" e "Sua senha" e o botão [Enviar link]. Enviado, o link dá lugar a um aviso verde: "Enviamos um link para {novo}… Até lá, você continua entrando com {atual}."
- **Senha temporária:** quem entra com a senha gerada pelo admin é levado a `/painel/perfil#seguranca` (qualquer outra página do painel redireciona para lá). No topo, aviso em `gold-soft` com 🔑 "Você entrou com uma senha temporária…", e o primeiro campo se chama "Senha temporária".

### 4.8 Montar Missa: editor (`/painel/missas/nova`)
**Desktop**: coluna de momentos à esquerda (cerca de 60%) e painel seletor à direita (cerca de 40%, sticky).
```
┌──────────────────────────────────────────────────────────────────────┐
│ Nome [25º Domingo do Tempo Comum_______]  Data [28/09/2026 📅] [10:00]│
│ Tempo: ● Comum (auto pela data, editável)  Ano: B      Salvo ✓ há 5s │
├───────────────────────────────────────┬──────────────────────────────┤
│ ⠿ 1 VELAS           [+ Escolher canto]│ Escolher para: ENTRADA       │
│ ⠿ 2 ENTRADA  ◀ ativo                  │ 🔍 [Buscar em Entrada…]      │
│   ┌─────────────────────────────────┐ │ [Entrada ✕][● Comum ✕]       │
│   │ Nº 012 · Autor           [👁][✕]│ │ ☐ mostrar todos os momentos  │
│   │ Vós sois o sal da terra         │ │                              │
│   │ TOM  [−] Mi (E) (+2) [+]        │ │                              │
│   └─────────────────────────────────┘ │                              │
│ ⠿ 3 ATO PENITENCIAL [+ Escolher canto]│ ┌──────────────────────────┐ │
│ ⠿ 4 GLÓRIA          Nº 201 Glória a…  │ │ Nº 012 Vós sois o sal… ✓ │ │
│ ⠿ 5 SALMO    (sugestão: Salmos Ano B) │ │ Nº 017 Senhor, eis aqui  │ │
│ ⠿ 6 ACLAMAÇÃO                         │ │ [▶ ouvir] [👁 ver letra] │ │
│ ⠿ 7 PRECES DA COMUNIDADE              │ │          [Escolher]      │ │
│ ⠿ 8 OFERTÓRIO                         │ └──────────────────────────┘ │
│ ⠿ 9 COMUNHÃO    [+ 2º canto]          │                              │
│ ⠿10 SAÍDA                             │                              │
│ ── Cantos adicionais ──               │                              │
│ [+ Adicionar momento/canto extra]     │                              │
├───────────────────────────────────────┴──────────────────────────────┤
│ Voltar às missas            [⬇ Baixar PDF]  [▣ Abrir no Modo Missa]  │
└──────────────────────────────────────────────────────────────────────┘
```
**Mobile**: lista de momentos em tela cheia. Tocar em "+ Escolher canto" abre o **SlotPicker** como bottom sheet a 90% da altura.

Comportamento:
- Os 14 momentos padrão (com Santo e Cordeiro, 10/12/2026, Prece Eucarística antes do Santo, 19/12/2026, e Evangelho depois da Aclamação, 20/12/2026) já vêm listados. Vazios aparecem com borda tracejada `border` e o texto "+ Escolher canto".
- **Canto escolhido:** card com o número e o autor na 1ª linha, **o título inteiro na 2ª linha** (serif 20px, quebra linha se precisar, nunca é cortado) e o **tom numa linha própria** abaixo, separada por um filete.
- No cabeçalho, Data e Horário ficam lado a lado também no celular.
- **Tom do canto na missa:** abaixo do título, "TOM [−] Ré (D) (+2) [+] ↺ Original (C)". O 👁 abre a cifra já transposta, com o mesmo controle no topo da janela; mudar lá também salva na missa.
- **Observação do canto (31/12/2026):** abaixo do tom, o botão "Adicionar observação" abre um campo de texto que cresce com o conteúdo (até 300 caracteres, "Ex.: capotraste na 1ª casa"). Vazio, volta a ser botão. Só leitura: texto com filete dourado. No Modo Missa, caixa "Observação" nas cores da paleta entre o título e a letra (ou partitura), acompanhando o tamanho da letra.
- **Barra de ações fixa:** a partir de 1024 px, "Baixar PDF", "Compartilhar" e "Abrir no Modo Missa" (e "Voltar às missas" a partir de 1080 px, numa linha só). Abaixo de 1024 px (celular e tablet em retrato, em que o menu lateral aperta a barra; 19/12/2026), fica numa linha só, com **[PDF] [👥] [Modo Missa]** (o voltar some, porque a barra inferior do painel já tem "Missas", e o Compartilhar vira só ícone), posicionada acima da barra do painel. O Compartilhar aparece só para o dono da missa (qualquer papel) e para administradores.
- **Só leitura (quem recebeu a missa, 11/12/2026):** título "Missa", aviso "Compartilhada por {nome}. Você pode ver, abrir no Modo Missa e baixar o PDF; só quem criou a missa pode editar.", campos do cabeçalho travados, momentos sem ↑/↓, arrastar ou remover, cantos sem ✕ e com "Tom nesta missa: Ré (D)" sem −/+, momento vazio como "Sem canto.", sem o seletor lateral e sem "Adicionar canto adicional"; o roteiro aparece só com "Baixar roteiro (PDF)". A barra fica com PDF e Modo Missa.
- **Aviso de compartilhamento:** abaixo do título, "(iniciais) Compartilhada com N pessoas: todos podem editar." para o dono, ou "👥 Compartilhada por {nome}. Você pode editar os cantos." para quem recebeu.
- **Momentos que faltam (20/12/2026):** em missa criada antes de um momento padrão existir, abaixo da lista aparece "Momentos que esta missa não tem:" com uma pílula "+ {momento}" (contorno `primary`, ≥ 44 px) para cada um; tocar insere o momento no lugar da ordem padrão e abre o seletor dele.
- **Evangelho (20/12/2026):** o momento não tem cantos: mostra o card do folheto (📖, "Folheto · data", título em serif 20px e "Abrir o folheto (PDF)") com ✕ para remover, e o botão "+ Escolher folheto" / "Trocar folheto". O seletor (mesmo painel ou bottom sheet do SlotPicker) lista só os evangelhos, com data em dourado, título, ↗ para abrir o PDF e [Escolher]; os mais próximos da data da missa primeiro.
- **SlotPicker**: pré-filtrado pelo momento do slot e pelo tempo da data (chips removíveis). Para Salmo e Aclamação, filtra também pelo Ano. A busca é a mesma da listagem. "Mostrar todos os momentos" remove o filtro de momento.
- Escolher um canto preenche o slot e avança o foco para o próximo slot vazio (o picker continua aberto no desktop, fecha no mobile).
- Cada slot aceita vários cantos (ex.: 2 de Comunhão). Rótulos de momento extra podem ser editados ("Ação de graças", "Aspersão", "Coroação de Nossa Senhora").
- **Reordenar**: botões ↑/↓ em cada momento (funciona em qualquer tela e por teclado) ou arrastando pela alça ⠿ no desktop (drag nativo, sem biblioteca). O que se move é o momento inteiro. 🔜 Arrastar um canto entre momentos.
- **Tom por missa**: transposição salva no item, sem alterar o canto original.
- Autosave com debounce de 1s e indicador "Salvando… / Salvo ✓". O nome é obrigatório; se vazio, usa "Missa de dd/mm".
- Remover um canto mostra toast com "Desfazer".
- **Salvamento com a API:** "Salvando… / Salvo" como antes; se o envio ao servidor falhar, aparece "☁̸ Salvo só neste aparelho" (`gold-ink`, com o motivo no `title`), e o envio é tentado de novo na próxima alteração.

### 4.9 Modo Missa (`/missa?id=`): modo de apresentação, foco em tablet
**Objetivo: bem objetivo.** Tela cheia, **letra preta no fundo branco, refrão em negrito**, sem capitular nem cores de destaque na letra (o número da estrofe é só negrito). O título completo do canto aparece em destaque no topo da letra (sans 1,2× o tamanho da letra), com Nº e autor em cinza logo abaixo.
- **Tela cheia:** entra sozinha no primeiro toque ou tecla (o navegador exige um gesto); se a pessoa sair, não força de novo. No **iPhone**, que não tem tela cheia pelo navegador, e como reforço no iPad, o site é **instalado na tela de início** (manifest `display: fullscreen`, ícone da torre da Catedral).
- **Cifra / Só letra:** botão na barra superior (ícone microfone ↔ violão; desde 13/12/2026 o microfone, "para quem canta", substitui o T), lembrado no aparelho. Em "Só letra", o texto fica corrido em Inter, com espaçamento compacto entre estrofes, e o controle de tom some.
- Sem header do site, Wake Lock ativo, paleta do Modo Missa.
- **Evangelho:** o passo mostra o título e "Folheto da missa", e abaixo todas as páginas do PDF na largura da tela (o visor da partitura, nas cores da paleta), sem controle de tom.

**Paisagem (≥ 1024×768)**
```
┌───────────────┬──────────────────────────────────────────────────────┐
│ ROTEIRO       │ ENTRADA · 2/10             Aa− Aa+  T/🎸  ☾  ⤢  ✕   │
│ 1 Velas     ✓ │ Vós sois o sal da terra                 Tom: E [−][+]│
│▶2 Entrada     │──────────────────────────────────────────────────────│
│ 3 Ato Pen.    │   E              B        C#m                        │
│ 4 Glória      │ Vós sois o sal da terra, vós sois                    │
│ 5 Salmo       │   A          B7        E                             │
│ 6 Aclamação   │ a luz do mundo…                                      │
│ 7 Preces      │                         (rolagem vertical)           │
│ 8 Ofertório   │                                                      │
│ 9 Comunhão    │                                                      │
│10 Saída       │                                                      │
│ [◀ recolher]  │                                                      │
├───────────────┴──────────────────────────────────────────────────────┤
│ [ ◀  Ato Penitencial ]   ●●◉○○○○○○○   [  Glória  ▶ ]  (72px)         │
└──────────────────────────────────────────────────────────────────────┘
```
**Retrato (768×1024)**
```
┌──────────────────────────────────────┐
│ ☰  ENTRADA · 2/10   Aa− Aa+ T ☾ ⤢ ✕ │ 64px
├──────────────────────────────────────┤
│        [−]  Tom: Mi (E)  [+]         │ 2ª linha (só com cifra)
├──────────────────────────────────────┤
│ Vós sois o sal da terra   (título)   │
│   E              B        C#m        │
│ Vós sois o sal da terra, vós sois    │
│   …                                  │
│                                      │
├──────────────────────────────────────┤
│ [◀ Ato Pen.]  ●●◉○○○○○○○ [Glória ▶] │ 72px
└──────────────────────────────────────┘
```
- **Navegação**: swipe horizontal (limiar de 60px e velocidade mínima; nunca dispara durante a rolagem vertical), setas ←/→, PageUp/PageDown e **pedal Bluetooth** (que envia essas teclas). Em ↓ e espaço, a letra rola uma tela.
- Toques nos 15% laterais da área da letra também navegam (configurável; desligado por padrão para evitar toques acidentais).
- **Lista lateral**: fixa em paisagem (240px, pode ser recolhida), drawer via ☰ em retrato. O item atual tem fundo `primary-soft` e ▶, os já tocados recebem ✓. Um toque vai direto ao canto.
- **Indicador do momento**: caption grande "ENTRADA · 2/10" no topo e dots embaixo. Os botões ◀/▶ mostram o nome do momento vizinho.
- **Aa−/Aa+**: passos de 2px, de 18 a 56px, com valor persistido por dispositivo. **Tom**: popover com −/+ grandes (64px), que salva na missa.
- **☾ Noturno**: alterna Dia → Noite → Sépia. O padrão segue `prefers-color-scheme`.
- **Autoajuste**: se o canto couber em 1 tela com fonte ≥ 22px, não há rolagem. Em paisagem, se sobrar largura, a letra é dividida em 2 colunas (toggle "2 colunas").
- **Tela sempre acesa**: Wake Lock API. Se não houver suporte, mostrar um aviso discreto ("Seu aparelho pode apagar a tela…") que **fecha com um toque** (✕), porque ele cobre parte da letra.
- **Tablet em retrato e celular:** o controle de tom vai para uma **segunda linha** abaixo do cabeçalho, para o título não ser cortado. O tom fica no cabeçalho só a partir de 1024px.
- **Barras por cima da letra (11/12/2026):** cabeçalho e linha do tom ficam sobrepostos à letra (que começa abaixo deles e rola por baixo); somem com fade sem mover a letra. No celular (< 640 px) a barra de baixo também fica sobreposta e some de vez, e A−, A+, cifra e paleta vão para o botão "Ajustes da letra", que abre uma linha extra abaixo do cabeçalho.
- **Controles**: somem após 4s sem interação (do tablet em diante sobra a barra inferior em 40% de opacidade; no celular some tudo); um toque os traz de volta.
- ✕ sai com confirmação apenas se a missa não terminou.
- **Offline** (implementado em 24/11/2026): ao abrir, a página, os scripts e o índice de cantos ficam em cache (Service Worker). Sem conexão, aparece no canto superior esquerdo, abaixo do cabeçalho, a pílula "Sem internet · disponível offline ✓" (ou só "Sem internet", se ainda não deu tempo de guardar), no fundo `ui` da paleta.
- Todos os alvos têm no mínimo 56×56px e espaçamento mínimo de 12px entre eles.
- **🎧 Áudio:** só aparece quando o canto tem MP3 (no cabeçalho do tablet em diante; no celular, no rodapé, entre Anterior e Próximo, porque o cabeçalho não comporta mais um botão em 360 px). Abre uma barra abaixo do cabeçalho, no fundo `ui` da paleta, com o player e as velocidades 0,75× · 1× · 1,25× (a ativa em `soft`/`chord`). A barra não some com os controles e segue aberta ao trocar de canto.
- **▶ Rolagem automática (13/12/2026):** só aparece quando a letra (ou a partitura) passa da tela. É uma pílula centralizada acima do rodapé, no fundo `ui` da paleta, que aparece e some com os controles: "[−] [▶ ROLAR · Velocidade N] [+]". O botão do meio liga e pausa (vira ⏸ "ROLANDO" em `soft`/`chord`); −/+ ajustam a velocidade (níveis 1 a 9; o 5 é o padrão, marcado "· padrão"; lembrado no aparelho) antes ou durante a rolagem. A velocidade se adapta a cada canto: no padrão, a parte que falta rolar passa em ~2,5 min (`lib/autoScroll.ts`). Tocar faz a letra descer devagar e contínua. Rolar com o dedo não para: continua de onde a pessoa deixou. Para sozinha no fim da letra e ao trocar de canto. Tecla P liga/desliga.
- **🎼 Partitura (Salmo e Aclamação):** quando o canto desses momentos tem PDF da partitura, a área da letra mostra as páginas do PDF na largura da tela (abaixo do título, no lugar da cifra), com um bloco pulsando enquanto carrega. O botão de partitura no cabeçalho (ativo em `soft`/`chord`) volta para a letra. Tom (−/+) aparece se o PDF tiver acordes em texto: troca só os acordes, desenhados por cima no estilo do PDF (serifa, ♯/♭ e extensão sobrescritos); a pauta não muda. PDF sem acordes em texto: sem tom. Noite: partitura invertida; Sépia: amarelada. Se não abrir, a letra aparece com "Não conseguimos abrir a partitura agora." em `muted`.

### 4.10 PDF da missa (modal "Baixar missa em PDF")
Aberto pelo botão **"Baixar PDF"** (editor e cards de Minhas Missas; desabilitado sem cantos).
```
┌ Baixar missa em PDF ─────────────────────── ✕ ┐
│ Domingo — Missa das 19h: 9 cantos na ordem da │
│ missa, com roteiro na primeira página.        │
│ Conteúdo  [ Letra e cifra | Só a letra ]      │
│           "Para músicos: usa o tom definido…" │
│ Tamanho   [ Pequena | Média | Grande ]        │
│ [✓] Cada canto começa em uma página nova      │
├───────────────────────────────────────────────┤
│                     Cancelar  [⬇ Gerar PDF]   │
└───────────────────────────────────────────────┘
```
**Layout do PDF (A4, margens de 16mm):**
- **Página 1:**
  - "PARÓQUIA CATEDRAL SÃO JOÃO BATISTA" em versalete dourado, nome da missa (Times 24, negrito), data por extenso · horário, tempo · ano e um filete;
  - **Roteiro:** "1. VELAS | Enviai o vosso Espírito, Senhor (Nº 327) ........ p. 2".
- **Cada canto:**
  - "ENTRADA · 2/9" (dourado), título (Times 18, negrito) e "Nº · autor · Tom: Lá (A) (original G)", seguidos de um filete;
  - letra em Courier com os acordes em verde-escuro negrito sobre as sílabas, **refrão em negrito**;
  - acorde e letra nunca ficam em páginas separadas;
  - em "Só a letra", o texto é em Helvetica.
- **Evangelho:** as páginas do folheto entram como estão, na posição do momento; no roteiro, "EVANGELHO | Folheto: {título} ..... p. 3". Essas páginas não têm o rodapé, e o canto seguinte começa em página nova.
- **Rodapé:** nome da missa · data à esquerda e "3 / 10" à direita.
- Enquanto gera: o botão mostra "Gerando…" com spinner. Ao terminar, o arquivo é baixado e aparece o toast "PDF pronto: missa-…pdf".

### 4.11 Admin de usuários (`/painel/admin/usuarios`)
```
🛡 ADMINISTRAÇÃO
Usuários                                        [👤+ Convidar usuário]
ⓘ Demonstração: alterações ficam só neste navegador…
┌ 👥 8 Total ┐ ┌ ✓ 5 Ativos ┐ ┌ ⏱ 2 Aguardando e-mail ┐ ┌ ⛔ 1 Bloqueados ┐  (clicáveis = filtro)
[🔍 Buscar por nome, e-mail ou movimento        ] [Todos os papéis ▾]
8 usuários
┌──────────────────────────────────────────────────────────────────────┐
│ USUÁRIO            MOVIMENTOS                  PAPEL   STATUS    ÚLT. │
│ (MC) Mariana Costa [Catequese ✕][RCC ✕] (+)    Músico  ● Aguard. Nunca⋯│
│      mariana@…        ┌ MOVIMENTOS DE MARIANA ┐                       │
│                       │ ☑ Catequese           │                       │
│                       │ ☐ Legião de Maria     │                       │
│                       │ ☑ RCC                 │                       │
│                       │ Cada marcação já salva. Criar movimento │     │
│                       └───────────────────────┘                       │
│ (RG) Rafael Gomes  (+ Movimento)               Músico  ● Bloq.  2 mar.⋯│
└──────────────────────────────────────────────────────────────────────┘
```
- **Layout:**
  - Desktop (≥ 1024): tabela. Celular e tablet: cards com a identidade no topo, os movimentos e, abaixo, status, papel e último acesso.
  - **Movimentos na lista:** etiquetas `primary-soft` com ✕ (alvo de 24 px, `aria-label` "Tirar Ana de RCC") e o botão tracejado (+) — "+ Movimento" quando não há nenhum — que abre um popover de 288 px com caixas de marcar (linhas de 44 px; filtro quando há mais de 8), "Salvando…" e o link "Criar movimento". Cada clique salva na hora; fecha com Esc ou clicando fora.
  - Com a API, busca (com espera de 300 ms), filtros e resumo vêm do servidor, 50 por vez com "Mostrar mais (N)" no fim.
  - Ordem: pendentes, depois bloqueados, depois ativos.
- **Badges de status:**

  | Status | Estilo |
  |---|---|
  | Ativo | verde (`success`) |
  | Aguardando e-mail | dourado (`gold-soft`/`gold-ink`) |
  | Bloqueado | vermelho (`danger`); o motivo aparece no `title` |

- **Menu ⋯ do usuário:**
  - Editar dados e papel
  - Redefinir senha
  - (se pendente) Reenviar confirmação de e-mail / Ativar sem confirmação; com a API: Enviar convite por e-mail / Ativar acesso
  - Bloquear acesso (vermelho) ou Liberar acesso
  - Excluir usuário (vermelho)
- **Modais** (no celular, abrem como bottom sheet):
  - **Bloquear:** texto explicativo + campo "Motivo (aparece para a pessoa ao tentar entrar)" + [⛔ Bloquear] em vermelho. O toast oferece "Desfazer".
  - **Redefinir senha:** duas opções grandes, "Enviar link por e-mail (recomendado)" e "Gerar senha temporária". A senha gerada aparece **uma única vez**, com [Copiar]. Com a API, o link por e-mail só fica habilitado para conta ativa (nas outras, a descrição orienta a usar o convite). Erro no envio aparece em toast.
  - **Editar:** nome, e-mail (com a API, a dica avisa que é o login da pessoa), movimentos (etiquetas marcáveis) e papel, com a descrição de cada papel. Erro da API aparece dentro do modal.
  - **Convidar:** nome, e-mail e papel; o convidado nasce "Aguardando e-mail" (com a API, "Aguardando ativação") e recebe o link de 7 dias para criar a senha. O botão fica com spinner enquanto envia.
  - **Excluir:** confirmação que sugere bloquear, por ser reversível; o toast oferece "Desfazer". Com a API, avisa que as missas criadas pela pessoa são apagadas junto, e a exclusão só vai para o servidor depois dos 6,5 s do "Desfazer".
- **Tabela (desktop):** o contêiner não usa `overflow-hidden`, para o menu ⋯ das últimas linhas não ser cortado; os cantos arredondados ficam no cabeçalho.
- **Proteções visuais:** na própria linha, com a etiqueta "você", o admin não pode Bloquear nem Excluir (itens desabilitados) e não pode trocar o próprio papel.
- **Sem permissão:** quem não é admin vê "🛡 Acesso restrito", com [Voltar ao painel].

---

## 5. Componentes

| Componente | Anatomia e especificação |
|---|---|
| **SongCard** | Faixa de tempo de 4px, "Nº 045" (serif, gold-ink), título (serif 20px), linha de chips (momentos/tempos, até 3 + "+2"), trecho da letra quando o match foi na letra, ícones de recursos (♪ 𝄞 ▶, esmaecidos quando ausentes, com `aria-label`), ações ▶ prévia e + Missa. O card todo é um link. Hover: `shadow-2` e sobe 1px. Variantes: `list` (linha densa, 64px) e `grid`. |
| **SearchInput** | 48px (56px no hero), ícone à esquerda, ✕ para limpar, atalho `/` ou `⌘K` para focar, `role="search"`. |
| **FilterBar** (desktop) / **FilterDrawer** (mobile) | Grupos colapsáveis com título em caption. Checkbox + contagem, toggles de ano como segmented control, Tema como lista com busca interna. O drawer é um bottom sheet a 90% da altura, com rodapé fixo "Limpar" e "Ver 48 cantos" (a contagem atualiza ao vivo). |
| **Chip** | Altura de 32px (40px no touch), raio full, padding de 12px. Variantes: `filter` (removível, ✕ com alvo de 24px e `aria-label="Remover filtro Páscoa"`), `tag` (link), `season` (bolinha colorida + borda na cor do tempo, fundo soft), `toggle` (selecionado: fundo `primary-soft`, borda `primary`, ✓). |
| **ChordSheet** | Recebe texto com acordes. Agrupa cada linha de acordes com a letra abaixo e divide **por palavra** (cada palavra carrega seus acordes), então a quebra de linha só acontece entre palavras. **Refrão (`**…**` no dado) em negrito; dentro da linha, negrito, itálico e sublinhado (`StyledText`).** Props: `transpose`, `fontSize`, `showChords`, `preferFlats`, `plain` (visual objetivo do Modo Missa). Rótulos de seção (Refrão/Estrofe) detectados e estilizados. Os acordes não são lidos pelo leitor de tela, que recebe só a letra (acordes com `aria-hidden` e versão alternativa "Ler cifra" disponível). Cada acorde é um alvo (`data-chord`, inclusive no `plain` do Modo Missa): mouse em cima ou toque abre o **popover do acorde** (`ChordDiagram`: nome, diagrama SVG do violão e setas "Posição 1 de N"), que fecha ao sair, ao rolar, com Esc ou tocando fora; fica em `z-[80]`, acima dos modais. |
| **Transposer** | `[−] Ré (D) [+]` + ↺. Botões de 40px (64px no Modo Missa). Anuncia "Tom: Mi" via `aria-live="polite"`. Tooltip com o intervalo "+2 semitons". |
| **FontSizer** | `Aa− / Aa+` com valor numérico em tooltip. Mesmos tamanhos de alvo do Transposer. |
| **PdfViewer** | `<iframe>` nativo com `#view=FitH` (leve; o visualizador do navegador cuida de zoom e páginas), carregado só ao abrir a aba. Toolbar: página x/y, zoom −/+/ajustar à largura, tela cheia, baixar. Carregamento com skeleton da página (proporção A4). Em caso de erro: "Não foi possível exibir a partitura" + [Baixar PDF]. |
| **AudioPlayer** | Compacto (barra de 64px: ▶, título, progresso, tempo) e completo (+ velocidade, loop A–B, volume). Um único áudio global: iniciar outro pausa o anterior. Media Session API para controles na tela de bloqueio. |
| **MiniPlayer** 🔜 | Barra fixa inferior, acima da barra mobile, com ✕ para fechar. Persiste entre páginas (ainda não implementado). |
| **AddToMassPopover** | Lista de missas (próximas primeiro), seletor de momento (sugerido pela categoria) e "Nova missa…". Feedback: toast "Adicionado a 25º Dom. TC · Comunhão" com [Abrir]. |
| **MassSlot** | Alça ⠿, número, rótulo do momento (caption), cantos (título + tom), ações. Vazio: tracejado + CTA. Ativo: borda `gold` de 2px. |
| **SlotPicker** | Painel/sheet com cabeçalho "Escolher para: X", busca, chips pré-aplicados, lista de SongCards `list` com [▶][👁][Escolher]. Um canto já escolhido aparece com ✓ e o botão vira "Escolhido". |
| **MassModeNav** | Barra inferior (◀ anterior com nome, dots clicáveis, próximo ▶) + lista lateral + gestos. |
| **MassModeToolbar** | Momento/índice, título, Tom, Aa, ☾, ✕. Some automaticamente. |
| **Toast** | Canto inferior central (mobile) ou inferior direito (desktop), 4s (6s quando há "Desfazer"), `role="status"`. |
| **Ornament** | `<Divider variant="cross|diamond" />`, `<DropCap />`, `<CornerFrame />`. |
| **EmptyState / ErrorState / Skeleton** | Ver 5.3. |
| **Modal** | Título serif + ✕, conteúdo com rolagem e rodapé com ações. Bottom sheet no celular e centralizado no desktop. Foca o primeiro campo ao abrir, devolve o foco ao fechar, fecha com `Esc` ou tocando fora. |
| **Recaptcha** | Imitação do widget v2 (checkbox, spinner, ✓). Na Fase 3 é substituído pelo reCAPTCHA real ou pelo Turnstile. |
| **PasswordStrength** | 4 barras (vermelho < 2, dourado < 3, verde) + "Força: Boa · use 8+ caracteres, números e letras maiúsculas". |
| **MassPdfButton** | Botão secundário "⬇ Baixar PDF" (no celular, "PDF") + modal de opções (ver 4.10). |
| **UsersAdmin** | Resumo, filtros, tabela ou cards, menu ⋯ e modais (ver 4.11). |

| **TutorialButton** | Botão "Como usar" (ícone de play) no topo da seção; abre `Modal wide` com o vídeo (`preload="none"`, pôster) da seção. Some se o vídeo não está em `READY`. |

### 5.1 Botões
- **Primário**: fundo `primary-solid`, texto `#FFFDF8`, altura de 44px (48px no mobile), raio md, Inter 600 15px.
- **Secundário**: borda `primary` de 1px, texto `primary`, fundo transparente. Hover: `primary-soft`.
- **Ghost**: só texto e ícone. **Perigo**: texto `danger` ou fundo `danger` em confirmações.
- Ícones: Lucide, com traço de 1.75 e tamanho de 20px (24px no Modo Missa).

### 5.2 Formulários
Label acima do campo (14px, 500), input de 44px com fundo `surface`, borda `border` e raio sm. Foco: borda `primary` + anel `gold`. Erro: borda `danger` + mensagem com ícone. O placeholder nunca substitui o label.

### 5.3 Estados
| Estado | Tratamento |
|---|---|
| **Carregando lista** | 6 skeletons de SongCard (blocos `surface-2` com shimmer suave). Não usar spinner de página. |
| **Carregando detalhe** | Skeleton do título + 12 linhas alternando curta/longa, simulando cifra. |
| **Busca vazia** | Cruz ✣ em `gold` + "Nenhum canto encontrado para "xyz"." + sugestões: "Tente sem acentos", "Remover filtro Páscoa" (botões), [Limpar filtros]. |
| **Missas vazias** | Ilustração de linha (cálice/partitura) + "Você ainda não montou nenhuma missa." + [Montar minha primeira missa]. |
| **Slot vazio** | Tracejado + "+ Escolher canto" (não é erro). |
| **Recurso ausente** | Aba desabilitada + texto "Partitura ainda não disponível para este canto." |
| **Erro de rede** | Banner `danger` suave no topo: "Não conseguimos carregar. Verifique sua conexão." [Tentar de novo]. |
| **404 canto** | "Este canto não foi encontrado." + busca + link para Cantos. |
| **Offline** | Selo discreto no header: "Sem conexão, mostrando cantos salvos". |

---

## 6. Responsividade e acessibilidade

### Breakpoints (Tailwind)
| Faixa | Layout |
|---|---|
| `< 640` (mobile) | 1 coluna, filtros em drawer, ações do detalhe em barra inferior, SlotPicker em bottom sheet, painel com tab bar inferior. |
| `640–1023` (tablet) | Listagem em 2 colunas (grade) ou lista, filtros em drawer lateral de 360px, detalhe com player abaixo das abas. **Modo Missa em retrato como alvo principal.** |
| `≥ 1024` (desktop) | Sidebar de filtros de 280px, detalhe com coluna lateral de 320px, editor em 2 painéis. Modo Missa em paisagem. |
| `≥ 1440` | Conteúdo limitado a 1440px, centralizado, com gutter de 40px. |

**Validação obrigatória:** o site é usado principalmente em **celular e tablet**. A cada mudança, conferir em 360–430px e em tablets de 768–1194px (retrato e paisagem). Critérios:
- sem rolagem horizontal;
- alvos de toque ≥ 44px (mínimo absoluto 24px) e ≥ 56px no Modo Missa;
- texto ≥ 12px.

Grids de uma coluna precisam de `grid-cols-1`, senão o conteúdo estoura a largura.

### Acessibilidade (meta: WCAG 2.2 AA)
- Contraste: `ink` sobre `bg` 14:1, `primary` sobre `bg` 11:1. `gold` é usado **só em decoração**; texto dourado usa `gold-ink` (≥ 4.5:1).
- Foco visível em tudo (anel dourado de 2px). Ordem de tab lógica e "Pular para o conteúdo" como primeiro link.
- Alvos: ≥ 44×44 no site e ≥ 56×56 no Modo Missa.
- Não usar cor como único sinal: os tempos litúrgicos sempre têm texto junto da bolinha.
- As abas usam o padrão ARIA `tablist` (setas navegam). Drawers e modais prendem o foco e fecham com `Esc`.
- A contagem de resultados é anunciada via `aria-live="polite"` ("48 cantos encontrados").
- Drag-and-drop tem alternativa por teclado e por menu.
- `lang="pt-BR"`. Os acordes ficam ocultos para leitor de tela por padrão.
- Suporte a zoom de 200% sem perda e a `prefers-reduced-motion` e `prefers-color-scheme`.

---

## 7. Microinterações e tom de voz

### Microinterações
- **Chip adicionado**: entra com scale 0.9→1 e fade em 120ms. **Removido**: colapsa a largura em 120ms.
- **Contagem de resultados**: o número faz crossfade (sem contador rolando).
- **Transposição**: os acordes piscam em `gold-soft` por 200ms ao mudar de tom.
- **Adicionar à missa**: o ícone + vira ✓ por 1.2s e o toast aparece.
- **Slot preenchido**: o slot recebe realce `primary-soft` que desaparece em 600ms, e o foco passa ao próximo slot vazio.
- **Arrastar**: o item levantado ganha `shadow-3` e rotação de 1°, e o espaço de destino abre com animação.
- **Modo Missa**: a transição entre cantos é um slide horizontal de 200ms (fade com reduced motion). No último canto, o ▶ vira "Fim ✣" e leva a uma tela final ("Missa concluída. Deus seja louvado!" + [Voltar ao painel]).
- **Autosave**: "Salvando…" com pontinhos, depois "Salvo ✓" em `success`, que esmaece para `ink-muted` após 2s.
- **Tema**: troca com transição de 200ms em `background-color` e `color`.

### Tom de voz
- Acolhedor, simples e respeitoso. Trata a pessoa por "você", sem jargão técnico e sem excesso de exclamações. Termos litúrgicos corretos, com maiúsculas: Tempo Comum, Ato Penitencial, Santo, Cordeiro.
- Saudação no painel: "A paz, {nome}!" (manhã/tarde/noite não é necessário).

| Situação | Texto |
|---|---|
| Placeholder da busca | "Busque por título, número ou trecho da letra" |
| Resultado | "48 cantos" / "1 canto" / "Nenhum canto encontrado" |
| CTA da home | "Monte sua Missa" · "Começar agora" |
| Adicionado | "Adicionado à missa de domingo · Comunhão" |
| Removido | "Canto removido. [Desfazer]" |
| Login (erro) | "E-mail ou senha não conferem. Tente de novo." |
| Senha fraca | "Use pelo menos 6 caracteres." |
| Perfil salvo | "Tudo certo, seu perfil foi atualizado." |
| Excluir missa | "Excluir "25º Domingo do Tempo Comum"? Você poderá desfazer logo em seguida." [Excluir] [Cancelar] |
| Wake Lock indisponível | "Seu aparelho pode apagar a tela. Desative o bloqueio automático nas configurações." |
| Fim do Modo Missa | "Missa concluída. Deus seja louvado!" |
| Rodapé | "Quem canta reza duas vezes." |
| Conta pendente (API) | "Sua conta ainda não foi ativada. Assim que a coordenação liberar, você consegue entrar." |
| Cadastro enviado (API) | "Conta criada! Recebemos o cadastro de …. Agora a coordenação da paróquia precisa liberar o seu acesso." |
| Conta pendente (demonstração) | "Você ainda não confirmou seu e-mail." [Reenviar e-mail de confirmação] |
| Conta bloqueada | "Seu acesso está bloqueado. Motivo: … Procure a coordenação da paróquia." |
| Cadastro enviado | "Confirme seu e-mail. Enviamos um link de confirmação para …" |
| E-mail confirmado | "E-mail confirmado! Sua conta está ativa." |
| Recuperar senha | "Se houver uma conta para …, você receberá um link para criar uma nova senha." |
| Admin sem permissão | "Acesso restrito. Esta área é só para administradores." |
| PDF gerado | "PDF pronto: missa-domingo-2026-09-27.pdf" |

Formatos: datas em "dom, 28 set" (curto) e "domingo, 28 de setembro de 2026" (longo). Hora em "10h" ou "19h30". Número do canto sempre com 3 dígitos ("Nº 007").
