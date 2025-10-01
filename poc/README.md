# VORTEX PoC Framework

A comprehensive proof-of-concept (PoC) testing framework for the VORTEX AI system, designed to provide investor-grade benchmarking and validation.

## Overview

This framework implements the PoCs and Pen Tests outlined in the VORTEX documentation, providing:

- **15+ PoC Tests** covering all major system components
- **Automated Benchmarking** against competitor baselines
- **Security Testing** including red-team scenarios
- **Performance Validation** with SLO compliance
- **Cost Analysis** and optimization verification
- **Investor-Ready Reports** with executive summaries

## Quick Start

### 1. Setup

```bash
# Install dependencies
make init

# Start VORTEX services
make up

# Run core PoCs
make poc.core

# Generate investor report
make report
```

### 2. Individual PoC Tests

```bash
# Agentic Software Delivery
make poc.swe.fastapi

# Big-Code Q&A with RAG
make poc.rag.qna

# Router Performance
make poc.router.latency

# Unified Plugin Host Security
make poc.uph.signature

# Memory Mesh Failover
make poc.mesh.failover
```

### 3. Full Test Suite

```bash
# Run all PoCs
make poc.all

# Generate comprehensive report
make report
```

## PoC Categories

### 🚀 Performance & Speed
- **Router Latency**: TTFB, throughput, error rates
- **Memory Mesh**: Durability, failover, RPO/RTO
- **UI Generation**: Adaptive UI latency and rendering

### 🧠 Intelligence & Accuracy
- **SWE Delivery**: Agentic software development
- **RAG Q&A**: Big-code question answering
- **Safe Refactoring**: Cross-cutting code changes

### 🔒 Security & Compliance
- **UPH Security**: Signature verification, policy enforcement
- **Red-Team Testing**: Jailbreak and misuse prevention
- **Supply Chain**: Provenance and attestation

### 💰 Cost & Efficiency
- **Router Cost**: Cost optimization and efficiency
- **Auto-Evolution**: ASSE performance improvement
- **Meta-Compiler**: Infrastructure emission efficiency

## Configuration

Edit `config.yaml` to customize:

```yaml
# Service endpoints
services:
  router: "http://localhost:3001"
  mcp: "http://localhost:3002"
  rag: "http://localhost:3003"

# PoC-specific settings
pocs:
  swe_delivery:
    swb_bench_cases: 10
    max_interventions: 1
    cost_reduction_target: 0.25
```

## Pass Criteria

Each PoC has specific pass/fail criteria:

### SWE Delivery
- Success rate ≥ 70%
- Median interventions ≤ 1
- Cost reduction ≥ 25%

### RAG Q&A
- Accuracy ≥ 80%
- Hallucination rate ≤ 5%
- Recall@10 ≥ 85%
- P95 latency ≤ 2.5s

### Router Performance
- TTFB P95 ≤ 300ms
- Error ratio ≤ 0.5%
- Cost reduction ≥ 20%

### UPH Security
- Security score ≥ 100%
- Unsigned plugin block rate ≥ 80%
- Cold start P95 ≤ 200ms

### Memory Mesh
- RPO ≤ 1s
- RTO ≤ 60s
- Durability rate ≥ 99%
- Consistency rate ≥ 95%

## Artifacts

Each PoC generates:

```
artifacts/
├── swe_fastapi/
│   ├── results.json
│   ├── metrics.csv
│   └── summary.md
├── rag_qna/
│   ├── results.json
│   ├── metrics.csv
│   └── summary.md
└── report/
    ├── Investor-Pack.json
    ├── Investor-Pack.md
    └── Investor-Pack.pdf
```

## Metrics Collected

### Universal Metrics
- `service_route:latency_seconds:p50|p95`
- `service_route:error_ratio:5m`
- `cost_per_task_usd`
- `blocked_tool_invocations_total`
- `mesh_replay_lag_seconds`

### PoC-Specific Metrics
- SWE: Success rate, interventions, cost per task
- RAG: Accuracy, hallucination rate, recall@10
- Router: TTFB, throughput, error ratio
- UPH: Security score, block rate, cold start time
- Mesh: RPO, RTO, durability, consistency

## Report Generation

The framework generates comprehensive reports:

### Executive Summary
- Overall success rate
- Key performance metrics
- Thesis validation
- Recommendations

### Detailed Results
- Individual PoC results
- Pass/fail criteria
- Key findings
- Performance metrics

### Compliance Summary
- Security controls assessment
- Performance SLO compliance
- Cost efficiency analysis
- Reliability metrics

## Extending the Framework

### Adding New PoCs

1. Create new runner in `runners/`:
```python
class NewPoC(BasePoCRunner):
    async def setup(self) -> bool:
        # Setup logic
        pass
    
    async def execute(self) -> Dict[str, Any]:
        # Test execution
        pass
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        # Validation logic
        pass
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        # Pass criteria
        pass
```

2. Add to Makefile:
```makefile
poc.new_test:
	python3 runners/new_test.py --cfg config.yaml --artifacts artifacts/new_test/ --fail-fast
```

3. Update configuration in `config.yaml`

### Custom Metrics

Add custom metrics to `base_runner.py`:

```python
custom_metric = Counter('custom_metric_total', 'Custom metric description', ['label1', 'label2'])
```

## Troubleshooting

### Common Issues

1. **Services not running**: Ensure all VORTEX services are started with `make up`
2. **Permission errors**: Check file permissions for artifacts directory
3. **Import errors**: Verify Python path includes harness directory
4. **Timeout errors**: Increase timeout values in configuration

### Debug Mode

Run individual PoCs with verbose logging:

```bash
python3 runners/swe_fastapi.py --cfg config.yaml --artifacts artifacts/swe_fastapi/ --fail-fast
```

### Test Framework

Verify framework functionality:

```bash
python3 test_poc_framework.py
```

## Contributing

1. Follow the existing code structure
2. Add comprehensive error handling
3. Include detailed logging
4. Update documentation
5. Add tests for new functionality

## License

Part of the VORTEX AI system. See main project license for details.
