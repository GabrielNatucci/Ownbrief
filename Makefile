.PHONY: help env install up down down-v logs ps run web migrate migration downgrade test test-backend test-frontend e2e cov lint fmt

BACKEND := backend
FRONTEND := frontend

help: ## Lista os comandos disponiveis
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

env: ## Cria .env a partir de .env.example
	@test -f .env || (cp .env.example .env && echo "criado .env a partir de .env.example")

install: env ## Instala dependencias do backend e do frontend
	cd $(BACKEND) && poetry env use python3.12 && poetry install
	cd $(FRONTEND) && npm ci

up: env ## Sobe db, api e web via Docker Compose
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

web: ## Roda o frontend localmente (Vite em :5173)
	cd $(FRONTEND) && npm run dev

migrate: ## Aplica as migracoes ate head
	cd $(BACKEND) && poetry run alembic upgrade head

migration: ## Cria migracao: make migration m="descricao"
	cd $(BACKEND) && poetry run alembic revision --autogenerate -m "$(m)"

downgrade: ## Reverte a ultima migracao
	cd $(BACKEND) && poetry run alembic downgrade -1

test: test-backend test-frontend ## Roda testes do backend e do frontend

test-backend: ## Roda os testes do backend
	cd $(BACKEND) && poetry run pytest

test-frontend: ## Roda os testes do frontend
	cd $(FRONTEND) && npm test

e2e: ## Roda o Playwright contra a stack do Compose
	cd $(FRONTEND) && PLAYWRIGHT_BASE_URL=http://localhost:3000 npx playwright test

cov: ## Testes do backend com cobertura
	cd $(BACKEND) && poetry run pytest --cov=app --cov-report=term-missing

lint: ## Verifica lint e formatacao dos dois lados
	cd $(BACKEND) && poetry run ruff check . && poetry run ruff format --check .
	cd $(FRONTEND) && npx biome check .

fmt: ## Corrige lint e formata o codigo
	cd $(BACKEND) && poetry run ruff check --fix . && poetry run ruff format .
	cd $(FRONTEND) && npx biome check --write .
