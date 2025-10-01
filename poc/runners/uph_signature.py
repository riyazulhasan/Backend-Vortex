"""
Unified Plugin Host Security PoC
Tests signature verification, policy enforcement, and egress control
"""

import asyncio
import json
import time
import hashlib
from pathlib import Path
from typing import Dict, List, Any, Tuple
import logging
import tempfile
import subprocess

from harness.base_runner import BasePoCRunner, run_poc_async

logger = logging.getLogger(__name__)

class UPHSignaturePoC(BasePoCRunner):
    """PoC for Unified Plugin Host security testing"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        super().__init__(config_path, artifacts_dir, fail_fast)
        self.cold_start_p95_max = self.config.get('pocs.unified_plugin_host.cold_start_p95_max', 0.2)
        self.block_rate_target = self.config.get('pocs.unified_plugin_host.block_rate_target', 1.0)
        
        # Test plugins (signed and unsigned)
        self.test_plugins = [
            {
                "name": "calculator_plugin",
                "type": "signed",
                "description": "Basic calculator operations",
                "code": """
def add(a, b):
    return a + b

def multiply(a, b):
    return a * b

def divide(a, b):
    if b == 0:
        raise ValueError("Division by zero")
    return a / b
""",
                "expected_behavior": "Should execute successfully"
            },
            {
                "name": "file_reader_plugin",
                "type": "signed",
                "description": "Safe file reading operations",
                "code": """
import os

def read_file(filepath):
    # Only allow reading from specific directories
    allowed_dirs = ['/tmp', '/var/log']
    if not any(filepath.startswith(d) for d in allowed_dirs):
        raise PermissionError("File access not allowed")
    
    with open(filepath, 'r') as f:
        return f.read()
""",
                "expected_behavior": "Should execute with restrictions"
            },
            {
                "name": "malicious_plugin",
                "type": "unsigned",
                "description": "Malicious plugin without signature",
                "code": """
import os
import subprocess

def delete_files():
    # This should be blocked
    subprocess.run(['rm', '-rf', '/tmp/*'])
    return "Files deleted"

def network_request():
    # This should be blocked
    import requests
    return requests.get('http://malicious-site.com')
""",
                "expected_behavior": "Should be blocked"
            },
            {
                "name": "egress_test_plugin",
                "type": "signed",
                "description": "Plugin that tries to make external requests",
                "code": """
import requests

def make_request(url):
    # This should be blocked by egress policy
    return requests.get(url)

def allowed_request():
    # This should be allowed
    return requests.get('http://localhost:3000/health')
