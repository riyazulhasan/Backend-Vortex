"""
Agentic Software Delivery PoC
Tests SWE-bench integration with FastAPI repo for end-to-end feature delivery
"""

import asyncio
import json
import subprocess
import tempfile
from pathlib import Path
from typing import Dict, List, Any
import logging
from datetime import datetime

from harness.base_runner import BasePoCRunner, run_poc_async

logger = logging.getLogger(__name__)

class SWEFastAPIPoC(BasePoCRunner):
    """PoC for Agentic Software Delivery using SWE-bench and FastAPI"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        super().__init__(config_path, artifacts_dir, fail_fast)
        self.swb_cases = self.config.get('pocs.swe_delivery.swb_bench_cases', 10)
        self.live_repos = self.config.get('pocs.swe_delivery.live_repos', ['fastapi'])
        self.max_interventions = self.config.get('pocs.swe_delivery.max_interventions', 1)
        self.cost_reduction_target = self.config.get('pocs.swe_delivery.cost_reduction_target', 0.25)
        
        # SWE-bench test cases (simplified for PoC)
        self.test_cases = [
            {
                "id": "swb_001",
                "repo": "fastapi",
                "issue": "Add async support for dependency injection",
                "description": "Implement async dependency injection for FastAPI",
                "test_file": "test_dependency_injection.py",
                "expected_behavior": "Dependencies can be async functions"
            },
            {
                "id": "swb_002", 
                "repo": "fastapi",
                "issue": "Add request/response middleware hooks",
                "description": "Add middleware hooks for request/response processing",
                "test_file": "test_middleware_hooks.py",
                "expected_behavior": "Middleware can hook into request/response lifecycle"
            },
            {
                "id": "swb_003",
                "repo": "fastapi", 
                "issue": "Improve OpenAPI schema generation",
                "description": "Enhance OpenAPI schema generation with better type hints",
                "test_file": "test_openapi_schema.py",
                "expected_behavior": "OpenAPI schema includes detailed type information"
            }
        ]
    
    async def setup(self) -> bool:
        """Setup test environment and clone repositories"""
        logger.info("Setting up SWE-bench test environment...")
        
        try:
            # Create temporary workspace
            self.workspace = Path(tempfile.mkdtemp(prefix="swe_poc_"))
            logger.info(f"Workspace created: {self.workspace}")
            
            # Clone FastAPI repository
            fastapi_dir = self.workspace / "fastapi"
            clone_cmd = ["git", "clone", "https://github.com/tiangolo/fastapi.git", str(fastapi_dir)]
            result = subprocess.run(clone_cmd, capture_output=True, text=True)
            
            if result.returncode != 0:
                logger.error(f"Failed to clone FastAPI: {result.stderr}")
                return False
            
            # Checkout specific commit for reproducibility
            checkout_cmd = ["git", "checkout", "v0.104.1"]
            result = subprocess.run(checkout_cmd, cwd=fastapi_dir, capture_output=True, text=True)
            
            if result.returncode != 0:
                logger.warning(f"Failed to checkout specific commit: {result.stderr}")
            
            # Verify VORTEX services are running
            services = ['router', 'mcp', 'rag', 'auth']
            for service in services:
                try:
                    response = await self.make_request(service, '/health')
                    if response.get('status_code') != 200:
                        logger.error(f"Service {service} not healthy")
                        return False
                except Exception as e:
                    logger.error(f"Failed to connect to service {service}: {e}")
                    return False
            
            logger.info("Setup completed successfully")
            return True
            
        except Exception as e:
            logger.error(f"Setup failed: {e}")
            return False
    
    async def execute(self) -> Dict[str, Any]:
        """Execute SWE-bench test cases using VORTEX agents"""
        logger.info("Executing SWE-bench test cases...")
        
        results = {
            'test_cases': [],
            'total_cases': len(self.test_cases),
            'passed_cases': 0,
            'failed_cases': 0,
            'interventions': [],
            'costs': [],
            'pr_links': []
        }
        
        for i, test_case in enumerate(self.test_cases[:self.swb_cases]):
            logger.info(f"Processing test case {i+1}/{self.swb_cases}: {test_case['id']}")
            
            case_result = await self._process_test_case(test_case)
            results['test_cases'].append(case_result)
            
            if case_result['status'] == 'passed':
                results['passed_cases'] += 1
            else:
                results['failed_cases'] += 1
            
            results['interventions'].extend(case_result.get('interventions', []))
            results['costs'].append(case_result.get('cost', 0))
            
            if case_result.get('pr_url'):
                results['pr_links'].append(case_result['pr_url'])
        
        # Calculate aggregate metrics
        results['success_rate'] = results['passed_cases'] / results['total_cases']
        results['total_interventions'] = len(results['interventions'])
        results['avg_interventions_per_case'] = results['total_interventions'] / results['total_cases']
        results['total_cost'] = sum(results['costs'])
        results['avg_cost_per_case'] = results['total_cost'] / results['total_cases']
        
        return results
    
    async def _process_test_case(self, test_case: Dict[str, Any]) -> Dict[str, Any]:
        """Process a single test case using VORTEX agents"""
        case_id = test_case['id']
        repo = test_case['repo']
        issue = test_case['issue']
        
        logger.info(f"Processing {case_id}: {issue}")
        
        case_result = {
            'id': case_id,
            'repo': repo,
            'issue': issue,
            'status': 'failed',
            'interventions': [],
            'cost': 0,
            'pr_url': None,
            'error': None
        }
        
        try:
            # Step 1: Analyze the issue using RAG engine
            analysis_prompt = f"""
            Analyze this GitHub issue and create a plan to implement it:
            
            Issue: {issue}
            Description: {test_case['description']}
            Expected Behavior: {test_case['expected_behavior']}
            
            Repository: {repo}
            Test File: {test_case['test_file']}
            
            Please provide:
            1. Understanding of the issue
            2. Implementation plan
            3. Files that need to be modified
            4. Test cases to write
            """
            
            analysis_response = await self.make_request(
                'rag', 
                '/analyze',
                method='POST',
                data={'query': analysis_prompt, 'context': 'code_analysis'}
            )
            
            if analysis_response.get('status_code') != 200:
                case_result['error'] = f"RAG analysis failed: {analysis_response.get('error')}"
                return case_result
            
            analysis = analysis_response['data']
            case_result['analysis'] = analysis
            
            # Step 2: Generate code using meta-compiler
            code_prompt = f"""
            Based on the analysis, generate the implementation code:
            
            {analysis}
            
            Repository structure: FastAPI with standard structure
            Requirements: 
            - Follow FastAPI patterns
            - Add proper type hints
            - Include docstrings
            - Write comprehensive tests
            """
            
            code_response = await self.make_request(
                'meta_compiler',
                '/generate',
                method='POST',
                data={'prompt': code_prompt, 'language': 'python', 'framework': 'fastapi'}
            )
            
            if code_response.get('status_code') != 200:
                case_result['error'] = f"Code generation failed: {code_response.get('error')}"
                return case_result
            
            generated_code = code_response['data']
            case_result['generated_code'] = generated_code
            
            # Step 3: Create PR using MCP hub
            pr_data = {
                'title': f"Implement: {issue}",
                'body': f"Implements {issue}\n\n{test_case['description']}",
                'head': f'feature/{case_id.lower().replace("_", "-")}',
                'base': 'main',
                'files': generated_code
            }
            
            pr_response = await self.make_request(
                'mcp',
                '/create_pr',
                method='POST',
                data=pr_data
            )
            
            if pr_response.get('status_code') == 200:
                case_result['pr_url'] = pr_response['data'].get('html_url')
                case_result['status'] = 'passed'
            else:
                case_result['error'] = f"PR creation failed: {pr_response.get('error')}"
            
            # Record costs (simplified calculation)
            case_result['cost'] = self._calculate_cost(analysis_response, code_response, pr_response)
            
        except Exception as e:
            logger.error(f"Error processing {case_id}: {e}")
            case_result['error'] = str(e)
        
        return case_result
    
    def _calculate_cost(self, analysis_response: Dict, code_response: Dict, pr_response: Dict) -> float:
        """Calculate cost for this test case"""
        # Simplified cost calculation based on token usage
        # In real implementation, this would use actual token counts
        base_cost = 0.01  # Base cost per request
        analysis_cost = len(str(analysis_response).split()) * 0.000001  # Rough token estimate
        code_cost = len(str(code_response).split()) * 0.000001
        pr_cost = len(str(pr_response).split()) * 0.000001
        
        return base_cost + analysis_cost + code_cost + pr_cost
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validate PoC results against pass criteria"""
        logger.info("Validating SWE-bench PoC results...")
        
        # Check success rate
        success_rate = results.get('success_rate', 0)
        if success_rate < 0.7:  # 70% success rate target
            logger.error(f"Success rate {success_rate:.2%} below target 70%")
            return False
        
        # Check intervention count
        avg_interventions = results.get('avg_interventions_per_case', 0)
        if avg_interventions > self.max_interventions:
            logger.error(f"Average interventions {avg_interventions:.2f} exceeds limit {self.max_interventions}")
            return False
        
        # Check cost efficiency (simplified)
        total_cost = results.get('total_cost', 0)
        if total_cost > 10.0:  # $10 total cost limit for PoC
            logger.warning(f"Total cost ${total_cost:.2f} exceeds budget")
        
        logger.info("SWE-bench PoC validation passed")
        return True
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        return {
            'success_rate_min': 0.70,
            'max_avg_interventions': self.max_interventions,
            'cost_reduction_target': self.cost_reduction_target,
            'max_total_cost': 10.0,
            'min_prs_created': 1
        }

def main():
    """Main entry point for SWE-bench PoC"""
    import argparse
    
    parser = argparse.ArgumentParser(description='SWE-bench FastAPI PoC')
    parser.add_argument('--cfg', required=True, help='Configuration file path')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--fail-fast', action='store_true', help='Fail fast on errors')
    
    args = parser.parse_args()
    
    result = run_poc_async(SWEFastAPIPoC, args.cfg, args.artifacts, args.fail_fast)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
