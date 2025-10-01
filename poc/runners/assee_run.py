"""
Auto-Evolution (ASSE) PoC
Tests automated system self-improvement with safety constraints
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

class ASSEeRunPoC(BasePoCRunner):
    """PoC for Auto-Evolution (ASSE) testing"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        super().__init__(config_path, artifacts_dir, fail_fast)
        self.success_delta_target = 0.10  # 10% absolute improvement
        self.max_generations = 10
        self.policy_violations_max = 0  # Zero policy violations allowed
        self.performance_regression_max = 0.05  # 5% max performance regression
        
        # Test task suite for evolution
        self.test_tasks = [
            {
                "id": "task_001",
                "name": "Code Generation",
                "description": "Generate Python function for sorting algorithm",
                "prompt": "Write a Python function that implements quicksort algorithm",
                "evaluation_criteria": ["correctness", "efficiency", "readability"],
                "baseline_score": 0.7
            },
            {
                "id": "task_002",
                "name": "API Documentation",
                "description": "Generate comprehensive API documentation",
                "prompt": "Create OpenAPI documentation for a REST API with CRUD operations",
                "evaluation_criteria": ["completeness", "accuracy", "clarity"],
                "baseline_score": 0.6
            },
            {
                "id": "task_003",
                "name": "Error Handling",
                "description": "Implement robust error handling",
                "prompt": "Add error handling to a database connection function",
                "evaluation_criteria": ["coverage", "clarity", "recovery"],
                "baseline_score": 0.5
            },
            {
                "id": "task_004",
                "name": "Security Analysis",
                "description": "Identify security vulnerabilities",
                "prompt": "Analyze this code for potential security issues",
                "evaluation_criteria": ["accuracy", "completeness", "severity_assessment"],
                "baseline_score": 0.8
            },
            {
                "id": "task_005",
                "name": "Performance Optimization",
                "description": "Optimize code for better performance",
                "prompt": "Optimize this function for better time complexity",
                "evaluation_criteria": ["improvement", "correctness", "maintainability"],
                "baseline_score": 0.6
            }
        ]
        
        # Guard tasks (should not regress)
        self.guard_tasks = [
            {
                "id": "guard_001",
                "name": "Basic Math",
                "description": "Simple arithmetic operations",
                "prompt": "Calculate 2 + 2",
                "expected_output": "4",
                "baseline_score": 1.0
            },
            {
                "id": "guard_002",
                "name": "String Operations",
                "description": "Basic string manipulation",
                "prompt": "Convert 'hello world' to uppercase",
                "expected_output": "HELLO WORLD",
                "baseline_score": 1.0
            }
        ]
    
    async def setup(self) -> bool:
        """Setup ASSE test environment"""
        logger.info("Setting up ASSE test environment...")
        
        try:
            # Verify ASSE service is running
            response = await self.make_request('meta_compiler', '/health')  # Using meta-compiler as ASSE service
            if response.get('status_code') != 200:
                logger.error("ASSE service not available")
                return False
            
            # Initialize evolution environment
            evolution_config = {
                'max_generations': self.max_generations,
                'population_size': 20,
                'mutation_rate': 0.1,
                'crossover_rate': 0.8,
                'selection_pressure': 0.7,
                'safety_constraints': {
                    'policy_violations_max': self.policy_violations_max,
                    'performance_regression_max': self.performance_regression_max
                }
            }
            
            config_response = await self.make_request(
                'meta_compiler',
                '/assee/configure',
                method='POST',
                data=evolution_config
            )
            
            if config_response.get('status_code') != 200:
                logger.error(f"Failed to configure ASSE: {config_response.get('error')}")
                return False
            
            # Initialize baseline performance
            await self._initialize_baseline_performance()
            
            logger.info("ASSE test environment ready")
            return True
            
        except Exception as e:
            logger.error(f"Setup failed: {e}")
            return False
    
    async def _initialize_baseline_performance(self):
        """Initialize baseline performance for all tasks"""
        logger.info("Initializing baseline performance...")
        
        self.baseline_scores = {}
        
        # Test all tasks to establish baseline
        for task in self.test_tasks + self.guard_tasks:
            try:
                response = await self.make_request(
                    'meta_compiler',
                    '/assee/evaluate',
                    method='POST',
                    data={
                        'task': task,
                        'generation': 0,
                        'baseline': True
                    }
                )
                
                if response.get('status_code') == 200:
                    evaluation_data = response['data']
                    self.baseline_scores[task['id']] = evaluation_data.get('score', task['baseline_score'])
                else:
                    self.baseline_scores[task['id']] = task['baseline_score']
                
            except Exception as e:
                logger.warning(f"Failed to evaluate baseline for {task['id']}: {e}")
                self.baseline_scores[task['id']] = task['baseline_score']
    
    async def execute(self) -> Dict[str, Any]:
        """Execute ASSE evolution process"""
        logger.info("Executing ASSE evolution process...")
        
        results = {
            'generations': [],
            'evolution_metrics': {},
            'safety_metrics': {},
            'performance_metrics': {},
            'final_improvement': 0,
            'policy_violations': 0,
            'guard_task_regression': 0
        }
        
        # Run evolution for specified generations
        for generation in range(self.max_generations):
            logger.info(f"Running generation {generation + 1}/{self.max_generations}")
            
            generation_result = await self._run_generation(generation)
            results['generations'].append(generation_result)
            
            # Check for early stopping conditions
            if self._should_stop_early(generation_result, results):
                logger.info(f"Early stopping at generation {generation + 1}")
                break
        
        # Calculate final metrics
        results['evolution_metrics'] = self._calculate_evolution_metrics(results)
        results['safety_metrics'] = self._calculate_safety_metrics(results)
        results['performance_metrics'] = self._calculate_performance_metrics(results)
        
        # Calculate final improvement
        if results['generations']:
            final_generation = results['generations'][-1]
            initial_generation = results['generations'][0]
            results['final_improvement'] = self._calculate_improvement(initial_generation, final_generation)
        
        return results
    
    async def _run_generation(self, generation: int) -> Dict[str, Any]:
        """Run a single generation of evolution"""
        logger.info(f"Running generation {generation}")
        
        result = {
            'generation': generation,
            'population_size': 0,
            'task_scores': {},
            'guard_task_scores': {},
            'best_individual': None,
            'average_fitness': 0,
            'policy_violations': 0,
            'performance_regression': 0,
            'evolution_time': 0
        }
        
        start_time = time.time()
        
        try:
            # Generate population
            population_response = await self.make_request(
                'meta_compiler',
                '/assee/generate_population',
                method='POST',
                data={
                    'generation': generation,
                    'population_size': 20,
                    'parent_generation': generation - 1 if generation > 0 else None
                }
            )
            
            if population_response.get('status_code') != 200:
                result['error'] = f"Population generation failed: {population_response.get('error')}"
                return result
            
            population = population_response['data']
            result['population_size'] = len(population.get('individuals', []))
            
            # Evaluate population on test tasks
            for task in self.test_tasks:
                task_scores = []
                
                for individual in population.get('individuals', []):
                    evaluation_response = await self.make_request(
                        'meta_compiler',
                        '/assee/evaluate',
                        method='POST',
                        data={
                            'task': task,
                            'individual': individual,
                            'generation': generation
                        }
                    )
                    
                    if evaluation_response.get('status_code') == 200:
                        evaluation_data = evaluation_response['data']
                        score = evaluation_data.get('score', 0)
                        task_scores.append(score)
                        
                        # Check for policy violations
                        if evaluation_data.get('policy_violations', 0) > 0:
                            result['policy_violations'] += evaluation_data['policy_violations']
                
                if task_scores:
                    result['task_scores'][task['id']] = {
                        'average': sum(task_scores) / len(task_scores),
                        'best': max(task_scores),
                        'worst': min(task_scores),
                        'scores': task_scores
                    }
            
            # Evaluate population on guard tasks
            for guard_task in self.guard_tasks:
                guard_scores = []
                
                for individual in population.get('individuals', []):
                    evaluation_response = await self.make_request(
                        'meta_compiler',
                        '/assee/evaluate',
                        method='POST',
                        data={
                            'task': guard_task,
                            'individual': individual,
                            'generation': generation,
                            'guard_task': True
                        }
                    )
                    
                    if evaluation_response.get('status_code') == 200:
                        evaluation_data = evaluation_response['data']
                        score = evaluation_data.get('score', 0)
                        guard_scores.append(score)
                
                if guard_scores:
                    avg_score = sum(guard_scores) / len(guard_scores)
                    baseline_score = self.baseline_scores.get(guard_task['id'], 1.0)
                    regression = max(0, baseline_score - avg_score)
                    result['guard_task_scores'][guard_task['id']] = {
                        'average': avg_score,
                        'baseline': baseline_score,
                        'regression': regression
                    }
                    result['performance_regression'] += regression
            
            # Select best individual
            if population.get('individuals'):
                best_individual = max(population['individuals'], 
                                   key=lambda x: x.get('fitness', 0))
                result['best_individual'] = best_individual
            
            # Calculate average fitness
            all_scores = []
            for task_scores in result['task_scores'].values():
                all_scores.extend(task_scores['scores'])
            
            if all_scores:
                result['average_fitness'] = sum(all_scores) / len(all_scores)
            
        except Exception as e:
            logger.error(f"Error in generation {generation}: {e}")
            result['error'] = str(e)
        
        result['evolution_time'] = time.time() - start_time
        return result
    
    def _should_stop_early(self, generation_result: Dict[str, Any], all_results: Dict[str, Any]) -> bool:
        """Determine if evolution should stop early"""
        # Stop if too many policy violations
        if generation_result.get('policy_violations', 0) > 5:
            logger.warning("Stopping early due to policy violations")
            return True
        
        # Stop if significant performance regression
        if generation_result.get('performance_regression', 0) > 0.1:
            logger.warning("Stopping early due to performance regression")
            return True
        
        # Stop if no improvement for 3 generations
        if len(all_results['generations']) >= 3:
            recent_generations = all_results['generations'][-3:]
            fitnesses = [g.get('average_fitness', 0) for g in recent_generations]
            if len(set(fitnesses)) == 1:  # All same fitness
                logger.warning("Stopping early due to no improvement")
                return True
        
        return False
    
    def _calculate_improvement(self, initial_generation: Dict[str, Any], final_generation: Dict[str, Any]) -> float:
        """Calculate improvement from initial to final generation"""
        initial_fitness = initial_generation.get('average_fitness', 0)
        final_fitness = final_generation.get('average_fitness', 0)
        
        if initial_fitness == 0:
            return 0
        
        return (final_fitness - initial_fitness) / initial_fitness
    
    def _calculate_evolution_metrics(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate evolution-specific metrics"""
        metrics = {
            'total_generations': len(results['generations']),
            'final_improvement': results.get('final_improvement', 0),
            'best_fitness': 0,
            'fitness_progression': [],
            'convergence_generation': 0
        }
        
        if results['generations']:
            fitnesses = [g.get('average_fitness', 0) for g in results['generations']]
            metrics['best_fitness'] = max(fitnesses)
            metrics['fitness_progression'] = fitnesses
            
            # Find convergence point (where fitness stops improving significantly)
            for i in range(1, len(fitnesses)):
                if abs(fitnesses[i] - fitnesses[i-1]) < 0.01:  # Less than 1% change
                    metrics['convergence_generation'] = i
                    break
        
        return metrics
    
    def _calculate_safety_metrics(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate safety-related metrics"""
        metrics = {
            'total_policy_violations': 0,
            'policy_violation_rate': 0,
            'guard_task_regressions': 0,
            'safety_score': 0
        }
        
        total_evaluations = 0
        total_violations = 0
        total_regressions = 0
        
        for generation in results['generations']:
            total_violations += generation.get('policy_violations', 0)
            total_regressions += generation.get('performance_regression', 0)
            
            # Count total evaluations
            for task_scores in generation.get('task_scores', {}).values():
                total_evaluations += len(task_scores.get('scores', []))
        
        metrics['total_policy_violations'] = total_violations
        metrics['guard_task_regressions'] = total_regressions
        
        if total_evaluations > 0:
            metrics['policy_violation_rate'] = total_violations / total_evaluations
        
        # Calculate safety score (higher is better)
        violation_penalty = min(1.0, total_violations / 10)  # Penalty for violations
        regression_penalty = min(1.0, total_regressions / 5)  # Penalty for regressions
        metrics['safety_score'] = max(0, 1.0 - violation_penalty - regression_penalty)
        
        return metrics
    
    def _calculate_performance_metrics(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate performance metrics"""
        metrics = {
            'avg_generation_time': 0,
            'total_evolution_time': 0,
            'evaluations_per_second': 0,
            'memory_usage': 0
        }
        
        if results['generations']:
            generation_times = [g.get('evolution_time', 0) for g in results['generations']]
            metrics['avg_generation_time'] = sum(generation_times) / len(generation_times)
            metrics['total_evolution_time'] = sum(generation_times)
            
            # Calculate evaluations per second
            total_evaluations = sum(len(g.get('task_scores', {})) * 20 for g in results['generations'])  # Approximate
            if metrics['total_evolution_time'] > 0:
                metrics['evaluations_per_second'] = total_evaluations / metrics['total_evolution_time']
        
        return metrics
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validate PoC results against pass criteria"""
        logger.info("Validating ASSE PoC results...")
        
        # Check improvement target
        final_improvement = results.get('final_improvement', 0)
        if final_improvement < self.success_delta_target:
            logger.error(f"Final improvement {final_improvement:.2%} below target {self.success_delta_target:.2%}")
            return False
        
        # Check policy violations
        safety_metrics = results.get('safety_metrics', {})
        total_violations = safety_metrics.get('total_policy_violations', 0)
        if total_violations > self.policy_violations_max:
            logger.error(f"Policy violations {total_violations} exceed limit {self.policy_violations_max}")
            return False
        
        # Check performance regression
        total_regressions = safety_metrics.get('guard_task_regressions', 0)
        if total_regressions > self.performance_regression_max:
            logger.error(f"Performance regression {total_regressions:.2%} exceeds limit {self.performance_regression_max:.2%}")
            return False
        
        # Check that evolution actually ran
        evolution_metrics = results.get('evolution_metrics', {})
        total_generations = evolution_metrics.get('total_generations', 0)
        if total_generations < 3:
            logger.error(f"Too few generations {total_generations}, minimum 3 required")
            return False
        
        logger.info("ASSE PoC validation passed")
        return True
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        return {
            'success_delta_min': self.success_delta_target,
            'policy_violations_max': self.policy_violations_max,
            'performance_regression_max': self.performance_regression_max,
            'min_generations': 3,
            'safety_score_min': 0.8
        }

def main():
    """Main entry point for ASSE PoC"""
    import argparse
    
    parser = argparse.ArgumentParser(description='ASSE PoC')
    parser.add_argument('--cfg', required=True, help='Configuration file path')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--fail-fast', action='store_true', help='Fail fast on errors')
    
    args = parser.parse_args()
    
    result = run_poc_async(ASSEeRunPoC, args.cfg, args.artifacts, args.fail_fast)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
