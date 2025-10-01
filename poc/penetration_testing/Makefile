# VORTEX Penetration Testing Makefile
# Comprehensive security testing procedures and tools

.PHONY: init config auto manual web infra supply-chain data identity clean help

# Configuration
PEN_TEST_DIR := $(shell pwd)
RESULTS_DIR := $(PEN_TEST_DIR)/results
CONFIG_DIR := $(PEN_TEST_DIR)/config
TOOLS_DIR := $(PEN_TEST_DIR)/tools
REPORTS_DIR := $(PEN_TEST_DIR)/reports

# Default targets
help:
	@echo "VORTEX Penetration Testing Framework - Available targets:"
	@echo ""
	@echo "Setup:"
	@echo "  init          - Install penetration testing tools and dependencies"
	@echo "  config        - Configure test environment and scope"
	@echo ""
	@echo "Automated Testing:"
	@echo "  auto.all      - Run all automated security tests"
	@echo "  auto.web      - Web application security testing"
	@echo "  auto.api      - API security testing"
	@echo "  auto.infra    - Infrastructure security testing"
	@echo "  auto.supply   - Supply chain security testing"
	@echo ""
	@echo "Manual Testing:"
	@echo "  manual.all    - Run all manual security tests"
	@echo "  manual.auth   - Authentication and authorization testing"
	@echo "  manual.injection - Input validation and injection testing"
	@echo "  manual.business - Business logic testing"
	@echo ""
	@echo "Category Testing:"
	@echo "  web           - Web/API security testing"
	@echo "  infra         - Infrastructure security testing"
	@echo "  supply-chain  - Supply chain security testing"
	@echo "  data          - Data security testing"
	@echo "  identity      - Identity and access management testing"
	@echo ""
	@echo "Reporting:"
	@echo "  report        - Generate comprehensive security report"
	@echo "  report.exec   - Generate executive summary"
	@echo "  report.tech   - Generate technical report"
	@echo ""
	@echo "Utilities:"
	@echo "  clean         - Clean test results and artifacts"
	@echo "  validate      - Validate test environment"
	@echo ""

# Setup targets
init:
	@echo "Installing penetration testing tools..."
	@mkdir -p $(RESULTS_DIR) $(REPORTS_DIR) $(TOOLS_DIR)
	@pip3 install -r requirements.txt
	@echo "Installing OWASP ZAP..."
	@wget -q https://github.com/zaproxy/zaproxy/releases/download/v2.12.0/ZAP_2.12.0_Linux.tar.gz -O $(TOOLS_DIR)/zap.tar.gz
	@cd $(TOOLS_DIR) && tar -xzf zap.tar.gz && rm zap.tar.gz
	@echo "Installing Nuclei..."
	@wget -q https://github.com/projectdiscovery/nuclei/releases/download/v2.9.15/nuclei_2.9.15_linux_amd64.zip -O $(TOOLS_DIR)/nuclei.zip
	@cd $(TOOLS_DIR) && unzip -q nuclei.zip && rm nuclei.zip
	@echo "Installing Trivy..."
	@wget -q https://github.com/aquasecurity/trivy/releases/download/v0.45.0/trivy_0.45.0_Linux-64bit.tar.gz -O $(TOOLS_DIR)/trivy.tar.gz
	@cd $(TOOLS_DIR) && tar -xzf trivy.tar.gz && rm trivy.tar.gz
	@echo "Penetration testing tools installed"

config:
	@echo "Configuring penetration testing environment..."
	@mkdir -p $(CONFIG_DIR)
	@cp templates/scope.yaml $(CONFIG_DIR)/
	@cp templates/engagement.yaml $(CONFIG_DIR)/
	@cp templates/test-cases.yaml $(CONFIG_DIR)/
	@echo "Configuration files created in $(CONFIG_DIR)/"
	@echo "Please review and update configuration files before running tests"

# Automated testing targets
auto.all: auto.web auto.api auto.infra auto.supply
	@echo "All automated tests completed"

auto.web:
	@echo "Running web application security tests..."
	@mkdir -p $(RESULTS_DIR)/web
	@python3 tools/automated/web_scanner.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/web/
	@echo "Web security tests completed"

auto.api:
	@echo "Running API security tests..."
	@mkdir -p $(RESULTS_DIR)/api
	@python3 tools/automated/api_scanner.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/api/
	@echo "API security tests completed"

auto.infra:
	@echo "Running infrastructure security tests..."
	@mkdir -p $(RESULTS_DIR)/infra
	@python3 tools/automated/infra_scanner.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/infra/
	@echo "Infrastructure security tests completed"

auto.supply:
	@echo "Running supply chain security tests..."
	@mkdir -p $(RESULTS_DIR)/supply-chain
	@python3 tools/automated/supply_chain_scanner.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/supply-chain/
	@echo "Supply chain security tests completed"

