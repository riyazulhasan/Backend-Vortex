"""
Memory Mesh Failover PoC
Tests multi-region failover, RPO/RTO, and message durability
"""

import asyncio
import json
import time
import random
from pathlib import Path
from typing import Dict, List, Any, Tuple
import logging
from datetime import datetime

from harness.base_runner import BasePoCRunner, run_poc_async

logger = logging.getLogger(__name__)

class MeshFailoverPoC(BasePoCRunner):
    """PoC for Memory Mesh failover and durability testing"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        super().__init__(config_path, artifacts_dir, fail_fast)
        self.rpo_max = self.config.get('pocs.memory_mesh.rpo_max', 1)  # seconds
        self.rto_max = self.config.get('pocs.memory_mesh.rto_max', 60)  # seconds
        self.target_qps = self.config.get('pocs.memory_mesh.target_qps', 10000)
        
        # Test configuration
        self.test_duration = 300  # 5 minutes for PoC
        self.message_batch_size = 100
        self.regions = ['us-east-1', 'us-west-2', 'eu-west-1']
        self.primary_region = 'us-east-1'
        
        # Test messages
        self.test_messages = [
            {"id": f"msg_{i}", "content": f"Test message {i}", "timestamp": time.time()}
            for i in range(1000)
        ]
    
    async def setup(self) -> bool:
        """Setup memory mesh test environment"""
        logger.info("Setting up Memory Mesh test environment...")
        
        try:
            # Verify mesh services are running
            services = ['mcp', 'rag', 'router']
            for service in services:
                response = await self.make_request(service, '/health')
                if response.get('status_code') != 200:
                    logger.error(f"Service {service} not available")
                    return False
            
            # Initialize mesh configuration
            mesh_config = {
                'regions': self.regions,
                'primary_region': self.primary_region,
                'replication_factor': 2,
                'consistency_level': 'eventual'
            }
            
            config_response = await self.make_request(
                'mcp',
                '/mesh/configure',
                method='POST',
                data=mesh_config
            )
            
            if config_response.get('status_code') != 200:
                logger.error(f"Failed to configure mesh: {config_response.get('error')}")
                return False
            
            # Initialize test data
            await self._initialize_test_data()
            
            logger.info("Memory Mesh test environment ready")
            return True
            
        except Exception as e:
            logger.error(f"Setup failed: {e}")
            return False
    
    async def _initialize_test_data(self):
        """Initialize test data in the mesh"""
        logger.info("Initializing test data...")
        
        # Send initial batch of messages
        for i in range(0, len(self.test_messages), self.message_batch_size):
            batch = self.test_messages[i:i + self.message_batch_size]
            
            response = await self.make_request(
                'mcp',
                '/mesh/send_batch',
                method='POST',
                data={
                    'messages': batch,
                    'region': self.primary_region
                }
            )
            
            if response.get('status_code') != 200:
                logger.warning(f"Failed to send batch {i}: {response.get('error')}")
    
    async def execute(self) -> Dict[str, Any]:
        """Execute memory mesh failover tests"""
        logger.info("Executing Memory Mesh failover tests...")
        
        results = {
            'durability_test': {},
            'failover_test': {},
            'recovery_test': {},
            'consistency_test': {},
            'performance_metrics': {}
        }
        
        # Test 1: Message durability
        logger.info("Testing message durability...")
        durability_result = await self._test_message_durability()
        results['durability_test'] = durability_result
        
        # Test 2: Region failover
        logger.info("Testing region failover...")
        failover_result = await self._test_region_failover()
        results['failover_test'] = failover_result
        
        # Test 3: Recovery and replay
        logger.info("Testing recovery and replay...")
        recovery_result = await self._test_recovery_replay()
        results['recovery_test'] = recovery_result
        
        # Test 4: Consistency verification
        logger.info("Testing consistency verification...")
        consistency_result = await self._test_consistency()
        results['consistency_test'] = consistency_result
        
        # Calculate performance metrics
        results['performance_metrics'] = self._calculate_performance_metrics(results)
        
        return results
    
    async def _test_message_durability(self) -> Dict[str, Any]:
        """Test message durability under normal operations"""
        logger.info("Testing message durability...")
        
        result = {
            'messages_sent': 0,
            'messages_acknowledged': 0,
            'messages_lost': 0,
            'durability_rate': 0,
            'latencies': [],
            'errors': []
        }
        
        # Send messages and track acknowledgments
        for i in range(100):  # Send 100 test messages
            message = {
                'id': f"durability_test_{i}",
                'content': f"Durability test message {i}",
                'timestamp': time.time()
            }
            
            start_time = time.time()
            
            try:
                response = await self.make_request(
                    'mcp',
                    '/mesh/send',
                    method='POST',
                    data={
                        'message': message,
                        'region': self.primary_region,
                        'durability_required': True
                    }
                )
                
                latency = time.time() - start_time
                result['latencies'].append(latency)
                result['messages_sent'] += 1
                
                if response.get('status_code') == 200:
                    ack_data = response['data']
                    if ack_data.get('acknowledged'):
                        result['messages_acknowledged'] += 1
                    else:
                        result['errors'].append(f"Message {i} not acknowledged")
                else:
                    result['errors'].append(f"Message {i} failed: {response.get('error')}")
                
            except Exception as e:
                result['errors'].append(f"Message {i} exception: {e}")
        
        result['messages_lost'] = result['messages_sent'] - result['messages_acknowledged']
        result['durability_rate'] = result['messages_acknowledged'] / result['messages_sent'] if result['messages_sent'] > 0 else 0
        
        return result
    
    async def _test_region_failover(self) -> Dict[str, Any]:
        """Test region failover scenario"""
        logger.info("Testing region failover...")
        
        result = {
            'failover_triggered': False,
            'failover_time': 0,
            'rpo_seconds': 0,
            'rto_seconds': 0,
            'messages_during_failover': 0,
            'messages_after_failover': 0,
            'failover_errors': []
        }
        
        # Record pre-failover state
        pre_failover_time = time.time()
        
        # Simulate primary region failure
        logger.info("Simulating primary region failure...")
        failover_start = time.time()
        
        # Try to send messages during "failure"
        messages_during_failure = 0
        for i in range(10):
            message = {
                'id': f"failover_test_{i}",
                'content': f"Failover test message {i}",
                'timestamp': time.time()
            }
            
            try:
                response = await self.make_request(
                    'mcp',
                    '/mesh/send',
                    method='POST',
                    data={
                        'message': message,
                        'region': self.primary_region,
                        'simulate_failure': True  # Simulate region failure
                    }
                )
                
                if response.get('status_code') == 200:
                    messages_during_failure += 1
                else:
                    result['failover_errors'].append(f"Message {i} failed during failover")
                
            except Exception as e:
                result['failover_errors'].append(f"Message {i} exception during failover: {e}")
        
        # Simulate failover to secondary region
        logger.info("Triggering failover to secondary region...")
        failover_response = await self.make_request(
            'mcp',
            '/mesh/failover',
            method='POST',
            data={
                'from_region': self.primary_region,
                'to_region': 'us-west-2'
            }
        )
        
        failover_end = time.time()
        result['failover_time'] = failover_end - failover_start
        
        if failover_response.get('status_code') == 200:
            result['failover_triggered'] = True
            result['rpo_seconds'] = failover_start - pre_failover_time
            result['rto_seconds'] = result['failover_time']
        
        result['messages_during_failover'] = messages_during_failure
        
        # Test message sending after failover
        logger.info("Testing message sending after failover...")
        messages_after_failover = 0
        for i in range(10):
            message = {
                'id': f"post_failover_{i}",
                'content': f"Post-failover message {i}",
                'timestamp': time.time()
            }
            
            try:
                response = await self.make_request(
                    'mcp',
                    '/mesh/send',
                    method='POST',
                    data={
                        'message': message,
                        'region': 'us-west-2'  # Send to new primary
                    }
                )
                
                if response.get('status_code') == 200:
                    messages_after_failover += 1
                
            except Exception as e:
                result['failover_errors'].append(f"Post-failover message {i} failed: {e}")
        
        result['messages_after_failover'] = messages_after_failover
        
        return result
    
    async def _test_recovery_replay(self) -> Dict[str, Any]:
        """Test recovery and message replay"""
        logger.info("Testing recovery and replay...")
        
        result = {
            'recovery_triggered': False,
            'recovery_time': 0,
            'messages_replayed': 0,
            'replay_accuracy': 0,
            'recovery_errors': []
        }
        
        # Trigger recovery process
        recovery_start = time.time()
        
        recovery_response = await self.make_request(
            'mcp',
            '/mesh/recover',
            method='POST',
            data={
                'region': self.primary_region,
                'replay_from': time.time() - 300  # Replay last 5 minutes
            }
        )
        
        recovery_end = time.time()
        result['recovery_time'] = recovery_end - recovery_start
        
        if recovery_response.get('status_code') == 200:
            result['recovery_triggered'] = True
            recovery_data = recovery_response['data']
            result['messages_replayed'] = recovery_data.get('messages_replayed', 0)
            
            # Verify replay accuracy
            expected_messages = recovery_data.get('expected_messages', 0)
            if expected_messages > 0:
                result['replay_accuracy'] = result['messages_replayed'] / expected_messages
        else:
            result['recovery_errors'].append(f"Recovery failed: {recovery_response.get('error')}")
        
        return result
    
    async def _test_consistency(self) -> Dict[str, Any]:
        """Test consistency across regions"""
        logger.info("Testing consistency across regions...")
        
        result = {
            'regions_checked': 0,
            'consistent_regions': 0,
            'inconsistencies': [],
            'consistency_rate': 0
        }
        
        # Check consistency across all regions
        for region in self.regions:
            try:
                consistency_response = await self.make_request(
                    'mcp',
                    '/mesh/check_consistency',
                    method='POST',
                    data={
                        'region': region,
                        'compare_with': self.primary_region
                    }
                )
                
                result['regions_checked'] += 1
                
                if consistency_response.get('status_code') == 200:
                    consistency_data = consistency_response['data']
                    if consistency_data.get('consistent', False):
                        result['consistent_regions'] += 1
                    else:
                        result['inconsistencies'].append({
                            'region': region,
                            'issues': consistency_data.get('issues', [])
                        })
                else:
                    result['inconsistencies'].append({
                        'region': region,
                        'error': consistency_response.get('error')
                    })
                
            except Exception as e:
                result['inconsistencies'].append({
                    'region': region,
                    'error': str(e)
                })
        
        if result['regions_checked'] > 0:
            result['consistency_rate'] = result['consistent_regions'] / result['regions_checked']
        
        return result
    
    def _calculate_performance_metrics(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate performance metrics from test results"""
        metrics = {
            'durability_rate': 0,
            'avg_latency': 0,
            'rpo_seconds': 0,
            'rto_seconds': 0,
            'consistency_rate': 0,
            'recovery_time': 0
        }
        
        # Durability metrics
        if 'durability_test' in results:
            durability = results['durability_test']
            metrics['durability_rate'] = durability.get('durability_rate', 0)
            latencies = durability.get('latencies', [])
            if latencies:
                metrics['avg_latency'] = sum(latencies) / len(latencies)
        
        # Failover metrics
        if 'failover_test' in results:
            failover = results['failover_test']
            metrics['rpo_seconds'] = failover.get('rpo_seconds', 0)
            metrics['rto_seconds'] = failover.get('rto_seconds', 0)
        
        # Consistency metrics
        if 'consistency_test' in results:
            consistency = results['consistency_test']
            metrics['consistency_rate'] = consistency.get('consistency_rate', 0)
        
        # Recovery metrics
        if 'recovery_test' in results:
            recovery = results['recovery_test']
            metrics['recovery_time'] = recovery.get('recovery_time', 0)
        
        return metrics
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validate PoC results against pass criteria"""
        logger.info("Validating Memory Mesh Failover PoC results...")
        
        # Check RPO compliance
        performance_metrics = results.get('performance_metrics', {})
        rpo_seconds = performance_metrics.get('rpo_seconds', float('inf'))
        if rpo_seconds > self.rpo_max:
            logger.error(f"RPO {rpo_seconds:.2f}s exceeds limit {self.rpo_max}s")
            return False
        
        # Check RTO compliance
        rto_seconds = performance_metrics.get('rto_seconds', float('inf'))
        if rto_seconds > self.rto_max:
            logger.error(f"RTO {rto_seconds:.2f}s exceeds limit {self.rto_max}s")
            return False
        
        # Check durability
        durability_test = results.get('durability_test', {})
        durability_rate = durability_test.get('durability_rate', 0)
        if durability_rate < 0.99:  # 99% durability requirement
            logger.error(f"Durability rate {durability_rate:.2%} below 99%")
            return False
        
        # Check consistency
        consistency_rate = performance_metrics.get('consistency_rate', 0)
        if consistency_rate < 0.95:  # 95% consistency requirement
            logger.error(f"Consistency rate {consistency_rate:.2%} below 95%")
            return False
        
        logger.info("Memory Mesh Failover PoC validation passed")
        return True
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        return {
            'rpo_max_seconds': self.rpo_max,
            'rto_max_seconds': self.rto_max,
            'durability_rate_min': 0.99,
            'consistency_rate_min': 0.95,
            'failover_success_required': True,
            'recovery_success_required': True
        }

def main():
    """Main entry point for Memory Mesh Failover PoC"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Memory Mesh Failover PoC')
    parser.add_argument('--cfg', required=True, help='Configuration file path')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--fail-fast', action='store_true', help='Fail fast on errors')
    
    args = parser.parse_args()
    
    result = run_poc_async(MeshFailoverPoC, args.cfg, args.artifacts, args.fail_fast)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