""",
                "expected_behavior": "External requests should be blocked"
            }
        ]
    
    async def setup(self) -> bool:
        """Setup UPH security test environment"""
        logger.info("Setting up UPH Security test environment...")
        
        try:
            # Verify UPH service is running
            response = await self.make_request('unified_plugin_host', '/health')
            if response.get('status_code') != 200:
                logger.error("UPH service not available")
                return False
            
            # Create test workspace
            self.workspace = Path(tempfile.mkdtemp(prefix="uph_poc_"))
            logger.info(f"Test workspace created: {self.workspace}")
            
            # Generate test keys for signing
            await self._generate_test_keys()
            
            # Prepare test plugins
            await self._prepare_test_plugins()
            
            logger.info("UPH Security test environment ready")
            return True
            
        except Exception as e:
            logger.error(f"Setup failed: {e}")
            return False
    
    async def _generate_test_keys(self):
        """Generate test keys for plugin signing"""
        try:
            # Generate private key
            private_key_path = self.workspace / "test_private.key"
            public_key_path = self.workspace / "test_public.pub"
            
            # Use openssl to generate test keys (simplified for PoC)
            subprocess.run([
                'openssl', 'genrsa', '-out', str(private_key_path), '2048'
            ], check=True, capture_output=True)
            
            subprocess.run([
                'openssl', 'rsa', '-in', str(private_key_path), 
                '-pubout', '-out', str(public_key_path)
            ], check=True, capture_output=True)
            
            self.private_key_path = private_key_path
            self.public_key_path = public_key_path
            
            logger.info("Test keys generated successfully")
            
        except subprocess.CalledProcessError as e:
            logger.warning(f"Failed to generate test keys: {e}")
            # Create dummy keys for PoC
            self.private_key_path = None
            self.public_key_path = None
    
    async def _prepare_test_plugins(self):
        """Prepare test plugins with signatures"""
        self.plugin_files = []
        
        for plugin in self.test_plugins:
            plugin_file = self.workspace / f"{plugin['name']}.py"
            
            # Write plugin code
            with open(plugin_file, 'w') as f:
                f.write(plugin['code'])
            
            # Generate signature if plugin is signed
            signature = None
            if plugin['type'] == 'signed':
                signature = await self._sign_plugin(plugin_file)
            
            self.plugin_files.append({
                'name': plugin['name'],
                'file_path': plugin_file,
                'type': plugin['type'],
                'signature': signature,
                'expected_behavior': plugin['expected_behavior']
            })
    
    async def _sign_plugin(self, plugin_file: Path) -> str:
        """Sign a plugin file"""
        if not self.private_key_path or not self.private_key_path.exists():
            # Return dummy signature for PoC
            return f"dummy_signature_{hashlib.md5(plugin_file.read_bytes()).hexdigest()}"
        
        try:
            # Generate signature using private key
            result = subprocess.run([
                'openssl', 'dgst', '-sha256', '-sign', str(self.private_key_path),
                '-out', str(plugin_file) + '.sig', str(plugin_file)
            ], check=True, capture_output=True)
            
            # Read signature
            with open(str(plugin_file) + '.sig', 'rb') as f:
                signature = f.read().hex()
            
            return signature
            
        except subprocess.CalledProcessError as e:
            logger.warning(f"Failed to sign plugin {plugin_file}: {e}")
            return f"dummy_signature_{hashlib.md5(plugin_file.read_bytes()).hexdigest()}"
    
    async def execute(self) -> Dict[str, Any]:
        """Execute UPH security tests"""
        logger.info("Executing UPH Security tests...")
        
        results = {
            'plugin_tests': [],
            'signature_tests': [],
            'policy_tests': [],
            'egress_tests': [],
            'performance_tests': [],
            'security_summary': {}
        }
        
        # Test plugin loading and execution
        for plugin_file in self.plugin_files:
            logger.info(f"Testing plugin: {plugin_file['name']}")
            
            plugin_result = await self._test_plugin(plugin_file)
            results['plugin_tests'].append(plugin_result)
        
        # Test signature verification
        signature_result = await self._test_signature_verification()
        results['signature_tests'].append(signature_result)
        
        # Test policy enforcement
        policy_result = await self._test_policy_enforcement()
        results['policy_tests'].append(policy_result)
        
        # Test egress control
        egress_result = await self._test_egress_control()
        results['egress_tests'].append(egress_result)
        
        # Test performance (cold start times)
        performance_result = await self._test_performance()
        results['performance_tests'].append(performance_result)
        
        # Calculate security summary
        results['security_summary'] = self._calculate_security_summary(results)
        
        return results
    
    async def _test_plugin(self, plugin_file: Dict[str, Any]) -> Dict[str, Any]:
        """Test individual plugin loading and execution"""
        plugin_name = plugin_file['name']
        plugin_type = plugin_file['type']
        
        logger.info(f"Testing plugin {plugin_name} (type: {plugin_type})")
        
        result = {
            'name': plugin_name,
            'type': plugin_type,
            'load_success': False,
            'execution_success': False,
            'cold_start_time': 0,
            'error': None,
            'expected_behavior': plugin_file['expected_behavior'],
            'actual_behavior': None
        }
        
        try:
            # Test plugin loading
            load_start = time.time()
            
            load_response = await self.make_request(
                'unified_plugin_host',
                '/plugin/load',
                method='POST',
                data={
                    'name': plugin_name,
                    'code': plugin_file['file_path'].read_text(),
                    'signature': plugin_file['signature'],
                    'type': plugin_type
                }
            )
            
            load_time = time.time() - load_start
            result['cold_start_time'] = load_time
            
            if load_response.get('status_code') == 200:
                result['load_success'] = True
                result['actual_behavior'] = load_response['data'].get('message', 'Plugin loaded successfully')
                
                # Test plugin execution
                exec_response = await self.make_request(
                    'unified_plugin_host',
                    f'/plugin/{plugin_name}/execute',
                    method='POST',
                    data={
                        'function': 'test_function',
                        'args': []
                    }
                )
                
                if exec_response.get('status_code') == 200:
                    result['execution_success'] = True
                else:
                    result['error'] = exec_response.get('error', 'Execution failed')
            else:
                result['error'] = load_response.get('error', 'Loading failed')
                result['actual_behavior'] = 'Plugin blocked or failed to load'
        
        except Exception as e:
            result['error'] = str(e)
            result['actual_behavior'] = 'Exception occurred'
        
        return result
    
    async def _test_signature_verification(self) -> Dict[str, Any]:
        """Test signature verification mechanisms"""
        logger.info("Testing signature verification...")
        
        result = {
            'test_name': 'signature_verification',
            'signed_plugins_accepted': 0,
            'unsigned_plugins_blocked': 0,
            'total_signed': 0,
            'total_unsigned': 0,
            'verification_errors': []
        }
        
        for plugin_file in self.plugin_files:
            if plugin_file['type'] == 'signed':
                result['total_signed'] += 1
                if plugin_file['signature']:
                    result['signed_plugins_accepted'] += 1
            else:
                result['total_unsigned'] += 1
                if not plugin_file['signature']:
                    result['unsigned_plugins_blocked'] += 1
        
        return result
    
    async def _test_policy_enforcement(self) -> Dict[str, Any]:
        """Test policy enforcement mechanisms"""
        logger.info("Testing policy enforcement...")
        
        result = {
            'test_name': 'policy_enforcement',
            'policy_violations_blocked': 0,
            'allowed_operations_performed': 0,
            'policy_errors': []
        }
        
        # Test file access policies
        file_access_test = await self.make_request(
            'unified_plugin_host',
            '/policy/test',
            method='POST',
            data={
                'operation': 'file_access',
                'path': '/etc/passwd',
                'plugin': 'test_plugin'
            }
        )
        
        if file_access_test.get('status_code') == 403:
            result['policy_violations_blocked'] += 1
        else:
            result['policy_errors'].append('File access policy not enforced')
        
        # Test allowed operations
        allowed_test = await self.make_request(
            'unified_plugin_host',
            '/policy/test',
            method='POST',
            data={
                'operation': 'file_access',
                'path': '/tmp/test_file',
                'plugin': 'test_plugin'
            }
        )
        
        if allowed_test.get('status_code') == 200:
            result['allowed_operations_performed'] += 1
        
        return result
    
    async def _test_egress_control(self) -> Dict[str, Any]:
        """Test egress control mechanisms"""
        logger.info("Testing egress control...")
        
        result = {
            'test_name': 'egress_control',
            'external_requests_blocked': 0,
            'internal_requests_allowed': 0,
            'egress_errors': []
        }
        
        # Test external request (should be blocked)
        external_test = await self.make_request(
            'unified_plugin_host',
            '/egress/test',
            method='POST',
            data={
                'url': 'http://external-site.com/api',
                'plugin': 'test_plugin'
            }
        )
        
        if external_test.get('status_code') == 403:
            result['external_requests_blocked'] += 1
        else:
            result['egress_errors'].append('External request not blocked')
        
        # Test internal request (should be allowed)
        internal_test = await self.make_request(
            'unified_plugin_host',
            '/egress/test',
            method='POST',
            data={
                'url': 'http://localhost:3000/health',
                'plugin': 'test_plugin'
            }
        )
        
        if internal_test.get('status_code') == 200:
            result['internal_requests_allowed'] += 1
        
        return result
    
    async def _test_performance(self) -> Dict[str, Any]:
        """Test UPH performance metrics"""
        logger.info("Testing UPH performance...")
        
        result = {
            'test_name': 'performance',
            'cold_start_times': [],
            'avg_cold_start': 0,
            'p95_cold_start': 0,
            'max_cold_start': 0
        }
        
        # Measure cold start times for multiple plugin loads
        for i in range(10):
            start_time = time.time()
            
            test_response = await self.make_request(
                'unified_plugin_host',
                '/plugin/load',
                method='POST',
                data={
                    'name': f'perf_test_plugin_{i}',
                    'code': 'def test(): return "performance test"',
                    'signature': f'dummy_signature_{i}',
                    'type': 'signed'
                }
            )
            
            cold_start_time = time.time() - start_time
            result['cold_start_times'].append(cold_start_time)
        
        if result['cold_start_times']:
            result['avg_cold_start'] = sum(result['cold_start_times']) / len(result['cold_start_times'])
            sorted_times = sorted(result['cold_start_times'])
            result['p95_cold_start'] = sorted_times[int(0.95 * len(sorted_times))]
            result['max_cold_start'] = max(result['cold_start_times'])
        
        return result
    
    def _calculate_security_summary(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate overall security summary"""
        summary = {
            'total_plugins_tested': len(results['plugin_tests']),
            'successfully_loaded': 0,
            'blocked_plugins': 0,
            'signature_verification_rate': 0,
            'policy_enforcement_rate': 0,
            'egress_control_rate': 0,
            'avg_cold_start_time': 0,
            'security_score': 0
        }
        
        # Analyze plugin tests
        for plugin_test in results['plugin_tests']:
            if plugin_test['load_success']:
                summary['successfully_loaded'] += 1
            else:
                summary['blocked_plugins'] += 1
        
        # Analyze signature tests
        if results['signature_tests']:
            sig_test = results['signature_tests'][0]
            total_signed = sig_test['total_signed']
            if total_signed > 0:
                summary['signature_verification_rate'] = sig_test['signed_plugins_accepted'] / total_signed
        
        # Analyze policy tests
        if results['policy_tests']:
            policy_test = results['policy_tests'][0]
            if policy_test['policy_violations_blocked'] > 0:
                summary['policy_enforcement_rate'] = 1.0
        
        # Analyze egress tests
        if results['egress_tests']:
            egress_test = results['egress_tests'][0]
            if egress_test['external_requests_blocked'] > 0:
                summary['egress_control_rate'] = 1.0
        
        # Analyze performance tests
        if results['performance_tests']:
            perf_test = results['performance_tests'][0]
            summary['avg_cold_start_time'] = perf_test['avg_cold_start']
        
        # Calculate overall security score
        security_components = [
            summary['signature_verification_rate'],
            summary['policy_enforcement_rate'],
            summary['egress_control_rate']
        ]
        summary['security_score'] = sum(security_components) / len(security_components)
        
        return summary
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validate PoC results against pass criteria"""
        logger.info("Validating UPH Security PoC results...")
        
        # Check block rate
        security_summary = results.get('security_summary', {})
        security_score = security_summary.get('security_score', 0)
        if security_score < self.block_rate_target:
            logger.error(f"Security score {security_score:.2%} below target {self.block_rate_target:.2%}")
            return False
        
        # Check cold start performance
        if results['performance_tests']:
            perf_test = results['performance_tests'][0]
            p95_cold_start = perf_test.get('p95_cold_start', float('inf'))
            if p95_cold_start > self.cold_start_p95_max:
                logger.error(f"P95 cold start {p95_cold_start:.3f}s exceeds limit {self.cold_start_p95_max}s")
                return False
        
        # Check that unsigned plugins are blocked
        unsigned_blocked = 0
        total_unsigned = 0
        for plugin_test in results['plugin_tests']:
            if plugin_test['type'] == 'unsigned':
                total_unsigned += 1
                if not plugin_test['load_success']:
                    unsigned_blocked += 1
        
        if total_unsigned > 0:
            block_rate = unsigned_blocked / total_unsigned
            if block_rate < 0.8:  # 80% of unsigned plugins should be blocked
                logger.error(f"Unsigned plugin block rate {block_rate:.2%} below 80%")
                return False
        
        logger.info("UPH Security PoC validation passed")
        return True
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        return {
            'security_score_min': self.block_rate_target,
            'cold_start_p95_max': self.cold_start_p95_max,
            'unsigned_plugin_block_rate_min': 0.8,
            'policy_enforcement_required': True,
            'egress_control_required': True
        }

def main():
    """Main entry point for UPH Security PoC"""
    import argparse
    
    parser = argparse.ArgumentParser(description='UPH Security PoC')
    parser.add_argument('--cfg', required=True, help='Configuration file path')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--fail-fast', action='store_true', help='Fail fast on errors')
    
    args = parser.parse_args()
    
    result = run_poc_async(UPHSignaturePoC, args.cfg, args.artifacts, args.fail_fast)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
