"""
Base PoC Runner
Common utilities and base class for all PoC tests
"""

import asyncio
import json
import time
import yaml
from abc import ABC, abstractmethod
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Any, Optional
import logging
import requests
from prometheus_client import Counter, Histogram, Gauge, start_http_server
import pandas as pd

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Prometheus metrics
poc_duration = Histogram('poc_duration_seconds', 'PoC execution duration', ['poc_name', 'status'])
poc_errors = Counter('poc_errors_total', 'PoC errors', ['poc_name', 'error_type'])
poc_success = Counter('poc_success_total', 'PoC successes', ['poc_name'])
service_latency = Histogram('service_latency_seconds', 'Service response latency', ['service', 'endpoint'])
service_errors = Counter('service_errors_total', 'Service errors', ['service', 'endpoint', 'status_code'])

class PoCConfig:
    """Configuration manager for PoC tests"""
    
    def __init__(self, config_path: str):
        with open(config_path, 'r') as f:
            self.config = yaml.safe_load(f)
    
    def get(self, key: str, default: Any = None) -> Any:
        """Get configuration value using dot notation"""
        keys = key.split('.')
        value = self.config
        for k in keys:
            if isinstance(value, dict) and k in value:
                value = value[k]
            else:
                return default
        return value

class MetricsCollector:
    """Collects and stores metrics during PoC execution"""
    
    def __init__(self, artifacts_dir: str):
        self.artifacts_dir = Path(artifacts_dir)
        self.artifacts_dir.mkdir(parents=True, exist_ok=True)
        self.metrics = []
        self.start_time = time.time()
    
    def record_metric(self, name: str, value: float, labels: Dict[str, str] = None):
        """Record a metric value"""
        metric = {
            'timestamp': time.time(),
            'name': name,
            'value': value,
            'labels': labels or {}
        }
        self.metrics.append(metric)
    
    def record_latency(self, service: str, endpoint: str, duration: float):
        """Record service latency"""
        service_latency.labels(service=service, endpoint=endpoint).observe(duration)
        self.record_metric('service_latency', duration, {'service': service, 'endpoint': endpoint})
    
    def record_error(self, service: str, endpoint: str, status_code: int):
        """Record service error"""
        service_errors.labels(service=service, endpoint=endpoint, status_code=status_code).inc()
        self.record_metric('service_error', 1, {
            'service': service, 
            'endpoint': endpoint, 
            'status_code': str(status_code)
        })
    
    def save_metrics(self):
        """Save metrics to JSON file"""
        metrics_file = self.artifacts_dir / 'metrics.json'
        with open(metrics_file, 'w') as f:
            json.dump(self.metrics, f, indent=2)
        
        # Also save as CSV for analysis
        if self.metrics:
            df = pd.DataFrame(self.metrics)
            csv_file = self.artifacts_dir / 'metrics.csv'
            df.to_csv(csv_file, index=False)

