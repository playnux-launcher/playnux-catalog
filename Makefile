.DEFAULT_GOAL := help
KEY_ID ?= official-2026-2
ID ?=
ID_ARG = $(if $(strip $(ID)),--id "$(ID)",)

.PHONY: help validate test keygen sign
help: ## Show catalog maintainer commands
	@grep -E '^[a-zA-Z0-9_-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS=":.*## "} {printf "  make %-10s %s\n", $$1, $$2}'

validate: ## Validate registry.json against the catalog schema
	@node scripts/validate.mjs

test: ## Run catalog validator tests
	@node --test scripts/validate.test.mjs

keygen: ## Generate a new Ed25519 keypair (private key for secret, public key for Core)
	@node scripts/generate-release-key.mjs

sign: ## Sign entries in registry.json (requires PLAYNUX_SIGNING_KEY)
	@node scripts/sign-release.mjs --registry registry.json --key-id "$(KEY_ID)" $(ID_ARG)
