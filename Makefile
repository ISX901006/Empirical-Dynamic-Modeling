.PHONY: setup data analysis dev test build

PYTHON ?= python3.11
VENV := .venv/bin

setup:
	$(PYTHON) -m venv .venv
	$(VENV)/pip install -r requirements.txt
	cd frontend && npm ci

data:
	$(VENV)/python scripts/download_data.py
	$(VENV)/python scripts/build_datasets.py

analysis:
	$(VENV)/python scripts/run_analysis.py

dev:
	@for port in 8000 5173; do \
		if lsof -nP -iTCP:$$port -sTCP:LISTEN >/dev/null 2>&1; then \
			echo "連接埠 $$port 已被占用。Demo 可能已在執行，請先開啟 http://localhost:5173 確認。"; \
			echo "若要重新啟動，請先在原本的終端機按 Ctrl+C。查詢占用程式：lsof -nP -iTCP:$$port -sTCP:LISTEN"; \
			exit 1; \
		fi; \
	done
	@trap 'kill 0' EXIT INT TERM; \
	$(VENV)/uvicorn app.main:app --app-dir backend --port 8000 & \
	(cd frontend && npm run dev) & \
	wait

test:
	$(VENV)/python -m pytest -q

build:
	cd frontend && npm run build
