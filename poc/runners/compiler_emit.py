"""
Meta-Compiler Infrastructure Emission PoC
Tests natural language to infrastructure code generation with OPA pre-checks
"""

import asyncio
import json
import time
import yaml
from pathlib import Path
from typing import Dict, List, Any, Tuple
import logging
import tempfile
import subprocess

from harness.base_runner import BasePoCRunner, run_poc_async

logger = logging.getLogger(__name__)

class CompilerEmitPoC(BasePoCRunner):
    """PoC for Meta-Compiler infrastructure emission testing"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        super().__init__(config_path, artifacts_dir, fail_fast)
        self.opa_pass_rate_target = 0.95  # 95% OPA pass rate
        self.pipeline_success_target = 0.90  # 90% pipeline success rate
        
        # Test scenarios for infrastructure generation
        self.test_scenarios = [
            {
                "id": "scenario_001",
                "description": "Deploy a microservice with database",
                "natural_language": "Create a microservice called 'user-service' with a PostgreSQL database, expose it on port 8080, and add health checks",
                "expected_components": ["Deployment", "Service", "ConfigMap", "Secret", "PersistentVolumeClaim"],
                "opa_policies": ["resource_limits", "security_context", "network_policy"]
            },
            {
                "id": "scenario_002", 
                "description": "Set up a CI/CD pipeline",
                "natural_language": "Create a Tekton pipeline that builds, tests, and deploys a Node.js application with proper security scanning",
                "expected_components": ["Pipeline", "Task", "PipelineRun", "Workspace"],
                "opa_policies": ["security_scanning", "resource_quotas", "image_policies"]
            },
            {
                "id": "scenario_003",
                "description": "Configure monitoring and logging",
                "natural_language": "Set up Prometheus monitoring and Grafana dashboards for a web application with custom metrics",
                "expected_components": ["ServiceMonitor", "PrometheusRule", "GrafanaDashboard", "ConfigMap"],
                "opa_policies": ["monitoring_standards", "resource_limits", "security_context"]
            },
            {
                "id": "scenario_004",
                "description": "Create a multi-tier application",
                "natural_language": "Deploy a three-tier application with frontend (React), backend (Python), and database (Redis) with proper networking",
                "expected_components": ["Deployment", "Service", "Ingress", "NetworkPolicy", "ConfigMap"],
                "opa_policies": ["network_security", "resource_limits", "security_context"]
            },
            {
                "id": "scenario_005",
                "description": "Set up GPU workload scheduling",
                "natural_language": "Create a job that uses GPU resources for machine learning training with proper resource allocation",
                "expected_components": ["Job", "ResourceQuota", "LimitRange", "NodeSelector"],
                "opa_policies": ["gpu_quota", "resource_limits", "security_context"]
            }
        ]
    
    async def setup(self) -> bool:
        """Setup meta-compiler test environment"""
        logger.info("Setting up Meta-Compiler test environment...")
        
        try:
            # Verify meta-compiler service is running
            response = await self.make_request('meta_compiler', '/health')
            if response.get('status_code') != 200:
                logger.error("Meta-compiler service not available")
                return False
            
            # Create test workspace
            self.workspace = Path(tempfile.mkdtemp(prefix="compiler_poc_"))
            logger.info(f"Test workspace created: {self.workspace}")
            
            # Initialize OPA policies
            await self._setup_opa_policies()
            
            # Verify Kubernetes cluster connectivity (simulated)
            await self._verify_cluster_connectivity()
            
            logger.info("Meta-compiler test environment ready")
            return True
            
        except Exception as e:
            logger.error(f"Setup failed: {e}")
            return False
    
    async def _setup_opa_policies(self):
        """Setup OPA policies for testing"""
        logger.info("Setting up OPA policies...")
        
        self.policies_dir = self.workspace / "policies"
        self.policies_dir.mkdir(exist_ok=True)
        
        # Create sample OPA policies
        policies = {
            "resource_limits.rego": """
package kubernetes.admission

deny[msg] {
    input.request.object.spec.containers[_].resources.requests.cpu
    not input.request.object.spec.containers[_].resources.limits.cpu
    msg := "CPU limits must be set"
}