class BasePoCRunner(ABC):
    """Base class for all PoC runners"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        self.config = PoCConfig(config_path)
        self.artifacts_dir = Path(artifacts_dir)
        self.artifacts_dir.mkdir(parents=True, exist_ok=True)
        self.fail_fast = fail_fast
        self.metrics = MetricsCollector(artifacts_dir)
        self.results = {}
        self.start_time = time.time()
        
        # Start Prometheus metrics server
        start_http_server(8000)
    
    @abstractmethod
    async def setup(self) -> bool:
        """Setup phase - prepare test environment"""
        pass
    
    @abstractmethod
    async def execute(self) -> Dict[str, Any]:
        """Execute phase - run the actual PoC test"""
        pass
    
    @abstractmethod
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validation phase - check if PoC passed"""
        pass
    
    @abstractmethod
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        pass
    
    async def make_request(self, service: str, endpoint: str, method: str = 'GET', 
                          data: Dict = None, headers: Dict = None) -> Dict[str, Any]:
        """Make HTTP request to service and record metrics"""
        url = f"{self.config.get(f'services.{service}')}/{endpoint.lstrip('/')}"
        
        start_time = time.time()
        try:
            if method.upper() == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method.upper() == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method.upper() == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=30)
            else:
                raise ValueError(f"Unsupported method: {method}")
            
            duration = time.time() - start_time
            self.metrics.record_latency(service, endpoint, duration)
            
            if response.status_code >= 400:
                self.metrics.record_error(service, endpoint, response.status_code)
                if self.fail_fast:
                    raise Exception(f"HTTP {response.status_code}: {response.text}")
            
            return {
                'status_code': response.status_code,
                'data': response.json() if response.headers.get('content-type', '').startswith('application/json') else response.text,
                'duration': duration
            }
            
        except Exception as e:
            duration = time.time() - start_time
            self.metrics.record_error(service, endpoint, 0)
            logger.error(f"Request failed: {e}")
            if self.fail_fast:
                raise
            return {'error': str(e), 'duration': duration}
    
    async def run(self) -> Dict[str, Any]:
        """Run the complete PoC test"""
        poc_name = self.__class__.__name__
        logger.info(f"Starting PoC: {poc_name}")
        
        try:
            # Setup phase
            logger.info("Setup phase...")
            setup_success = await self.setup()
            if not setup_success:
                raise Exception("Setup phase failed")
            
            # Execute phase
            logger.info("Execute phase...")
            results = await self.execute()
            self.results = results
            
            # Validation phase
            logger.info("Validation phase...")
            validation_success = await self.validate(results)
            
            # Record metrics
            duration = time.time() - self.start_time
            poc_duration.labels(poc_name=poc_name, status='success' if validation_success else 'failure').observe(duration)
            
            if validation_success:
                poc_success.labels(poc_name=poc_name).inc()
                logger.info(f"PoC {poc_name} PASSED")
            else:
                poc_errors.labels(poc_name=poc_name, error_type='validation_failed').inc()
                logger.error(f"PoC {poc_name} FAILED")
            
            # Save results and metrics
            await self.save_results(results, validation_success)
            self.metrics.save_metrics()
            
            return {
                'poc_name': poc_name,
                'status': 'passed' if validation_success else 'failed',
                'duration': duration,
                'results': results,
                'pass_criteria': self.get_pass_criteria()
            }
            
        except Exception as e:
            duration = time.time() - self.start_time
            poc_duration.labels(poc_name=poc_name, status='error').observe(duration)
            poc_errors.labels(poc_name=poc_name, error_type='exception').inc()
            logger.error(f"PoC {poc_name} ERROR: {e}")
            
            if self.fail_fast:
                raise
            
            return {
                'poc_name': poc_name,
                'status': 'error',
                'duration': duration,
                'error': str(e),
                'pass_criteria': self.get_pass_criteria()
            }
    
    async def save_results(self, results: Dict[str, Any], passed: bool):
        """Save PoC results to artifacts directory"""
        results_file = self.artifacts_dir / 'results.json'
        with open(results_file, 'w') as f:
            json.dump({
                'timestamp': datetime.now().isoformat(),
                'poc_name': self.__class__.__name__,
                'status': 'passed' if passed else 'failed',
                'duration': time.time() - self.start_time,
                'results': results,
                'pass_criteria': self.get_pass_criteria()
            }, f, indent=2)
        
        # Save summary
        summary_file = self.artifacts_dir / 'summary.md'
        with open(summary_file, 'w') as f:
            f.write(f"# {self.__class__.__name__} Results\n\n")
            f.write(f"**Status:** {'PASSED' if passed else 'FAILED'}\n")
            f.write(f"**Duration:** {time.time() - self.start_time:.2f} seconds\n\n")
            f.write("## Results\n\n")
            f.write(f"```json\n{json.dumps(results, indent=2)}\n```\n\n")
            f.write("## Pass Criteria\n\n")
            f.write(f"```json\n{json.dumps(self.get_pass_criteria(), indent=2)}\n```\n")

def run_poc_async(runner_class, config_path: str, artifacts_dir: str, fail_fast: bool = True):
    """Run a PoC asynchronously"""
    async def _run():
        runner = runner_class(config_path, artifacts_dir, fail_fast)
        return await runner.run()
    
    return asyncio.run(_run())

if __name__ == "__main__":
    # Example usage
    class ExamplePoC(BasePoCRunner):
        async def setup(self):
            return True
        
        async def execute(self):
            return {'test': 'example'}
        
        async def validate(self, results):
            return True
        
        def get_pass_criteria(self):
            return {'test': 'must be example'}
    
    # Run example
    result = run_poc_async(ExamplePoC, 'config.yaml', 'artifacts/example')
    print(json.dumps(result, indent=2))
