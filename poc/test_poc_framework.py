#!/usr/bin/env python3
"""
Test script for PoC framework
Verifies that the PoC harness is working correctly
"""

import sys
import os
import asyncio
from pathlib import Path

# Add the harness directory to Python path
sys.path.insert(0, str(Path(__file__).parent / 'harness'))

from base_runner import BasePoCRunner, run_poc_async

class TestPoC(BasePoCRunner):
    """Simple test PoC to verify framework functionality"""
    
    async def setup(self) -> bool:
        """Setup test environment"""
        print("Setting up test PoC...")
        return True
    
    async def execute(self) -> dict:
        """Execute test"""
        print("Executing test PoC...")
        
        # Simulate some work
        await asyncio.sleep(1)
        
        # Test making a request (this will fail in test environment, but that's OK)
        try:
            response = await self.make_request('test', '/health')
            print(f"Test request response: {response}")
        except Exception as e:
            print(f"Test request failed (expected): {e}")
        
        return {
            'test_value': 42,
            'test_string': 'Hello, PoC Framework!',
            'test_list': [1, 2, 3, 4, 5]
        }
    
    async def validate(self, results: dict) -> bool:
        """Validate test results"""
        print("Validating test PoC...")
        
        # Simple validation
        if results.get('test_value') == 42:
            print("✅ Test validation passed")
            return True
        else:
            print("❌ Test validation failed")
            return False
    
    def get_pass_criteria(self) -> dict:
        """Get pass criteria"""
        return {
            'test_value': 42,
            'test_string_required': True
        }

async def main():
    """Main test function"""
    print("🧪 Testing VORTEX PoC Framework")
    print("=" * 50)
    
    # Create test artifacts directory
    artifacts_dir = Path(__file__).parent / 'test_artifacts'
    artifacts_dir.mkdir(exist_ok=True)
    
    # Create test config
    config_path = Path(__file__).parent / 'config.yaml'
    
    print(f"Config path: {config_path}")
    print(f"Artifacts dir: {artifacts_dir}")
    print()
    
    # Run test PoC
    try:
        result = await run_poc_async(TestPoC, str(config_path), str(artifacts_dir), fail_fast=False)
        
        print("\n📊 Test Results:")
        print("=" * 30)
        print(f"Status: {result['status']}")
        print(f"Duration: {result['duration']:.2f}s")
        print(f"Results: {result['results']}")
        
        if result['status'] == 'passed':
            print("\n🎉 PoC Framework test PASSED!")
            return 0
        else:
            print("\n❌ PoC Framework test FAILED!")
            return 1
            
    except Exception as e:
        print(f"\n💥 PoC Framework test ERROR: {e}")
        return 1

if __name__ == "__main__":
    exit_code = asyncio.run(main())
    sys.exit(exit_code)
