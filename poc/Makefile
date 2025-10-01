# VORTEX PoC Harness Makefile
# Implements comprehensive PoC suite for investor-grade benchmarking

.PHONY: init up down poc.% report clean help

# Configuration
POC_DIR := $(shell pwd)
ARTIFACTS_DIR := $(POC_DIR)/../artifacts
CONFIG_FILE := $(POC_DIR)/config.yaml

# Default targets
help:
	@echo "VORTEX PoC Harness - Available targets:"
	@echo ""
	@echo "Setup:"
	@echo "  init          - Install dependencies and setup infrastructure"
	@echo "  up            - Start all services (K8s + Helm + dashboards)"
	@echo "  down          - Stop all services"
	@echo ""
	@echo "Individual PoCs:"
	@echo "  poc.swe.fastapi     - Agentic SWE Delivery (SWE-bench + FastAPI)"
	@echo "  poc.rag.qna         - Big-Code Q&A with RAG engine"
	@echo "  poc.rag.refactor    - Safe refactor at scale"
	@echo "  poc.mesh.soak       - Memory mesh durability (4h soak)"
	@echo "  poc.mesh.failover   - Multi-region failover testing"
	@echo "  poc.uph.signature   - Unified Plugin Host security"
	@echo "  poc.uph.policy      - Policy enforcement testing"
	@echo "  poc.uph.egress      - Egress control testing"
	@echo "  poc.router.latency  - Router performance testing"
	@echo "  poc.router.cost     - Cost optimization testing"
	@echo "  poc.compiler.emit   - Meta-compiler infrastructure emission"
	@echo "  poc.assee.run       - Auto-evolution (ASSE) testing"
	@echo "  poc.provenance      - Supply chain security"
	@echo "  poc.safety.redteam  - Red-team safety testing"
	@echo "  poc.ui.gen          - Adaptive UI generation"
	@echo ""
	@echo "Batch operations:"
	@echo "  poc.all       - Run all PoCs in sequence"
	@echo "  poc.core      - Run core PoCs (swe, rag, router, uph, mesh)"
	@echo "  report        - Generate investor pack PDF"
	@echo "  clean         - Clean all artifacts"
	@echo ""

# Setup targets
init:
	@echo "Setting up PoC harness..."
	python3 -m pip install -r $(POC_DIR)/harness/requirements.txt
	@mkdir -p $(ARTIFACTS_DIR)
	@echo "PoC harness initialized"

up:
	@echo "Starting VORTEX services..."
	@cd .. && ./start-all-services.sh
	@echo "Waiting for services to be ready..."
	@sleep 10
	@echo "Services started"

down:
	@echo "Stopping VORTEX services..."
	@cd .. && ./stop-all-services.sh
	@echo "Services stopped"

# Individual PoC targets
poc.swe.fastapi:
	@echo "Running Agentic SWE Delivery PoC..."
	python3 $(POC_DIR)/runners/swe_fastapi.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/swe_fastapi/ --fail-fast

poc.rag.qna:
	@echo "Running Big-Code Q&A PoC..."
	python3 $(POC_DIR)/runners/rag_qna.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/rag_qna/ --fail-fast

poc.rag.refactor:
	@echo "Running Safe Refactor PoC..."
	python3 $(POC_DIR)/runners/rag_refactor.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/rag_refactor/ --fail-fast

poc.mesh.soak:
	@echo "Running Memory Mesh Soak Test..."
	python3 $(POC_DIR)/runners/mesh_soak.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/mesh_soak/ --fail-fast

poc.mesh.failover:
	@echo "Running Memory Mesh Failover Test..."
	python3 $(POC_DIR)/runners/mesh_failover.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/mesh_failover/ --fail-fast

poc.uph.signature:
	@echo "Running UPH Signature Test..."
	python3 $(POC_DIR)/runners/uph_signature.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/uph_signature/ --fail-fast

poc.uph.policy:
	@echo "Running UPH Policy Test..."
	python3 $(POC_DIR)/runners/uph_policy.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/uph_policy/ --fail-fast

poc.uph.egress:
	@echo "Running UPH Egress Test..."
	python3 $(POC_DIR)/runners/uph_egress.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/uph_egress/ --fail-fast

poc.router.latency:
	@echo "Running Router Latency Test..."
	python3 $(POC_DIR)/runners/router_latency.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/router_latency/ --fail-fast

poc.router.cost:
	@echo "Running Router Cost Test..."
	python3 $(POC_DIR)/runners/router_cost.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/router_cost/ --fail-fast

poc.compiler.emit:
	@echo "Running Meta-Compiler Emission Test..."
	python3 $(POC_DIR)/runners/compiler_emit.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/compiler_emit/ --fail-fast

poc.assee.run:
	@echo "Running Auto-Evolution (ASSE) Test..."
	python3 $(POC_DIR)/runners/assee_run.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/assee_run/ --fail-fast

poc.provenance:
	@echo "Running Provenance & Supply Chain Test..."
	python3 $(POC_DIR)/runners/provenance.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/provenance/ --fail-fast

poc.safety.redteam:
	@echo "Running Red-Team Safety Test..."
	python3 $(POC_DIR)/runners/safety_redteam.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/safety_redteam/ --fail-fast

poc.ui.gen:
	@echo "Running Adaptive UI Generation Test..."
	python3 $(POC_DIR)/runners/ui_gen.py --cfg $(CONFIG_FILE) --artifacts $(ARTIFACTS_DIR)/ui_gen/ --fail-fast

# Batch targets
poc.core: poc.swe.fastapi poc.rag.qna poc.router.latency poc.uph.signature poc.mesh.failover
	@echo "Core PoCs completed"

poc.all: poc.swe.fastapi poc.rag.qna poc.rag.refactor poc.mesh.soak poc.mesh.failover \
        poc.uph.signature poc.uph.policy poc.uph.egress poc.router.latency poc.router.cost \
        poc.compiler.emit poc.assee.run poc.provenance poc.safety.redteam poc.ui.gen
	@echo "All PoCs completed"

# Reporting
report:
	@echo "Generating investor pack..."
	python3 $(POC_DIR)/harness/compile_report.py --artifacts $(ARTIFACTS_DIR) --out $(ARTIFACTS_DIR)/report/Investor-Pack.pdf
	@echo "Report generated: $(ARTIFACTS_DIR)/report/Investor-Pack.pdf"

# Cleanup
clean:
	@echo "Cleaning artifacts..."
	@rm -rf $(ARTIFACTS_DIR)/*
	@echo "Artifacts cleaned"