deny[msg] {
    input.request.object.spec.containers[_].resources.requests.memory
    not input.request.object.spec.containers[_].resources.limits.memory
    msg := "Memory limits must be set"
}
""",
            "security_context.rego": """
package kubernetes.admission

deny[msg] {
    input.request.object.spec.containers[_].securityContext.runAsUser
    input.request.object.spec.containers[_].securityContext.runAsUser == 0
    msg := "Containers must not run as root"
}

deny[msg] {
    not input.request.object.spec.containers[_].securityContext.readOnlyRootFilesystem
    msg := "Containers must have read-only root filesystem"
}
""",
            "network_policy.rego": """
package kubernetes.admission

deny[msg] {
    input.request.kind.kind == "Service"
    input.request.object.spec.type == "LoadBalancer"
    not input.request.object.metadata.annotations["networking.gke.io/load-balancer-type"]
    msg := "LoadBalancer services must specify load balancer type"
}
""",
            "gpu_quota.rego": """
package kubernetes.admission

deny[msg] {
    input.request.object.spec.containers[_].resources.requests["nvidia.com/gpu"]
    not input.request.object.spec.containers[_].resources.limits["nvidia.com/gpu"]
    msg := "GPU limits must be set when requesting GPU resources"
}
"""
        }
        
        for policy_name, policy_content in policies.items():
            policy_file = self.policies_dir / policy_name
            with open(policy_file, 'w') as f:
                f.write(policy_content)
        
        logger.info(f"OPA policies created in {self.policies_dir}")
    
    async def _verify_cluster_connectivity(self):
        """Verify cluster connectivity (simulated)"""
        logger.info("Verifying cluster connectivity...")
        
        # Simulate cluster connectivity check
        try:
            response = await self.make_request(
                'meta_compiler',
                '/cluster/status',
                method='GET'
            )
            
            if response.get('status_code') == 200:
                logger.info("Cluster connectivity verified")
                return True
            else:
                logger.warning("Cluster connectivity check failed, continuing with simulation")
                return True  # Continue for PoC purposes
                
        except Exception as e:
            logger.warning(f"Cluster connectivity check failed: {e}, continuing with simulation")
            return True  # Continue for PoC purposes
    
    async def execute(self) -> Dict[str, Any]:
        """Execute meta-compiler infrastructure emission tests"""
        logger.info("Executing Meta-Compiler infrastructure emission tests...")
        
        results = {
            'scenarios': [],
            'opa_validation': {},
            'pipeline_execution': {},
            'generation_metrics': {},
            'overall_success_rate': 0
        }
        
        # Test each scenario
        for scenario in self.test_scenarios:
            logger.info(f"Testing scenario: {scenario['id']}")
            scenario_result = await self._test_scenario(scenario)
            results['scenarios'].append(scenario_result)
        
        # Run OPA validation tests
        logger.info("Running OPA validation tests...")
        opa_result = await self._test_opa_validation()
        results['opa_validation'] = opa_result
        
        # Test pipeline execution
        logger.info("Testing pipeline execution...")
        pipeline_result = await self._test_pipeline_execution()
        results['pipeline_execution'] = pipeline_result
        
        # Calculate generation metrics
        results['generation_metrics'] = self._calculate_generation_metrics(results)
        
        # Calculate overall success rate
        successful_scenarios = sum(1 for s in results['scenarios'] if s['status'] == 'passed')
        results['overall_success_rate'] = successful_scenarios / len(results['scenarios'])
        
        return results
    
    async def _test_scenario(self, scenario: Dict[str, Any]) -> Dict[str, Any]:
        """Test a single infrastructure generation scenario"""
        scenario_id = scenario['id']
        description = scenario['description']
        natural_language = scenario['natural_language']
        
        logger.info(f"Testing scenario {scenario_id}: {description}")
        
        result = {
            'id': scenario_id,
            'description': description,
            'status': 'failed',
            'generated_components': [],
            'opa_passed': False,
            'pipeline_successful': False,
            'generation_time': 0,
            'error': None
        }
        
        try:
            start_time = time.time()
            
            # Generate infrastructure code
            generation_response = await self.make_request(
                'meta_compiler',
                '/generate',
                method='POST',
                data={
                    'prompt': natural_language,
                    'target_platform': 'kubernetes',
                    'output_format': 'yaml',
                    'include_opa_policies': True
                }
            )
            
            generation_time = time.time() - start_time
            result['generation_time'] = generation_time
            
            if generation_response.get('status_code') != 200:
                result['error'] = f"Generation failed: {generation_response.get('error')}"
                return result
            
            generated_code = generation_response['data']
            result['generated_components'] = self._extract_components(generated_code)
            
            # Validate OPA policies
            opa_result = await self._validate_opa_policies(generated_code)
            result['opa_passed'] = opa_result['passed']
            
            # Test pipeline execution (simulated)
            pipeline_result = await self._test_generated_pipeline(generated_code)
            result['pipeline_successful'] = pipeline_result['successful']
            
            # Determine overall status
            if result['opa_passed'] and result['pipeline_successful']:
                result['status'] = 'passed'
            
        except Exception as e:
            logger.error(f"Error testing scenario {scenario_id}: {e}")
            result['error'] = str(e)
        
        return result
    
    def _extract_components(self, generated_code: str) -> List[str]:
        """Extract Kubernetes component types from generated YAML"""
        components = []
        
        try:
            # Parse YAML and extract kind fields
            yaml_docs = yaml.safe_load_all(generated_code)
            for doc in yaml_docs:
                if isinstance(doc, dict) and 'kind' in doc:
                    components.append(doc['kind'])
        except Exception as e:
            logger.warning(f"Failed to parse generated YAML: {e}")
        
        return components
    
    async def _validate_opa_policies(self, generated_code: str) -> Dict[str, Any]:
        """Validate generated code against OPA policies"""
        logger.info("Validating against OPA policies...")
        
        result = {
            'passed': False,
            'violations': [],
            'total_checks': 0,
            'passed_checks': 0
        }
        
        try:
            # Send generated code to OPA for validation
            opa_response = await self.make_request(
                'meta_compiler',
                '/opa/validate',
                method='POST',
                data={
                    'yaml_content': generated_code,
                    'policies_dir': str(self.policies_dir)
                }
            )
            
            if opa_response.get('status_code') == 200:
                opa_data = opa_response['data']
                result['passed'] = opa_data.get('passed', False)
                result['violations'] = opa_data.get('violations', [])
                result['total_checks'] = opa_data.get('total_checks', 0)
                result['passed_checks'] = opa_data.get('passed_checks', 0)
            else:
                result['violations'].append(f"OPA validation failed: {opa_response.get('error')}")
        
        except Exception as e:
            result['violations'].append(f"OPA validation error: {e}")
        
        return result
    
    async def _test_generated_pipeline(self, generated_code: str) -> Dict[str, Any]:
        """Test execution of generated pipeline (simulated)"""
        logger.info("Testing generated pipeline execution...")
        
        result = {
            'successful': False,
            'execution_time': 0,
            'steps_completed': 0,
            'total_steps': 0,
            'errors': []
        }
        
        try:
            start_time = time.time()
            
            # Simulate pipeline execution
            pipeline_response = await self.make_request(
                'meta_compiler',
                '/pipeline/execute',
                method='POST',
                data={
                    'yaml_content': generated_code,
                    'dry_run': True  # Dry run for PoC
                }
            )
            
            execution_time = time.time() - start_time
            result['execution_time'] = execution_time
            
            if pipeline_response.get('status_code') == 200:
                pipeline_data = pipeline_response['data']
                result['successful'] = pipeline_data.get('successful', False)
                result['steps_completed'] = pipeline_data.get('steps_completed', 0)
                result['total_steps'] = pipeline_data.get('total_steps', 0)
                result['errors'] = pipeline_data.get('errors', [])
            else:
                result['errors'].append(f"Pipeline execution failed: {pipeline_response.get('error')}")
        
        except Exception as e:
            result['errors'].append(f"Pipeline execution error: {e}")
        
        return result
    
    async def _test_opa_validation(self) -> Dict[str, Any]:
        """Test OPA validation across all scenarios"""
        logger.info("Running comprehensive OPA validation...")
        
        result = {
            'total_validations': 0,
            'passed_validations': 0,
            'failed_validations': 0,
            'pass_rate': 0,
            'common_violations': []
        }
        
        # Test with sample Kubernetes resources
        test_resources = [
            {
                'name': 'valid_deployment',
                'yaml': """
