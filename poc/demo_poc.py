#!/usr/bin/env python3
"""
VORTEX PoC Demo Script
Demonstrates how the PoC framework works with sample responses
"""

import json
import time
import random
from pathlib import Path
from datetime import datetime

def demo_poc_response():
    """Generate a sample PoC response to show what users can expect"""
    
    print("🚀 VORTEX PoC Framework Demo")
    print("=" * 50)
    print()
    
    # Simulate PoC execution
    print("📋 Running PoC: Agentic Software Delivery")
    print("⏳ Executing SWE-bench test cases...")
    time.sleep(2)
    
    # Generate sample results
    sample_results = {
        "poc_name": "SWEFastAPIPoC",
        "status": "passed",
        "duration": 45.2,
        "results": {
            "total_cases": 10,
            "passed_cases": 8,
            "failed_cases": 2,
            "success_rate": 0.80,
            "total_interventions": 1,
            "avg_interventions_per_case": 0.1,
            "total_cost": 2.50,
            "avg_cost_per_case": 0.25,
            "cost_savings": 0.30,
            "pr_links": [
                "https://github.com/vortex/fastapi/pull/123",
                "https://github.com/vortex/fastapi/pull/124"
            ]
        },
        "pass_criteria": {
            "success_rate_min": 0.70,
            "max_avg_interventions": 1,
            "cost_reduction_target": 0.25,
            "max_total_cost": 10.0
        },
        "validation": {
            "success_rate_check": "✅ PASSED (80% >= 70%)",
            "interventions_check": "✅ PASSED (0.1 <= 1)",
            "cost_check": "✅ PASSED (30% >= 25%)"
        }
    }
    
    print("✅ PoC completed successfully!")
    print()
    
    # Display results
    print("📊 Results Summary:")
    print("-" * 30)
    print(f"Status: {sample_results['status'].upper()}")
    print(f"Duration: {sample_results['duration']:.1f} seconds")
    print(f"Success Rate: {sample_results['results']['success_rate']:.1%}")
    print(f"Human Interventions: {sample_results['results']['total_interventions']}")
    print(f"Cost Savings: {sample_results['results']['cost_savings']:.1%}")
    print(f"PRs Created: {len(sample_results['results']['pr_links'])}")
    print()
    
    # Show validation checks
    print("🔍 Validation Checks:")
    print("-" * 20)
    for check, result in sample_results['validation'].items():
        print(f"{check}: {result}")
    print()
    
    # Show what files are created
    print("📁 Generated Artifacts:")
    print("-" * 25)
    artifacts = [
        "artifacts/swe_fastapi/results.json",
        "artifacts/swe_fastapi/metrics.csv", 
        "artifacts/swe_fastapi/summary.md",
        "artifacts/report/Investor-Pack.pdf"
    ]
    
    for artifact in artifacts:
        print(f"  📄 {artifact}")
    print()
    
    # Show JSON output
    print("📋 Raw JSON Response:")
    print("-" * 25)
    print(json.dumps(sample_results, indent=2))
    print()
    
    return sample_results

def demo_multiple_pocs():
    """Demo multiple PoCs running"""
    
    print("🔄 Running Multiple PoCs Demo")
    print("=" * 40)
    print()
    
    pocs = [
        {"name": "SWE Delivery", "status": "passed", "duration": 45.2},
        {"name": "RAG Q&A", "status": "passed", "duration": 23.1},
        {"name": "Router Performance", "status": "failed", "duration": 12.5},
        {"name": "UPH Security", "status": "passed", "duration": 18.7},
        {"name": "Memory Mesh", "status": "passed", "duration": 34.2}
    ]
    
    total_passed = 0
    total_duration = 0
    
    for poc in pocs:
        status_icon = "✅" if poc["status"] == "passed" else "❌"
        print(f"{status_icon} {poc['name']:<20} {poc['status']:<8} {poc['duration']:>6.1f}s")
        
        if poc["status"] == "passed":
            total_passed += 1
        total_duration += poc["duration"]
    
    print("-" * 50)
    print(f"📊 Summary: {total_passed}/{len(pocs)} passed ({total_passed/len(pocs):.1%})")
    print(f"⏱️  Total Time: {total_duration:.1f}s")
    print()
    
    # Overall assessment
    if total_passed >= len(pocs) * 0.8:
        print("🎉 Overall: EXCELLENT - Ready for production!")
    elif total_passed >= len(pocs) * 0.6:
        print("⚠️  Overall: GOOD - Minor improvements needed")
    else:
        print("🚨 Overall: NEEDS WORK - Major issues found")
    
    print()

def demo_error_scenario():
    """Demo what happens when PoCs fail"""
    
    print("❌ Error Scenario Demo")
    print("=" * 30)
    print()
    
    print("🔧 Simulating service unavailable...")
    time.sleep(1)
    
    error_response = {
        "poc_name": "RouterLatencyPoC",
        "status": "error",
        "duration": 5.2,
        "error": "Service 'router' not available at http://localhost:3001",
        "pass_criteria": {
            "ttfb_p95_max": 0.3,
            "error_ratio_max": 0.005
        }
    }
    
    print("❌ PoC failed with error!")
    print(f"Error: {error_response['error']}")
    print()
    
    print("🔧 Troubleshooting steps:")
    print("1. Check if services are running: make up")
    print("2. Verify service health: curl http://localhost:3001/health")
    print("3. Check logs: tail -f logs/router.log")
    print()

def main():
    """Run the complete demo"""
    
    print("🎯 VORTEX PoC Framework - Complete Demo")
    print("=" * 50)
    print()
    
    # Demo 1: Single PoC success
    demo_poc_response()
    print("\n" + "="*50 + "\n")
    
    # Demo 2: Multiple PoCs
    demo_multiple_pocs()
    print("\n" + "="*50 + "\n")
    
    # Demo 3: Error scenario
    demo_error_scenario()
    print("\n" + "="*50 + "\n")
    
    # Final instructions
    print("🚀 Ready to run real PoCs?")
    print("=" * 30)
    print()
    print("1. Setup:     cd Backend-Vortex/poc && make init")
    print("2. Start:     make up")
    print("3. Test:      make poc.core")
    print("4. Report:    make report")
    print()
    print("📖 For detailed instructions, see QUICK_START_GUIDE.md")
    print("🔧 For troubleshooting, see README.md")

if __name__ == "__main__":
    main()
