# Vídeos "Como usar": roteiros de narração

Um vídeo por seção do menu, de 1 a 2 minutos, com voz feminina suave e música de fundo baixinha.
Cada roteiro tem a **fala** (o que a voz diz) e, entre colchetes, **o que aparece na tela** naquele trecho.
Revise a fala à vontade: o vídeo é gerado de novo a partir deste arquivo.

O botão "Como usar" fica no topo de cada seção e só aparece quando o vídeo dela está em `apps/web/public/tutoriais/` e listado em `READY` (`apps/web/src/lib/tutorials.ts`).

---

## cantos: Cantos

1. [Lista de cantos] Olá! Aqui na página Cantos você encontra todo o repertório da paróquia, com letra, cifra, partitura e áudio.
2. [Digita na busca] Para procurar, digite na busca. Pode ser o número do canto, o título, o autor ou um trecho da letra, com ou sem acento.
3. [Abre os filtros] Os filtros ajudam a escolher: momento da missa, tempo litúrgico, ano e tema. Você pode combinar vários, e cada opção mostra quantos cantos tem.
4. [Abre um canto] Ao abrir um canto, você vê a letra com a cifra. O refrão aparece em negrito.
5. [Usa o − e o + do tom] Use o menos e o mais para mudar o tom; o botão de voltar retorna ao tom original.
6. [Aumenta a letra, liga "Só letra"] Você também pode aumentar a letra ou mostrar só a letra, sem os acordes.
7. [Abas Partitura e Áudio] Nas outras abas ficam a partitura e o áudio, quando o canto tem.
8. [Botão "Adicionar à minha missa"] E, se quiser, adicione o canto direto a uma das suas missas.

## painel: Visão geral

1. [Painel] Esta é a sua Visão geral, a primeira página depois de entrar.
2. [Card da próxima missa] Aqui aparece a sua próxima missa, com o progresso dos momentos já preenchidos.
3. [Atalhos] Pelos atalhos você monta uma nova missa, vê todas as suas missas ou abre o seu perfil.
4. [Menu lateral] E, no menu ao lado, ficam todas as seções do painel. Em cada uma, o botão "Como usar" mostra um vídeo como este.

## missas: Minhas Missas

1. [Lista de missas] Em Minhas Missas ficam todas as missas que você montou e as que compartilharam com você.
2. [Sugestões da semana] No topo, as Sugestões da semana trazem a missa preparada pela coordenação. Clique em "Usar como base" para criar a sua a partir dela.
3. [Filtros Próximas, Passadas, Todas e busca] Use os filtros Próximas, Passadas e Todas, ou procure pelo nome.
4. [Card de uma missa] Cada cartão mostra a data, o horário e quantos momentos já têm canto.
5. [Menu do cartão: duplicar, PDF, compartilhar] Pelo cartão você abre a missa, baixa o PDF, compartilha com a equipe ou duplica para reaproveitar.
6. [Botão "Nova missa"] Para começar uma missa nova, clique em "Nova missa".

## nova-missa: Monte sua Missa

1. [Cabeçalho da missa] Para montar a missa, comece pelo nome, pela data e pelo horário. O tempo litúrgico e o ano são sugeridos pela data.
2. [Momentos] Abaixo estão os momentos da missa, das Velas até a Saída.
3. [Clica em "Escolher canto"] Clique em "Escolher canto" em um momento. A lista já vem filtrada pelo momento e pelo tempo litúrgico, e você pode buscar pelo nome ou pelo número.
4. [Escolhe; o seletor pula para o próximo] Ao escolher, o canto entra na missa e o seletor passa para o próximo momento vazio.
5. [Tom do canto na missa] Em cada canto você ajusta o tom só para esta missa, sem mudar o canto original.
6. [Setas e adicionar canto extra] Dá para reordenar os momentos e adicionar cantos extras, como Ação de graças.
7. ["Salvo" no topo] Tudo é salvo sozinho, enquanto você edita.
8. [Compartilhar e Lista de cantos] Em Compartilhar, você dá acesso à equipe e gera a lista de cantos em PDF para mandar no grupo do WhatsApp.
9. [Modo Missa] E, na hora da celebração, abra no Modo Missa: tela cheia, letra grande, e você passa de um canto para o outro deslizando o dedo ou com o pedal.

## perfil: Meu perfil

