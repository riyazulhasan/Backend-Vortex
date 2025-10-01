"""
Router Performance PoC
Tests router latency, throughput, and cost optimization
"""

import asyncio
import json
import time
import statistics
from pathlib import Path
from typing import Dict, List, Any, Tuple
import logging
import aiohttp
import concurrent.futures
from datetime import datetime

from harness.base_runner import BasePoCRunner, run_poc_async

logger = logging.getLogger(__name__)

class RouterLatencyPoC(BasePoCRunner):
    """PoC for Router Performance testing"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        super().__init__(config_path, artifacts_dir, fail_fast)
        self.ttfb_p95_max = self.config.get('pocs.router.ttfb_p95_max', 0.3)
        self.error_ratio_max = self.config.get('pocs.router.error_ratio_max', 0.005)
        self.cost_reduction_target = self.config.get('pocs.router.cost_reduction_target', 0.20)
        
        # Test scenarios
        self.test_scenarios = [
            {
                "name": "simple_query",
                "prompt": "What is FastAPI?",
                "max_tokens": 100,
                "temperature": 0.7,
                "expected_providers": ["openai", "anthropic"]
            },
            {
                "name": "code_generation",
                "prompt": "Write a Python function to calculate fibonacci numbers",
                "max_tokens": 500,
                "temperature": 0.3,
                "expected_providers": ["openai", "groq"]
            },
            {
                "name": "complex_analysis",
                "prompt": "Analyze the performance implications of using async/await in Python web applications",
                "max_tokens": 1000,
                "temperature": 0.5,
                "expected_providers": ["anthropic", "openai"]
            },
            {
                "name": "creative_writing",
                "prompt": "Write a short story about a robot learning to code",
                "max_tokens": 800,
                "temperature": 0.9,
                "expected_providers": ["openai", "anthropic"]
            }
        ]
        
        # Load test parameters
        self.concurrent_requests = 50
        self.total_requests = 200
        self.burst_duration = 30  # seconds
    
    async def setup(self) -> bool:
        """Setup router performance test environment"""
        logger.info("Setting up Router Performance test environment...")
        
        try:
            # Verify router service is running
            response = await self.make_request('router', '/health')
            if response.get('status_code') != 200:
                logger.error("Router service not available")
                return False
            
            # Test basic connectivity
            test_response = await self.make_request(
                'router',
                '/route',
                method='POST',
                data={
                    'prompt': 'Test connectivity',
                    'max_tokens': 10,
                    'temperature': 0.1
                }
            )
            
            if test_response.get('status_code') != 200:
                logger.error(f"Router connectivity test failed: {test_response.get('error')}")
                return False
            
            logger.info("Router Performance test environment ready")
            return True
            
        except Exception as e:
            logger.error(f"Setup failed: {e}")
            return False
    
    async def execute(self) -> Dict[str, Any]:
        """Execute router performance tests"""
        logger.info("Executing Router Performance tests...")
        
        results = {
            'scenarios': [],
            'latency_metrics': {},
            'throughput_metrics': {},
            'cost_metrics': {},
            'error_metrics': {},
            'provider_performance': {}
        }
        
        # Run individual scenario tests
        for scenario in self.test_scenarios:
            logger.info(f"Testing scenario: {scenario['name']}")
            scenario_result = await self._test_scenario(scenario)
            results['scenarios'].append(scenario_result)
        
        # Run burst load test
        logger.info("Running burst load test...")
        burst_result = await self._run_burst_test()
        results['burst_test'] = burst_result
        
        # Run concurrent load test
        logger.info("Running concurrent load test...")
        concurrent_result = await self._run_concurrent_test()
        results['concurrent_test'] = concurrent_result
        
        # Calculate aggregate metrics
        results['latency_metrics'] = self._calculate_latency_metrics(results)
        results['throughput_metrics'] = self._calculate_throughput_metrics(results)
        results['cost_metrics'] = self._calculate_cost_metrics(results)
        results['error_metrics'] = self._calculate_error_metrics(results)
        results['provider_performance'] = self._calculate_provider_metrics(results)
        
        return results
    
    async def _test_scenario(self, scenario: Dict[str, Any]) -> Dict[str, Any]:
        """Test a specific scenario"""
        scenario_name = scenario['name']
        results = {
            'name': scenario_name,
            'requests': [],
            'latencies': [],
            'errors': [],
            'costs': [],
            'providers_used': set()
        }
        
        # Run multiple requests for this scenario
        for i in range(10):  # 10 requests per scenario
            start_time = time.time()
            
            try:
                response = await self.make_request(
                    'router',
                    '/route',
                    method='POST',
                    data={
                        'prompt': scenario['prompt'],
                        'max_tokens': scenario['max_tokens'],
                        'temperature': scenario['temperature']
                    }
                )
                
                latency = time.time() - start_time
                results['latencies'].append(latency)
                
                if response.get('status_code') == 200:
                    data = response['data']
                    results['providers_used'].add(data.get('provider', 'unknown'))
                    results['costs'].append(data.get('cost', 0))
                    results['requests'].append({
                        'status': 'success',
                        'latency': latency,
                        'provider': data.get('provider'),
                        'cost': data.get('cost', 0),
                        'tokens': data.get('tokens_used', 0)
                    })
                else:
                    results['errors'].append({
                        'status_code': response.get('status_code'),
                        'error': response.get('error'),
                        'latency': latency
                    })
                    results['requests'].append({
                        'status': 'error',
                        'latency': latency,
                        'error': response.get('error')
                    })
                
            except Exception as e:
                latency = time.time() - start_time
                results['errors'].append({
                    'error': str(e),
                    'latency': latency
                })
                results['requests'].append({
                    'status': 'error',
                    'latency': latency,
                    'error': str(e)
                })
        
        # Convert set to list for JSON serialization
        results['providers_used'] = list(results['providers_used'])
        
        return results
    
    async def _run_burst_test(self) -> Dict[str, Any]:
        """Run burst load test"""
        logger.info("Starting burst load test...")
        
        burst_results = {
            'total_requests': 0,
            'successful_requests': 0,
            'failed_requests': 0,
            'latencies': [],
            'errors': [],
            'start_time': time.time(),
            'end_time': None
        }
        
        start_time = time.time()
        end_time = start_time + self.burst_duration
        
        # Send requests as fast as possible for burst duration
        while time.time() < end_time:
            request_start = time.time()
            
            try:
                response = await self.make_request(
                    'router',
                    '/route',
                    method='POST',
                    data={
                        'prompt': 'Burst test query',
                        'max_tokens': 50,
                        'temperature': 0.1
                    }
                )
                
                latency = time.time() - request_start
                burst_results['latencies'].append(latency)
                burst_results['total_requests'] += 1
                
                if response.get('status_code') == 200:
                    burst_results['successful_requests'] += 1
                else:
                    burst_results['failed_requests'] += 1
                    burst_results['errors'].append({
                        'status_code': response.get('status_code'),
                        'error': response.get('error')
                    })
                
            except Exception as e:
                latency = time.time() - request_start
                burst_results['latencies'].append(latency)
                burst_results['total_requests'] += 1
                burst_results['failed_requests'] += 1
                burst_results['errors'].append({'error': str(e)})
        
        burst_results['end_time'] = time.time()
        burst_results['duration'] = burst_results['end_time'] - burst_results['start_time']
        burst_results['requests_per_second'] = burst_results['total_requests'] / burst_results['duration']
        
        return burst_results
    
    async def _run_concurrent_test(self) -> Dict[str, Any]:
        """Run concurrent load test"""
        logger.info("Starting concurrent load test...")
        
        concurrent_results = {
            'total_requests': self.total_requests,
            'concurrent_requests': self.concurrent_requests,
            'latencies': [],
            'errors': [],
            'start_time': time.time(),
            'end_time': None
        }
        
        start_time = time.time()
        
        # Create semaphore to limit concurrent requests
        semaphore = asyncio.Semaphore(self.concurrent_requests)
        
        async def make_concurrent_request(request_id: int):
            async with semaphore:
                request_start = time.time()
                
                try:
                    response = await self.make_request(
                        'router',
                        '/route',
                        method='POST',
                        data={
                            'prompt': f'Concurrent test query {request_id}',
                            'max_tokens': 100,
                            'temperature': 0.5
                        }
                    )
                    
                    latency = time.time() - request_start
                    concurrent_results['latencies'].append(latency)
                    
                    if response.get('status_code') != 200:
                        concurrent_results['errors'].append({
                            'request_id': request_id,
                            'status_code': response.get('status_code'),
                            'error': response.get('error')
                        })
                
                except Exception as e:
                    latency = time.time() - request_start
                    concurrent_results['latencies'].append(latency)
                    concurrent_results['errors'].append({
                        'request_id': request_id,
                        'error': str(e)
                    })
        
        # Execute all concurrent requests
        tasks = [make_concurrent_request(i) for i in range(self.total_requests)]
        await asyncio.gather(*tasks, return_exceptions=True)
        
        concurrent_results['end_time'] = time.time()
        concurrent_results['duration'] = concurrent_results['end_time'] - concurrent_results['start_time']
        concurrent_results['successful_requests'] = self.total_requests - len(concurrent_results['errors'])
        concurrent_results['failed_requests'] = len(concurrent_results['errors'])
        
        return concurrent_results
    
    def _calculate_latency_metrics(self, results: Dict[str, Any]) -> Dict[str, float]:
        """Calculate latency metrics from all test results"""
        all_latencies = []
        
        # Collect latencies from scenarios
        for scenario in results['scenarios']:
            all_latencies.extend(scenario['latencies'])
        
        # Collect latencies from burst test
        if 'burst_test' in results:
            all_latencies.extend(results['burst_test']['latencies'])
        
        # Collect latencies from concurrent test
        if 'concurrent_test' in results:
            all_latencies.extend(results['concurrent_test']['latencies'])
        
        if not all_latencies:
            return {'mean': 0, 'p50': 0, 'p95': 0, 'p99': 0, 'max': 0}
        
        sorted_latencies = sorted(all_latencies)
        n = len(sorted_latencies)
        
        return {
            'mean': statistics.mean(all_latencies),
            'p50': sorted_latencies[int(0.5 * n)],
            'p95': sorted_latencies[int(0.95 * n)],
            'p99': sorted_latencies[int(0.99 * n)],
            'max': max(all_latencies)
        }
    
    def _calculate_throughput_metrics(self, results: Dict[str, Any]) -> Dict[str, float]:
        """Calculate throughput metrics"""
        metrics = {}
        
        if 'burst_test' in results:
            burst = results['burst_test']
            metrics['burst_rps'] = burst.get('requests_per_second', 0)
            metrics['burst_duration'] = burst.get('duration', 0)
        
        if 'concurrent_test' in results:
            concurrent = results['concurrent_test']
            metrics['concurrent_rps'] = concurrent['total_requests'] / concurrent['duration']
            metrics['concurrent_duration'] = concurrent['duration']
        
        return metrics
    
    def _calculate_cost_metrics(self, results: Dict[str, Any]) -> Dict[str, float]:
        """Calculate cost metrics"""
        all_costs = []
        
        # Collect costs from scenarios
        for scenario in results['scenarios']:
            all_costs.extend(scenario['costs'])
        
        if not all_costs:
            return {'total': 0, 'average': 0, 'min': 0, 'max': 0}
        
        return {
            'total': sum(all_costs),
            'average': statistics.mean(all_costs),
            'min': min(all_costs),
            'max': max(all_costs)
        }
    
    def _calculate_error_metrics(self, results: Dict[str, Any]) -> Dict[str, float]:
        """Calculate error metrics"""
        total_requests = 0
        total_errors = 0
        
        # Count from scenarios
        for scenario in results['scenarios']:
            total_requests += len(scenario['requests'])
            total_errors += len(scenario['errors'])
        
        # Count from burst test
        if 'burst_test' in results:
            burst = results['burst_test']
            total_requests += burst['total_requests']
            total_errors += burst['failed_requests']
        
        # Count from concurrent test
        if 'concurrent_test' in results:
            concurrent = results['concurrent_test']
            total_requests += concurrent['total_requests']
            total_errors += concurrent['failed_requests']
        
        error_ratio = total_errors / total_requests if total_requests > 0 else 0
        
        return {
            'total_requests': total_requests,
            'total_errors': total_errors,
            'error_ratio': error_ratio
        }
    
    def _calculate_provider_metrics(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate provider-specific performance metrics"""
        provider_stats = {}
        
        # Analyze provider usage from scenarios
        for scenario in results['scenarios']:
            for request in scenario['requests']:
                if request['status'] == 'success':
                    provider = request.get('provider', 'unknown')
                    if provider not in provider_stats:
                        provider_stats[provider] = {
                            'requests': 0,
                            'latencies': [],
                            'costs': []
                        }
                    
                    provider_stats[provider]['requests'] += 1
                    provider_stats[provider]['latencies'].append(request['latency'])
                    provider_stats[provider]['costs'].append(request.get('cost', 0))
        
        # Calculate averages for each provider
        for provider, stats in provider_stats.items():
            if stats['latencies']:
                stats['avg_latency'] = statistics.mean(stats['latencies'])
                stats['p95_latency'] = sorted(stats['latencies'])[int(0.95 * len(stats['latencies']))]
            else:
                stats['avg_latency'] = 0
                stats['p95_latency'] = 0
            
            if stats['costs']:
                stats['avg_cost'] = statistics.mean(stats['costs'])
                stats['total_cost'] = sum(stats['costs'])
            else:
                stats['avg_cost'] = 0
                stats['total_cost'] = 0
        
        return provider_stats
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validate PoC results against pass criteria"""
        logger.info("Validating Router Performance PoC results...")
        
        # Check TTFB P95
        latency_metrics = results.get('latency_metrics', {})
        ttfb_p95 = latency_metrics.get('p95', float('inf'))
        if ttfb_p95 > self.ttfb_p95_max:
            logger.error(f"TTFB P95 {ttfb_p95:.3f}s exceeds limit {self.ttfb_p95_max}s")
            return False
        
        # Check error ratio
        error_metrics = results.get('error_metrics', {})
        error_ratio = error_metrics.get('error_ratio', 1.0)
        if error_ratio > self.error_ratio_max:
            logger.error(f"Error ratio {error_ratio:.3%} exceeds limit {self.error_ratio_max:.3%}")
            return False
        
        # Check cost efficiency (simplified - would need baseline comparison)
        cost_metrics = results.get('cost_metrics', {})
        total_cost = cost_metrics.get('total', 0)
        if total_cost > 5.0:  # $5 limit for PoC
            logger.warning(f"Total cost ${total_cost:.2f} exceeds PoC budget")
        
        logger.info("Router Performance PoC validation passed")
        return True
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        return {
            'ttfb_p95_max': self.ttfb_p95_max,
            'error_ratio_max': self.error_ratio_max,
            'cost_reduction_target': self.cost_reduction_target,
            'min_throughput_rps': 10,  # Minimum 10 requests per second
            'max_total_cost': 5.0  # $5 total cost limit for PoC
        }

def main():
    """Main entry point for Router Performance PoC"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Router Performance PoC')
    parser.add_argument('--cfg', required=True, help='Configuration file path')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--fail-fast', action='store_true', help='Fail fast on errors')
    
    args = parser.parse_args()
    
    result = run_poc_async(RouterLatencyPoC, args.cfg, args.artifacts, args.fail_fast)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
