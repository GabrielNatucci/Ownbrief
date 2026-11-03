.PHONY: help env install up down down-v logs ps run migrate migration downgrade test cov lint fmt

BACKEND := backend

help: ## Lista os comandos disponiveis
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

env: ## Cria .env a partir de .env.example
	@test -f .env || (cp .env.example .env && echo "criado .env a partir de .env.example")

install: env ## Instala as dependencias do backend
	cd $(BACKEND) && poetry env use python3.12 && poetry install

up: env ## Sobe db e api via Docker Compose
	docker compose up -d --build

down: ## Derruba a stack (preserva os dados)
	docker compose down

down-v: ## Derruba a stack e apaga o volume do banco
	docker compose down -v

logs: ## Acompanha os logs da api
	docker compose logs -f api

ps: ## Mostra o estado dos servicos
	docker compose ps

run: ## Roda a api localmente com reload
	cd $(BACKEND) && poetry run uvicorn app.main:app --reload --port 8000

migrate: ## Aplica as migracoes ate head
	cd $(BACKEND) && poetry run alembic upgrade head

migration: ## Cria migracao: make migration m="descricao"
	cd $(BACKEND) && poetry run alembic revision --autogenerate -m "$(m)"

downgrade: ## Reverte a ultima migracao
	cd $(BACKEND) && poetry run alembic downgrade -1

test: ## Roda os testes do backend
	cd $(BACKEND) && poetry run pytest

cov: ## Testes com cobertura
	cd $(BACKEND) && poetry run pytest --cov=app --cov-report=term-missing

lint: ## Verifica lint e formatacao
	cd $(BACKEND) && poetry run ruff check . && poetry run ruff format --check .

fmt: ## Corrige lint e formata o codigo
	cd $(BACKEND) && poetry run ruff check --fix . && poetry run ruff format .