1. [Perfil] Em Meu perfil você cuida dos seus dados.
2. [Campos] Atualize o nome, o telefone, os movimentos de que participa e o seu instrumento ou voz.
3. [Trocar e-mail] Para trocar o e-mail, use o botão "Trocar e-mail": enviamos um link de confirmação para o endereço novo.
4. [Segurança] Na parte de Segurança, você troca a sua senha.
5. [Preferências] E, nas preferências, escolhe o tema claro ou escuro e se prefere ver os acordes com sustenido ou bemol.

## admin: Administração

1. [Página da administração] Esta é a Administração, que só os administradores veem.
2. [Cards] Daqui você chega a Usuários, Cantos, Flags, Salmos da diocese, Movimentos e Auditoria.
3. [Números] Cada cartão mostra um resumo, como quantos cantos e quantas pessoas existem.
4. [Botão "Como usar"] Em cada uma dessas seções há um vídeo explicando o que dá para fazer.

## admin-usuarios: Usuários

1. [Lista de usuários] Em Usuários você vê todas as pessoas cadastradas. Primeiro vêm as que aguardam liberação.
2. [Resumo e busca] Use o resumo e a busca para encontrar alguém por nome, e-mail ou movimento.
3. [Ativar] Quem acabou de criar a conta precisa ser ativado. Ao ativar, a pessoa recebe um e-mail avisando.
4. [Movimentos na lista] Os movimentos de cada pessoa podem ser marcados direto na lista.
5. [Menu de ações] Pelo menu da pessoa, você edita os dados, muda o papel, envia um link para redefinir a senha ou bloqueia o acesso.
6. [Convidar] E, em "Convidar usuário", você chama alguém novo, ou várias pessoas de uma vez, por e-mail.

## admin-cantos: Cantos (admin)

1. [Lista do admin] Aqui você cuida do repertório.
2. [Novo canto] Em "Novo canto", preencha o número, o título, o autor e a letra com a cifra: os acordes vão na linha de cima da letra, e o refrão fica entre dois asteriscos.
3. [Aba Ver] Na aba "Ver", você confere como vai ficar.
4. [Flags] Marque os momentos, o tempo, o ano e os temas.
5. [Arquivos] Depois de salvar, envie o PDF da cifra, a partitura e o áudio.
6. [Publicar no site] Por fim, clique em "Publicar no site": em alguns minutos o canto aparece para todos.

## admin-flags: Flags

1. [Lista de flags] As flags são as etiquetas que organizam o repertório e aparecem nos filtros do site.
2. [Grupos] Elas ficam em grupos: momento, tempo, ano, tema e outros.
3. [Nova flag] Para criar uma, clique em "Nova flag", escolha o grupo e o nome. A cor é opcional.
4. [Editar e excluir] Excluir uma flag só tira a etiqueta dos cantos; os cantos continuam.
5. [Publicar no site] Depois de mudar as flags, publique o site para os filtros atualizarem.

## admin-salmos: Salmos da diocese

1. [Página] Os salmos e as aclamações de cada domingo chegam sozinhos do site da Diocese de Montenegro, de segunda a quinta de madrugada.
2. [Itens] Cada item mostra a celebração, a data e o que aconteceu: se o canto já existia no repertório ou se foi criado.
3. [Partitura e áudio] Você pode abrir a partitura e ouvir o áudio daqui mesmo.
4. [Abrir canto] Para conferir ou corrigir a letra, clique em "Abrir canto".
5. [Buscar agora] Se quiser adiantar, use "Buscar agora".
6. [A revisar] Quando houver dúvida, o item fica em "A revisar", e você decide se é um canto que já existe, um canto novo ou se deve ser ignorado.

## admin-movimentos: Movimentos

1. [Lista] Em Movimentos ficam os grupos e pastorais da paróquia, que as pessoas marcam no cadastro.
2. [Criar e renomear] Você pode criar um movimento novo ou renomear um existente.
3. [Contagem] Ao lado de cada um aparece quantas pessoas participam.
4. [Excluir] Um movimento só pode ser excluído quando não tiver mais ninguém.

## admin-auditoria: Auditoria

1. [Lista] A Auditoria mostra tudo o que foi feito na administração: quem fez, o quê e quando.
2. [Filtro] Use o filtro para ver só um tipo de ação, como as mudanças em usuários ou em cantos.
3. [Mais antigos] Os registros mais recentes aparecem primeiro, e ficam guardados por dois anos.
