# Gerador dos vídeos "Como usar"

Os vídeos do botão "Como usar" (um por seção do menu) são gerados por estes scripts:

- **`docs/tutoriais/roteiros.md`**: o que a voz fala em cada vídeo (é o arquivo a editar).
- **`cenas.cjs`**: o que acontece na tela em cada fala, na mesma ordem (cliques, digitação, rolagem).
- **`gravar.cjs`**: grava o site com o Playwright, gera a voz e monta o MP4 com o ffmpeg.
- **`tts.py`**: voz feminina do Google (Text-to-Speech, Chirp 3 HD, padrão `pt-BR-Chirp3-HD-Aoede`; outra com `TUTORIAL_VOICE`) quando a chave está em `~/.local/share/psjb-tutoriais/google-tts.key`; sem a chave, a voz local "Dora" (Kokoro). Com cache.
- **`musica.py`**: piano suave de fundo, gerado aqui mesmo (sem direitos autorais de terceiros).

Saída: `apps/web/public/tutoriais/<id>.mp4` e `<id>.jpg` (capa). Para o botão aparecer, o id entra em `READY`
(`apps/web/src/lib/tutorials.ts`).

## Preparar (uma vez)

```bash
T=~/.local/share/psjb-tutoriais
uv venv $T/venv && VIRTUAL_ENV=$T/venv uv pip install kokoro-onnx imageio-ffmpeg soundfile
mkdir -p $T/models && cd $T/models
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx   # 325 MB
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin    # 28 MB
```

Também é preciso o `playwright-core` e um Chromium (`PLAYWRIGHT_CORE` e `CHROME` apontam para eles).

## Ambiente com dados de exemplo

A gravação usa um banco à parte (`psjb_tutorial`), com pessoas e missas fictícias. Nunca grave em produção:
apareceriam nomes e e-mails reais.

```bash
docker compose up -d postgres
docker exec psjb-postgres psql -U psjb -d postgres -c "CREATE DATABASE psjb_tutorial"
cd apps/api
export DATABASE_URL=postgres://psjb:psjb@localhost:5432/psjb_tutorial SEED_ADMIN_EMAIL=coordenacao@exemplo.com.br SEED_ADMIN_PASSWORD=tutorial123
npm run db:migrate && npm run db:seed && npm run db:import-songs
# nome da conta de exemplo: Maria Clara Souza
PORT=3434 WEB_ORIGIN=http://localhost:3100 APP_URL=http://localhost:3100 EMAIL_ENABLED=false LOGIN_2FA=false npx tsx --env-file-if-exists=.env src/server.ts
# em outro terminal
cd apps/web && API_URL=http://localhost:3434 npx next build && API_URL=http://localhost:3434 npx next start -p 3100
```

Depois, crie as pessoas e missas de exemplo pela API (convites, missas do Advento, "Buscar agora" dos salmos).

## Gravar

```bash
node tools/tutoriais/gravar.cjs            # todos
node tools/tutoriais/gravar.cjs cantos     # só um
```

Cada vídeo leva de 1 a 2 minutos para gravar. A voz fica em cache: mudar uma fala só gera aquela de novo.
