# Ownbrief no Umbrel com Dockge

O Compose de produção está em [compose.umbrel.yaml](../compose.umbrel.yaml). O nginx serve a
interface e encaminha `/api/v1` e `/health` na mesma origem. A API e o PostgreSQL usam portas
internas do Docker. O volume nomeado `ownbrief-umbrel_pgdata` guarda os dados do PostgreSQL 16.

## Atualizar para revisões de leitura

Pare todas as instâncias antigas da API que escrevem no mesmo banco antes de aplicar a
migração `0006_article_read_revision`. Depois da migração, suba apenas APIs da versão nova
e recarregue as abas do Ownbrief. A revisão é incrementada pela API ao gravar o estado de
leitura. Uma instância antiga consegue gravar o estado com a mesma revisão, o que impede a
interface de ordenar as respostas com segurança. Faça essa transição com uma janela de
manutenção. Em caso de rollback, pare todas as instâncias novas antes de voltar à versão
anterior e recarregue as abas após a troca.

## Preparar a stack

Use um Umbrel com o Dockge da App Store já instalado e acesso administrativo por SSH. Essa
versão do Dockge usa um daemon Docker próprio e enxerga as stacks em `/opt/stacks`. Os builds
precisam de acesso aos registros de imagens e pacotes, e a API precisa de saída para buscar feeds.
[Configuração oficial do Dockge no Umbrel](https://github.com/getumbrel/umbrel-apps/blob/master/dockge/docker-compose.yml)

1. Na sua máquina, a partir deste projeto, empacote o código dos dois builds e o Compose de
   produção. Substitua `USUARIO@ENDERECO_DO_UMBREL` pelo seu acesso SSH.

   ```bash
   (
     set -eo pipefail
     PACOTE=$(mktemp)
     trap 'rm -f "$PACOTE"' EXIT
     git ls-files -z --cached --others --exclude-standard -- backend frontend compose.umbrel.yaml |
       tar -czf "$PACOTE" --null -T -
     scp "$PACOTE" USUARIO@ENDERECO_DO_UMBREL:~/ownbrief-umbrel.tar.gz
   )
   ```

2. No SSH do Umbrel, localize a pasta de stacks pelo ponto de montagem do Dockge e crie um
   diretório novo. Mantenha o nome `ownbrief-umbrel` para coincidir com o nome do projeto Compose.

   ```bash
   STACKS_DIR=$(sudo docker inspect dockge_dockge_1 --format '{{range .Mounts}}{{if eq .Destination "/opt/stacks"}}{{.Source}}{{end}}{{end}}')
   test -n "$STACKS_DIR" && test -d "$STACKS_DIR" || { echo 'Pasta de stacks não encontrada'; exit 1; }
   STACK="$STACKS_DIR/ownbrief-umbrel"
   sudo mkdir -m 0750 "$STACK" &&
     sudo chown "$(id -u):$(id -g)" "$STACK" &&
     cd "$STACK" &&
     tar -xzf "$HOME/ownbrief-umbrel.tar.gz" &&
     mv compose.umbrel.yaml compose.yaml
   ```

   Se `mkdir` indicar que a stack já existe, siga a seção de atualização antes de copiar arquivos.
   Na pasta da stack, crie o `.env` uma única vez. O arquivo fica com permissão `0600`. Use
   outra porta livre se `3080` estiver ocupada. Opcionalmente, defina `OWNBRIEF_BIND_IP` no
   `.env` com o IPv4 da interface desejada. O padrão é `0.0.0.0`.

   ```bash
   (
     set -euC
     umask 077
     cd "$STACK"
     password=$(openssl rand -hex 32)
     printf 'OWNBRIEF_DB_PASSWORD=%s\nOWNBRIEF_PORT=3080\n' "$password" > .env
   )
   ```

   O Compose lê a senha localmente e a entrega como arquivo aos serviços `db` e `api`.
   Guarde uma cópia do segredo em local protegido. Trate o acesso administrativo ao Dockge
   e ao Docker como acesso ao segredo.

3. No menu do Dockge, escolha **Scan Stacks Folder**. Abra `ownbrief-umbrel` e clique em
   **Start**. Na primeira execução, o Compose baixa as imagens base e constrói a API e o
   frontend. A API aguarda o banco e aplica as migrações antes de iniciar. Se precisar
   validar ou forçar o build, execute no terminal **do Dockge**:

   ```bash
   cd /opt/stacks/ownbrief-umbrel
   docker compose config --quiet
   docker compose up -d --build --wait
   docker compose ps
   ```

   Pelo SSH, você pode abrir esse mesmo ambiente com
   `sudo docker exec -it dockge_dockge_1 sh`.
   [Importação de stacks no Dockge](https://github.com/louislam/dockge#can-i-manage-existing-stacks)

4. Abra `http://umbrel.local:3080` ou use o IP do Umbrel e a porta escolhida. Restrinja o
   acesso a dispositivos confiáveis na rede local. A aplicação permite ler e alterar os
   dados pela interface e pelas rotas do nginx sem login. Evite encaminhar a porta no
   roteador ou publicar a aplicação na internet.

## Verificar

Depois de iniciar a API, use `docker compose logs --tail=100 api` para conferir
`Daily feed sync enabled at 06:00,18:00 America/Sao_Paulo`. Quando houver feeds processados,
o log `Scheduled feed sync` mostra os totais de sucessos, falhas e artigos novos.
Para mudar ou desativar o agendamento no Dockge, defina `FEED_SYNC_TIME`,
`FEED_SYNC_TIMEZONE` ou `FEED_SYNC_ENABLED=false` no `.env` da stack e recrie a API
com `docker compose up -d --wait api`.
Se o `.env` já contém `FEED_SYNC_TIME=06:00`, troque para `06:00,18:00` para habilitar
o segundo horário. A API retoma os feeds pendentes a partir do último horário vencido
do dia local. Veja a [política de atualização dos feeds](../README.md#atualização-diária-dos-feeds).

Com a stack ativa, rode estes comandos de outra máquina na rede. O primeiro deve retornar
HTML, o segundo deve incluir `"status":"ok"` e `"database":"ok"`, e o terceiro deve retornar
os contadores em JSON mesmo com o banco vazio.

```bash
BASE=http://umbrel.local:3080
curl -fsS "$BASE/" -o /dev/null -w '%{http_code} %{content_type}\n'
curl -fsS "$BASE/health"
curl -fsS "$BASE/api/v1/stats"
```

Na aba **Rede** das ferramentas do navegador, recarregue a interface e confirme que
`/health` e `/api/v1/…` usam o mesmo host e porta exibidos na barra de endereços. No
terminal do Dockge, `docker compose ps` deve mostrar os três serviços saudáveis, com porta
publicada apenas para `web`. `docker compose port api 8000` e `docker compose port db 5432`
devem indicar ausência de mapeamento.

Para testar persistência, crie uma pasta de teste na interface. Em uma janela de manutenção,
rode `docker compose up -d --force-recreate --wait` no terminal do Dockge. Recarregue a
interface, confira se a pasta continua lá e remova-a. Para diagnosticar a inicialização,
use `docker compose logs --tail=100 db api web`.

## Backup e atualização

Antes de atualizar, faça um backup lógico no terminal do Dockge, a partir da pasta da stack:

```bash
umask 077
BACKUP=$(mktemp ownbrief-XXXXXX.dump)
docker compose exec -T db pg_dump -U ownbrief -d ownbrief -Fc > "$BACKUP" &&
  docker compose exec -T db pg_restore --list < "$BACKUP"
```

Confira se o `pg_restore --list` lista as tabelas e copie o arquivo para armazenamento
protegido fora do Umbrel. Guarde também o
`.env` por um canal seguro. O volume nomeado sobrevive à recriação dos containers, mas
`docker compose down -v` apaga o banco. Mudar a senha no `.env` de um banco já inicializado
exige alterar também a senha do usuário no PostgreSQL e recriar os containers com o novo
segredo.

Envie um pacote novo pelo mesmo procedimento. Substitua `backend/`, `frontend/` e
`compose.yaml` na pasta da stack. Extraia o pacote em uma pasta temporária primeiro para
que a substituição também retire arquivos de código removidos na nova versão. Preserve
`.env` e o volume. No terminal do Dockge, execute `docker compose up -d --build --wait`
para reconstruir as imagens. Repita as verificações HTTP e confirme os dados na interface.
Se a implantação usar várias instâncias da API, deixe uma instância concluir a migração
antes de subir as demais.