# Manual testing targets
manual.all: manual.auth manual.injection manual.business
	@echo "All manual tests completed"

manual.auth:
	@echo "Running authentication and authorization tests..."
	@mkdir -p $(RESULTS_DIR)/manual/auth
	@python3 tools/manual/auth_tester.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/manual/auth/
	@echo "Authentication tests completed"

manual.injection:
	@echo "Running injection testing..."
	@mkdir -p $(RESULTS_DIR)/manual/injection
	@python3 tools/manual/injection_tester.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/manual/injection/
	@echo "Injection tests completed"

manual.business:
	@echo "Running business logic testing..."
	@mkdir -p $(RESULTS_DIR)/manual/business
	@python3 tools/manual/business_logic_tester.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/manual/business/
	@echo "Business logic tests completed"

# Category testing targets
web: auto.web manual.auth manual.injection
	@echo "Web/API security testing completed"

infra: auto.infra
	@echo "Infrastructure security testing completed"

supply-chain: auto.supply
	@echo "Supply chain security testing completed"

data:
	@echo "Running data security tests..."
	@mkdir -p $(RESULTS_DIR)/data
	@python3 tools/automated/data_scanner.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/data/
	@echo "Data security tests completed"

identity:
	@echo "Running identity security tests..."
	@mkdir -p $(RESULTS_DIR)/identity
	@python3 tools/automated/identity_scanner.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/identity/
	@echo "Identity security tests completed"

# Reporting targets
report: report.exec report.tech
	@echo "Comprehensive security report generated"

report.exec:
	@echo "Generating executive summary..."
	@python3 tools/reporting/executive_report.py --results $(RESULTS_DIR) --output $(REPORTS_DIR)/executive-summary.pdf
	@echo "Executive summary generated: $(REPORTS_DIR)/executive-summary.pdf"

report.tech:
	@echo "Generating technical report..."
	@python3 tools/reporting/technical_report.py --results $(RESULTS_DIR) --output $(REPORTS_DIR)/technical-report.pdf
	@echo "Technical report generated: $(REPORTS_DIR)/technical-report.pdf"

# Utility targets
clean:
	@echo "Cleaning test results and artifacts..."
	@rm -rf $(RESULTS_DIR)/*
	@rm -rf $(REPORTS_DIR)/*
	@echo "Test artifacts cleaned"

validate:
	@echo "Validating test environment..."
	@python3 tools/validation/environment_check.py --config $(CONFIG_DIR)/scope.yaml
	@echo "Environment validation completed"

# CI/CD integration
ci:
	@echo "Running CI/CD security tests..."
	@make auto.web
	@make auto.api
	@make report.exec
	@echo "CI/CD security tests completed"

# Custom testing
custom:
	@echo "Running custom security tests..."
	@mkdir -p $(RESULTS_DIR)/custom
	@python3 tools/custom/run_custom_test.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/custom/
	@echo "Custom security tests completed"

# Compliance testing
compliance:
	@echo "Running compliance tests..."
	@mkdir -p $(RESULTS_DIR)/compliance
	@python3 tools/compliance/soc2_tester.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/compliance/
	@python3 tools/compliance/iso27001_tester.py --config $(CONFIG_DIR)/scope.yaml --output $(RESULTS_DIR)/compliance/
	@echo "Compliance tests completed"

# Vulnerability management
vuln-scan:
	@echo "Running vulnerability scan..."
	@mkdir -p $(RESULTS_DIR)/vulnerabilities
	@$(TOOLS_DIR)/nuclei -config $(CONFIG_DIR)/nuclei.yaml -target $(CONFIG_DIR)/scope.yaml -output $(RESULTS_DIR)/vulnerabilities/nuclei-results.json
	@echo "Vulnerability scan completed"

# Container security
container-scan:
	@echo "Running container security scan..."
	@mkdir -p $(RESULTS_DIR)/containers
	@$(TOOLS_DIR)/trivy image --format json --output $(RESULTS_DIR)/containers/trivy-results.json vortex:latest
	@echo "Container security scan completed"

# Network security
network-scan:
	@echo "Running network security scan..."
	@mkdir -p $(RESULTS_DIR)/network
	@nmap -sS -sV -O -A --script vuln -oX $(RESULTS_DIR)/network/nmap-results.xml $(shell cat $(CONFIG_DIR)/scope.yaml | grep -o '[0-9]\+\.[0-9]\+\.[0-9]\+\.[0-9]\+' | head -1)
	@echo "Network security scan completed"

# Full security assessment
full-assessment: init config auto.all manual.all report
	@echo "Full security assessment completed"
	@echo "Results available in $(RESULTS_DIR)/"
	@echo "Reports available in $(REPORTS_DIR)/"
