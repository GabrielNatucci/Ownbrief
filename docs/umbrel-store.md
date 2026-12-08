# Imagens para a loja comunitária do Umbrel

Esta integração usa o gateway autenticado do umbrelOS 2.0.1 e imagens `linux/amd64`
para o Umbrel Intel. Os manifestos ficam no repositório local separado
`~/coding/ownbrief-umbrel-store`, criado a partir do
[modelo oficial de loja comunitária](https://github.com/getumbrel/umbrel-community-app-store/tree/1b147ae7209f42ef37917a94af2d99cf5b77cc7d).

## Publicar uma versão quando autorizado

1. Revise e versione as alterações deste projeto no repositório público
   `GabrielNatucci/Ownbrief`. Uma tag Git estável no formato `vMAJOR.MINOR.PATCH`
   aciona o [workflow](../.github/workflows/publish-umbrel.yml). A primeira versão
   planejada é `v0.1.0`. Crie a tag sobre o commit que contém o workflow.
2. No GitHub Actions, abra o job de publicação. Ele usa `ubuntu-24.04` e o token
   automático `GITHUB_TOKEN`, com leitura do código e escrita de pacotes. Os
   pacotes são `ghcr.io/gabrielnatucci/ownbrief-backend` e
   `ghcr.io/gabrielnatucci/ownbrief-frontend`. Uma tag inclui o SHA do commit,
   o ID da execução e a tentativa. Reexecuções ganham outra tag.
3. Na primeira publicação, torne **cada pacote** público na página de configurações
   do pacote no GitHub. O registro pode criar o pacote inicialmente privado mesmo
   quando o código é público. A loja exige leitura anônima.
4. Copie o JSON do resumo do job **Imagens para o Umbrel (linux/amd64)** para um
   arquivo local chamado `ownbrief-release.json`. Siga o README do repositório da
   loja para validar os digests, preparar os manifestos e instalar no Umbrel.

Antes de atualizar uma instalação existente, faça um backup do PostgreSQL e preserve
o diretório de dados do app. A API aplica as migrações na inicialização. Atualize a
imagem da API para uma versão com suporte a múltiplos horários antes de configurar
`FEED_SYNC_TIME=06:00,18:00`. A imagem `0.1.3` rejeita esse valor na inicialização.

A imagem atualizada usa **06:00 e 18:00 em `America/Sao_Paulo`** por padrão. Se o
`.env` legado contém `FEED_SYNC_TIME=06:00`, esse horário continua em uso até o
primeiro salvamento pela interface. Abra **Atualização automática** na barra lateral
para escolher horários e dias ou desativar o agendamento. O fuso da instalação é
definido por `FEED_SYNC_TIMEZONE` no bloco `environment` da API. Consulte a
[configuração e a política de retomada](../README.md#atualização-automática-dos-feeds).

O workflow usa o runner padrão gratuito para repositórios públicos. Os digests
ficam no resumo da execução e nos logs, sem armazenamento de artefatos do Actions.
O GHCR permite acesso anônimo a pacotes públicos.
[Gratuidade dos runners](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job)
· [Gratuidade do GHCR](https://docs.github.com/en/billing/concepts/product-billing/github-packages)
· [Visibilidade e autenticação de pacotes](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
