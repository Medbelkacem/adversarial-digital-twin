# Adversarial Digital Twin — developer shortcuts
.DEFAULT_GOAL := help
PY := backend/.venv/bin/python
PIP := backend/.venv/bin/pip

.PHONY: help
help:  ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'

.PHONY: venv
venv:  ## Create the backend virtualenv
	python3 -m venv backend/.venv
	$(PIP) install --upgrade pip

.PHONY: install
install: venv  ## Install core backend dependencies
	$(PIP) install -r backend/requirements.txt

.PHONY: install-full
install-full:  ## Install optional heavy deps (torch, xgboost, lightgbm, onnx...)
	$(PIP) install -r backend/requirements-optional.txt

.PHONY: backend
backend:  ## Run the API (dev, autoreload) on :8000
	cd backend && .venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

.PHONY: frontend
frontend:  ## Run the Next.js dashboard on :3000
	cd frontend && npm install && npm run dev

.PHONY: test
test:  ## Run the backend test suite
	cd backend && .venv/bin/pytest -q

.PHONY: demo
demo:  ## Run the CLI jury demo (make demo FAULT=bearing_defect)
	cd backend && .venv/bin/python ../scripts/demo.py $(FAULT)

.PHONY: dataset
dataset:  ## Generate + export a synthetic dataset to artifacts/datasets
	cd backend && .venv/bin/python ../scripts/generate_dataset.py --out ../artifacts/datasets/synthetic

.PHONY: up
up:  ## Start the full stack via Docker Compose
	docker compose up --build

.PHONY: down
down:  ## Stop the Docker Compose stack
	docker compose down

.PHONY: clean
clean:  ## Remove caches, build outputs and local DBs
	find . -type d -name __pycache__ -prune -exec rm -rf {} + 2>/dev/null || true
	rm -rf backend/.pytest_cache backend/*.db frontend/.next
