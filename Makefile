# `make` da solo elenca i comandi.
HTTP_PORT ?= 8080
HTTPS_PORT ?= 8443

# Indirizzo della scheda di rete usata per uscire. Non contatta nessun server.
ifeq ($(shell uname),Darwin)
find_lan_ip = $(shell ipconfig getifaddr "$$(route -n get default 2>/dev/null | awk '/interface:/ {print $$2}')" 2>/dev/null)
else
find_lan_ip = $(shell ip -4 route get 192.0.2.1 2>/dev/null | sed -n 's/.* src \([0-9.]*\).*/\1/p')
endif

export HTTP_PORT HTTPS_PORT

.DEFAULT_GOAL := help
.PHONY: help up lan down restart log check

help: ## Elenca i comandi
	@awk -F ':.*## ' '/^[a-z]+:.*## / {printf "  make %-10s %s\n", $$1, $$2}' Makefile

up: ## Costruisce e avvia il gioco, solo per questo computer
	@mkdir -p dati
	BIND=127.0.0.1 docker compose up --build --detach --wait
	@echo "Il bazar è aperto: http://localhost:$(HTTP_PORT)"

lan: LAN_IP ?= $(find_lan_ip)
lan: ## Come up, ma raggiungibile dalla rete locale
	@test -n "$(LAN_IP)" || { echo "Indirizzo LAN non trovato: make lan LAN_IP=<indirizzo>" >&2; exit 1; }
	@mkdir -p dati
	BIND=0.0.0.0 LAN_IP=$(LAN_IP) docker compose up --build --detach --wait
	@echo "Il bazar è aperto: http://localhost:$(HTTP_PORT)"
	@echo "  In LAN:          http://$(LAN_IP):$(HTTP_PORT)"
	@echo "  Con il gamepad:  https://$(LAN_IP):$(HTTPS_PORT) (accettare l'avviso del browser)"

down: ## Ferma il gioco
	docker compose down

restart: ## Riavvia il gioco senza ricostruirlo
	docker compose restart

log: ## Segue i messaggi del server
	docker compose logs --follow

check: ## Esegue licenze, stile, tipi e test (richiede Node.js)
	npm ci
	npm run licenses
	npx prettier --check .
	npm run typecheck
	npm test