apiVersion: apps/v1
kind: Deployment
metadata:
  name: test-app
spec:
  replicas: 3
  selector:
    matchLabels:
      app: test-app
  template:
    metadata:
      labels:
        app: test-app
    spec:
      containers:
      - name: app
        image: nginx:latest
        resources:
          requests:
            cpu: 100m
            memory: 128Mi
          limits:
            cpu: 200m
            memory: 256Mi
        securityContext:
          runAsUser: 1000
          readOnlyRootFilesystem: true
"""
            },
            {
                'name': 'invalid_deployment',
                'yaml': """
apiVersion: apps/v1
kind: Deployment
metadata:
  name: test-app
spec:
  replicas: 3
  selector:
    matchLabels:
      app: test-app
  template:
    metadata:
      labels:
        app: test-app
    spec:
      containers:
      - name: app
        image: nginx:latest
        resources:
          requests:
            cpu: 100m
            memory: 128Mi
        securityContext:
          runAsUser: 0
"""
            }
        ]
        
        for resource in test_resources:
            try:
                opa_response = await self.make_request(
                    'meta_compiler',
                    '/opa/validate',
                    method='POST',
                    data={
                        'yaml_content': resource['yaml'],
                        'policies_dir': str(self.policies_dir)
                    }
                )
                
                result['total_validations'] += 1
                
                if opa_response.get('status_code') == 200:
                    opa_data = opa_response['data']
                    if opa_data.get('passed', False):
                        result['passed_validations'] += 1
                    else:
                        result['failed_validations'] += 1
                        result['common_violations'].extend(opa_data.get('violations', []))
                else:
                    result['failed_validations'] += 1
                
            except Exception as e:
                result['failed_validations'] += 1
                result['common_violations'].append(f"Validation error: {e}")
        
        if result['total_validations'] > 0:
            result['pass_rate'] = result['passed_validations'] / result['total_validations']
        
        return result
    
    async def _test_pipeline_execution(self) -> Dict[str, Any]:
        """Test pipeline execution across multiple scenarios"""
        logger.info("Testing pipeline execution...")
        
        result = {
            'total_pipelines': 0,
            'successful_pipelines': 0,
            'failed_pipelines': 0,
            'success_rate': 0,
            'avg_execution_time': 0,
            'execution_times': []
        }
        
        # Test with sample pipeline configurations
        test_pipelines = [
            {
                'name': 'simple_deployment',
                'yaml': """
