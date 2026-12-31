SHELL = /usr/bin/env bash -o pipefail
.SHELLFLAGS = -ec

HTTP_PORT ?= 8090

.PHONY: all
all: help

##@ General

.PHONY: help
help: ## Display this help.
	@awk 'BEGIN {FS = ":.*##"; printf "\nUsage:\n  make \033[36m<target>\033[0m\n"} /^[a-zA-Z_0-9-]+:.*?##/ { printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2 } /^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) } ' $(MAKEFILE_LIST)

##@ Development

.PHONY: serve
serve: ## Serve static/ on http://localhost:8090 (override with HTTP_PORT).
	python3 -m http.server $(HTTP_PORT) --directory static

##@ Tests

.PHONY: test
test: ## Run all checks.
	npm test

.PHONY: test-engine
test-engine: ## Run the rules engine checks.
	node tests/verify_engine.mjs

.PHONY: test-arrange
test-arrange: ## Run the table arrangement checks.
	node tests/verify_arrange.mjs

.PHONY: test-crypto
test-crypto: ## Run the room encryption checks.
	node tests/verify_crypto.mjs

.PHONY: test-session
test-session: ## Run the room session checks.
	node tests/verify_session.mjs

.PHONY: test-game
test-game: ## Run the full game loop checks.
	node tests/verify_game.mjs

.PHONY: test-pwa
test-pwa: ## Run the manifest and icon checks.
	node tests/verify_pwa.mjs

.PHONY: test-ui
test-ui: ## Run the table UI checks.
	node tests/verify_ui.mjs
