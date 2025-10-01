# VORTEX PoC Quick Start Guide

## 🚀 How to Use the POCs

### 1. Setup (One-time)
```bash
cd Backend-Vortex/poc
make init    # Install dependencies
make up      # Start VORTEX services
```

### 2. Run Tests
```bash
# Run core PoCs (recommended)
make poc.core

# Run all PoCs
make poc.all

# Run specific PoC
make poc.swe.fastapi
make poc.rag.qna
make poc.router.latency
```

### 3. Generate Report
```bash
make report  # Creates investor pack PDF
```

## 📊 What You'll Get

### Response Format
Each PoC returns JSON with:
```json
{
  "poc_name": "SWEFastAPIPoC",
  "status": "passed|failed|error",
  "duration": 45.2,
  "results": {
    "success_rate": 0.85,
    "total_interventions": 2,
    "cost_savings": 0.30
  },
  "pass_criteria": {
    "success_rate_min": 0.70,
    "max_interventions": 1
  }
}
```

### Artifacts Generated
```
artifacts/
├── swe_fastapi/
│   ├── results.json      # Detailed results
│   ├── metrics.csv       # Performance data
│   └── summary.md        # Human-readable summary
├── rag_qna/
│   ├── results.json
│   └── summary.md
└── report/
    ├── Investor-Pack.pdf # Executive report
    └── Investor-Pack.json
```

## 🎯 PoC Categories & Expected Responses

### 1. **Agentic Software Delivery** (`poc.swe.fastapi`)
**What it tests:** AI agents writing real code
**Expected response:**
- ✅ **PASS**: 70%+ success rate, ≤1 human intervention
- ❌ **FAIL**: Low success rate or too many interventions

### 2. **Big-Code Q&A** (`poc.rag.qna`)
**What it tests:** RAG answering questions about large codebases
**Expected response:**
- ✅ **PASS**: 80%+ accuracy, ≤5% hallucinations
- ❌ **FAIL**: Low accuracy or high hallucination rate

### 3. **Router Performance** (`poc.router.latency`)
**What it tests:** API routing speed and cost
**Expected response:**
- ✅ **PASS**: <300ms response time, 20%+ cost savings
- ❌ **FAIL**: Slow responses or high costs

### 4. **Security Testing** (`poc.uph.signature`)
**What it tests:** Plugin security and sandboxing
**Expected response:**
- ✅ **PASS**: 100% unsigned plugins blocked
- ❌ **FAIL**: Security vulnerabilities found

### 5. **Memory Mesh** (`poc.mesh.failover`)
**What it tests:** System reliability and failover
**Expected response:**
- ✅ **PASS**: <1s recovery time, no data loss
- ❌ **FAIL**: Slow recovery or data loss

## 📈 Sample Output

### Successful PoC Run
```
🧪 Testing VORTEX PoC Framework
==================================================
Config path: /home/user/VORTEX/Backend-Vortex/poc/config.yaml
Artifacts dir: /home/user/VORTEX/Backend-Vortex/poc/test_artifacts

📊 Test Results:
===============
Status: passed
Duration: 12.34s
Results: {"test_value": 42, "test_string": "Hello, PoC Framework!"}

🎉 PoC Framework test PASSED!
```

### Failed PoC Run
```
❌ PoC Framework test FAILED!
Error: Service not available
Status: error
Duration: 5.67s
```

## 🔧 Troubleshooting

### Common Issues
1. **Services not running**: Run `make up` first
2. **Permission errors**: Check file permissions
3. **Import errors**: Run `make init` to install dependencies

### Debug Mode
```bash
python3 test_poc_framework.py  # Test framework itself
python3 runners/swe_fastapi.py --cfg config.yaml --artifacts artifacts/swe_fastapi/ --fail-fast
```

## 📋 Quick Commands Reference

| Command | Purpose | Expected Time |
|---------|---------|---------------|
| `make init` | Setup | 2-3 minutes |
| `make poc.core` | Core tests | 10-15 minutes |
| `make poc.all` | All tests | 30-45 minutes |
| `make report` | Generate report | 1-2 minutes |

## 🎯 Success Criteria

### Overall Success
- **80%+ PoCs pass** = System ready for production
- **60-79% PoCs pass** = Needs improvements
- **<60% PoCs pass** = Major issues, not ready

### Individual PoC Success
Each PoC has specific criteria (see `get_pass_criteria()` in each runner)

## 📞 Support

- **Issues**: Check logs in `artifacts/*/results.json`
- **Debug**: Use `--fail-fast` flag for detailed error info
- **Help**: Run `make help` for all available commands

---

**💡 Tip**: Start with `make poc.core` to test the most important functionality first!
