// O que acontece na tela em cada fala dos roteiros (docs/tutoriais/roteiros.md), na mesma ordem.
// Cada passo recebe os ajudantes de gravar.cjs: goto, click, type, point, scroll, top, pause, page.

const role = (h, r, name, o = {}) => h.page.getByRole(r, { name, ...o }).first();
// Cartão da página Administração (o título também aparece no menu lateral).
const card = (h, name) => h.page.locator("main ul.grid a").filter({ has: h.page.getByText(name, { exact: true }) }).first();

module.exports = {
  cantos: {
    url: "/cantos",
    steps: [
      (h) => h.point(h.page.locator("main a[href*='/cantos/']").first(), 1),
      async (h) => {
        await h.type(h.page.getByPlaceholder("Busque por título, número ou trecho da letra"), "alegrai");
        await h.pause(1.5);
        await h.click(role(h, "button", "Limpar busca"));
      },
      async (h) => {
        await h.click(h.page.getByLabel("Filtros").getByText("Entrada", { exact: true }));
        await h.pause(0.8);
        await h.scroll(420);
        await h.click(h.page.getByLabel("Filtros").getByText("Advento", { exact: true }));
        await h.top();
      },
      (h) => h.click(h.page.locator("main a[href*='/cantos/003-']").first()),
      async (h) => {
        await h.scroll(330);
        await h.click(role(h, "button", "Subir meio tom"));
        await h.click(role(h, "button", "Subir meio tom"));
        await h.pause(0.6);
        await h.click(h.page.getByRole("button", { name: "original" }).first());
      },
      async (h) => {
        await h.click(role(h, "button", "Aumentar letra"));
        await h.click(role(h, "button", "Aumentar letra"));
        await h.click(role(h, "radio", "Só letra"));
        await h.pause(1.2);
        await h.click(role(h, "radio", "Cifra"));
      },
      async (h) => {
        await h.click(role(h, "tab", "Partitura"));
        await h.pause(1.2);
        await h.click(role(h, "tab", "Áudio"));
      },
      async (h) => {
        await h.top();
        await h.click(role(h, "button", "Adicionar à minha missa"));
        await h.pause(2);
        await h.page.keyboard.press("Escape");
      },
    ],
  },
  painel: {
    url: "/painel",
    steps: [
      (h) => h.point(h.page.locator("h1").first(), 1),
      (h) => h.point(h.page.getByText("Próxima missa").locator("xpath=following-sibling::*[1]"), 1.5),
      async (h) => {
        await h.point(h.page.getByRole("link", { name: "Nova missa" }).first(), 0.9);
        await h.point(h.page.getByRole("link", { name: /Ver todas/ }).first(), 0.9);
        await h.point(h.page.getByRole("link", { name: "Meu perfil" }).first(), 0.9);
      },
      async (h) => {
        for (const n of ["Visão geral", "Minhas Missas", "Nova missa", "Meu perfil", "Administração"]) await h.point(h.page.getByRole("link", { name: n }).first(), 0.5);
      },
    ],
  },

  missas: {
    url: "/painel/missas",
    steps: [
      (h) => h.point(h.page.locator("h1").first(), 1.2),
      async (h) => {
        await h.click(h.page.getByRole("button", { name: /Ver os cantos/ }).first());
        await h.pause(1);
        await h.point(h.page.getByRole("button", { name: /Usar como base/ }).first(), 1);
      },
      async (h) => {
        await h.scroll(380);
        await h.click(h.page.getByRole("radio", { name: "Próximas" }));
        await h.click(h.page.getByRole("radio", { name: "Passadas" }));
        await h.click(h.page.getByRole("radio", { name: "Todas" }));
        await h.type(h.page.getByPlaceholder("Buscar missa"), "19h");
        await h.pause(1);
        await h.page.getByPlaceholder("Buscar missa").fill("");
      },
      (h) => h.point(h.page.getByRole("link", { name: /3º Domingo do Advento — 19h/ }).first(), 1.5),
      async (h) => {
        await h.point(h.page.getByRole("button", { name: /PDF/ }).first(), 0.7);
        await h.point(h.page.getByRole("button", { name: /Compartilhar/ }).first(), 0.7);
        await h.click(h.page.getByRole("button", { name: "Mais ações" }).first());
        await h.pause(1.5);
        await h.page.keyboard.press("Escape");
        await h.page.mouse.click(1250, 700);
      },
      async (h) => {
        await h.top();
        await h.point(h.page.getByRole("link", { name: "Nova missa" }).last(), 1.5);
      },
    ],
  },

  "nova-missa": {
    url: "/painel/missas/nova",
    steps: [
      async (h) => {
        await h.type(h.page.getByLabel("Nome da missa"), "Missa do Natal — 20h");
        await h.click(h.page.getByLabel("Data", { exact: true }));
        await h.page.getByLabel("Data", { exact: true }).fill("2026-12-25");
        await h.pause(0.5);
        await h.click(h.page.getByLabel("Horário"));
        await h.page.getByLabel("Horário").fill("20:00");
        await h.pause(0.5);
        await h.point(h.page.getByLabel(/Tempo/).first(), 1);
      },
      async (h) => {
        await h.scroll(420);
        await h.point(h.page.locator("main").getByText("Velas", { exact: true }).first(), 0.6);
        await h.point(h.page.locator("main").getByText("Saída", { exact: true }).first(), 0.6);
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: "Escolher canto" }).nth(1));
        await h.pause(0.8);
        await h.type(h.page.getByPlaceholder(/Buscar em/).filter({ visible: true }), "noite");
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: "Escolher", exact: true }).first());
        await h.pause(1.5);
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: "Subir meio tom" }).first());
        await h.click(h.page.getByRole("button", { name: "Subir meio tom" }).first());
        await h.pause(0.8);
      },
      async (h) => {
        await h.point(h.page.getByRole("button", { name: /Mover Entrada para baixo/ }).first(), 0.8);
        await h.scroll(900);
        await h.point(h.page.getByRole("button", { name: /Adicionar canto adicional/ }).first(), 1);
      },
      async (h) => {
        await h.top();
        await h.point(h.page.getByText(/Salvo/).first(), 1.2);
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: /Compartilhar/ }).last());
        await h.pause(1);
        await h.point(h.page.getByText("Lista de cantos (PDF)").first(), 2);
        await h.page.keyboard.press("Escape");
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: /Modo Missa/ }).last());
        await h.pause(4);
      },
    ],
  },

  perfil: {
    url: "/painel/perfil",
    steps: [
      (h) => h.point(h.page.locator("h1").first(), 1),
      async (h) => {
        await h.point(h.page.getByLabel("Nome").first(), 0.6);
        await h.scroll(380);
        await h.point(h.page.getByText("Movimentos").first(), 0.8);
      },
      async (h) => {
        await h.top();
        await h.click(h.page.getByRole("button", { name: /Trocar e-mail/ }).first());
        await h.pause(2);
        await h.page.keyboard.press("Escape");
      },
      async (h) => {
        await h.page.locator("#seguranca").scrollIntoViewIfNeeded();
        await h.point(h.page.getByLabel("Nova senha").first(), 1.2);
      },
      async (h) => {
        await h.scroll(700);
        await h.click(h.page.getByRole("radio", { name: /Escuro/ }));
        await h.pause(1.5);
        await h.click(h.page.getByRole("radio", { name: /Claro/ }));
        await h.point(h.page.getByText("Bemóis (D♭)").first(), 1);
      },
    ],
  },

  admin: {
    url: "/painel/admin",
    steps: [
      (h) => h.point(h.page.locator("h1").first(), 1),
      async (h) => {
        for (const n of ["Usuários", "Cantos", "Flags", "Salmos da diocese"]) await h.point(card(h, n), 0.6);
        await h.scroll(300);
        for (const n of ["Movimentos", "Auditoria"]) await h.point(card(h, n), 0.6);
        await h.top();
      },
      (h) => h.point(h.page.getByText(/\d+ cantos/).first(), 1.2),
      (h) => h.point(card(h, "Usuários"), 1.5),
    ],
  },

  "admin-usuarios": {
    url: "/painel/admin/usuarios",
    steps: [
      (h) => h.point(h.page.getByText("Beatriz Santos").first(), 1.2),
      async (h) => {
        await h.type(h.page.getByPlaceholder(/Buscar por nome/), "ana");
        await h.pause(1.2);
        await h.page.getByPlaceholder(/Buscar por nome/).fill("");
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: "Ações para Beatriz Santos" }));
        await h.pause(0.6);
        await h.point(h.page.getByRole("menuitem", { name: /Ativar/ }).first(), 1.2);
        await h.page.keyboard.press("Escape");
        await h.page.mouse.click(1250, 120);
      },
      (h) => h.point(h.page.getByRole("button", { name: "Escolher os movimentos de Ana Beatriz Lima" }), 1.5),
      async (h) => {
        await h.scroll(250);
        await h.click(h.page.getByRole("button", { name: "Ações para Ana Beatriz Lima" }));
        await h.pause(2);
        await h.page.keyboard.press("Escape");
        await h.page.mouse.click(1250, 120);
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: /Convidar usuário/ }));
        await h.pause(2);
        await h.page.keyboard.press("Escape");
      },
    ],
  },

  "admin-cantos": {
    url: "/painel/admin/cantos",
    steps: [
      (h) => h.point(h.page.locator("main a[href*='editar']").first(), 1),
      async (h) => {
        await h.click(h.page.getByRole("link", { name: /Novo canto/ }).first());
        await h.pause(0.8);
        await h.type(h.page.getByLabel("Número"), "640");
        await h.type(h.page.getByLabel("Título"), "Vem, Senhor Jesus");
        await h.type(h.page.getByLabel("Letra e cifra"), "D        A       G     D\n**Vem, Senhor Jesus, vem nos salvar!**");
      },
      async (h) => {
        await h.click(h.page.getByRole("tab", { name: "Ver" }));
        await h.pause(1.5);
        await h.click(h.page.getByRole("tab", { name: "Editar" }));
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: /Entrada$/ }).first());
        await h.click(h.page.getByRole("button", { name: /Advento$/ }).first());
        await h.pause(0.6);
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: "Criar canto" }));
        await h.pause(1.5);
        await h.scroll(900);
        await h.pause(1);
      },
      async (h) => {
        await h.goto("/painel/admin/cantos");
        await h.point(h.page.getByRole("button", { name: /Publicar no site/ }).first(), 2);
      },
    ],
  },

  "admin-flags": {
    url: "/painel/admin/flags",
    steps: [
      (h) => h.point(h.page.getByText("Momento da missa").first(), 1),
      async (h) => {
        await h.point(h.page.getByText("Tempo litúrgico").first(), 0.8);
        await h.scroll(500);
        await h.top();
      },
      async (h) => {
        await h.click(h.page.getByRole("button", { name: /Nova flag/ }).first());
        await h.pause(1);
        await h.type(h.page.getByLabel("Nome").first(), "Coroação de Nossa Senhora");
        await h.pause(0.8);
        await h.page.keyboard.press("Escape");
      },
      (h) => h.point(h.page.locator("main button[aria-label^='Excluir']").first(), 1.5),
      (h) => h.point(h.page.getByRole("button", { name: /Publicar no site/ }).first(), 1.5),
    ],
  },

  "admin-salmos": {
    url: "/painel/admin/salmos",
    steps: [
      (h) => h.point(h.page.getByText(/Rotina automática/).first(), 1),
      async (h) => {
        await h.scroll(380);
        await h.point(h.page.getByText(/Já existia|Canto novo/).first(), 1.2);
      },
      (h) => h.point(h.page.locator("main audio").first(), 1.5),
      (h) => h.point(h.page.getByRole("link", { name: /Abrir canto/ }).first(), 1.5),
      async (h) => {
        await h.top();
        await h.point(h.page.getByRole("button", { name: /Buscar agora/ }).first(), 1.5);
      },
      (h) => h.click(h.page.getByRole("radio", { name: /A revisar/ }).first()),
    ],
  },

  "admin-movimentos": {
    url: "/painel/admin/movimentos",
    steps: [
      (h) => h.point(h.page.getByText("Ministério de Música").first(), 1),
      async (h) => {
        await h.type(h.page.getByPlaceholder("Novo movimento ou pastoral"), "Coral Infantil");
        await h.click(h.page.getByRole("button", { name: /Adicionar/ }).first());
        await h.pause(1);
      },
      (h) => h.point(h.page.getByText(/4 pessoas/).first(), 1.5),
      (h) => h.point(h.page.locator("main button[aria-label^='Excluir']").first(), 1.5),
    ],
  },

  "admin-auditoria": {
    url: "/painel/admin/auditoria",
    steps: [
      (h) => h.point(h.page.locator("main li, main [role='listitem'], main tr").first(), 1.2),
      async (h) => {
        await h.click(h.page.getByRole("button", { name: "Usuários", exact: true }));
        await h.pause(1);
        await h.click(h.page.getByRole("button", { name: "Tudo", exact: true }));
      },
      (h) => h.scroll(500, 1.5),
    ],
  },
};