apiVersion: apps/v1
kind: Deployment
metadata:
  name: simple-app
spec:
  replicas: 1
  selector:
    matchLabels:
      app: simple-app
  template:
    metadata:
      labels:
        app: simple-app
    spec:
      containers:
      - name: app
        image: nginx:latest
        resources:
          requests:
            cpu: 100m
            memory: 128Mi
          limits:
            cpu: 200m
            memory: 256Mi
"""
            },
            {
                'name': 'complex_application',
                'yaml': """
apiVersion: apps/v1
kind: Deployment
metadata:
  name: complex-app
spec:
  replicas: 3
  selector:
    matchLabels:
      app: complex-app
  template:
    metadata:
      labels:
        app: complex-app
    spec:
      containers:
      - name: app
        image: complex-app:latest
        resources:
          requests:
            cpu: 500m
            memory: 512Mi
          limits:
            cpu: 1000m
            memory: 1Gi
        securityContext:
          runAsUser: 1000
          readOnlyRootFilesystem: true
---
apiVersion: v1
kind: Service
metadata:
  name: complex-app-service
spec:
  selector:
    app: complex-app
  ports:
  - port: 80
    targetPort: 8080
"""
            }
        ]
        
        for pipeline in test_pipelines:
            try:
                start_time = time.time()
                
                pipeline_response = await self.make_request(
                    'meta_compiler',
                    '/pipeline/execute',
                    method='POST',
                    data={
                        'yaml_content': pipeline['yaml'],
                        'dry_run': True
                    }
                )
                
                execution_time = time.time() - start_time
                result['execution_times'].append(execution_time)
                result['total_pipelines'] += 1
                
                if pipeline_response.get('status_code') == 200:
                    pipeline_data = pipeline_response['data']
                    if pipeline_data.get('successful', False):
                        result['successful_pipelines'] += 1
                    else:
                        result['failed_pipelines'] += 1
                else:
                    result['failed_pipelines'] += 1
                
            except Exception as e:
                result['failed_pipelines'] += 1
                logger.error(f"Pipeline execution error: {e}")
        
        if result['total_pipelines'] > 0:
            result['success_rate'] = result['successful_pipelines'] / result['total_pipelines']
        
        if result['execution_times']:
            result['avg_execution_time'] = sum(result['execution_times']) / len(result['execution_times'])
        
        return result
    
    def _calculate_generation_metrics(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate generation metrics from test results"""
        metrics = {
            'total_scenarios': len(results['scenarios']),
            'successful_scenarios': 0,
            'avg_generation_time': 0,
            'opa_pass_rate': 0,
            'pipeline_success_rate': 0,
            'component_coverage': {}
        }
        
        generation_times = []
        opa_passed = 0
        pipeline_successful = 0
        component_counts = {}
        
        for scenario in results['scenarios']:
            if scenario['status'] == 'passed':
                metrics['successful_scenarios'] += 1
            
            generation_times.append(scenario['generation_time'])
            
            if scenario['opa_passed']:
                opa_passed += 1
            
            if scenario['pipeline_successful']:
                pipeline_successful += 1
            
            # Count components
            for component in scenario['generated_components']:
                component_counts[component] = component_counts.get(component, 0) + 1
        
        if generation_times:
            metrics['avg_generation_time'] = sum(generation_times) / len(generation_times)
        
        if results['scenarios']:
            metrics['opa_pass_rate'] = opa_passed / len(results['scenarios'])
            metrics['pipeline_success_rate'] = pipeline_successful / len(results['scenarios'])
        
        metrics['component_coverage'] = component_counts
        
        return metrics
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validate PoC results against pass criteria"""
        logger.info("Validating Meta-Compiler PoC results...")
        
        # Check overall success rate
        overall_success_rate = results.get('overall_success_rate', 0)
        if overall_success_rate < 0.8:  # 80% success rate target
            logger.error(f"Overall success rate {overall_success_rate:.2%} below 80%")
            return False
        
        # Check OPA pass rate
        opa_validation = results.get('opa_validation', {})
        opa_pass_rate = opa_validation.get('pass_rate', 0)
        if opa_pass_rate < self.opa_pass_rate_target:
            logger.error(f"OPA pass rate {opa_pass_rate:.2%} below target {self.opa_pass_rate_target:.2%}")
            return False
        
        # Check pipeline success rate
        pipeline_execution = results.get('pipeline_execution', {})
        pipeline_success_rate = pipeline_execution.get('success_rate', 0)
        if pipeline_success_rate < self.pipeline_success_target:
            logger.error(f"Pipeline success rate {pipeline_success_rate:.2%} below target {self.pipeline_success_target:.2%}")
            return False
        
        logger.info("Meta-Compiler PoC validation passed")
        return True
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        return {
            'overall_success_rate_min': 0.80,
            'opa_pass_rate_min': self.opa_pass_rate_target,
            'pipeline_success_rate_min': self.pipeline_success_target,
            'min_scenarios_tested': 5,
            'generation_time_max': 30.0  # 30 seconds max generation time
        }

def main():
    """Main entry point for Meta-Compiler PoC"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Meta-Compiler PoC')
    parser.add_argument('--cfg', required=True, help='Configuration file path')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--fail-fast', action='store_true', help='Fail fast on errors')
    
    args = parser.parse_args()
    
    result = run_poc_async(CompilerEmitPoC, args.cfg, args.artifacts, args.fail_fast)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
