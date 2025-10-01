"""
Adaptive UI/UX Latency PoC
Tests auto-generated task dashboards with PromQL proxy parity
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

class UIGenPoC(BasePoCRunner):
    """PoC for Adaptive UI/UX Latency testing"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        super().__init__(config_path, artifacts_dir, fail_fast)
        self.ui_gate_parity_target = 1.0  # 100% UI-Gate parity
        self.tti_p95_max = 0.6  # 600ms max TTI
        self.chart_render_max = 1.5  # 1.5s max chart render time
        
        # Test dashboard scenarios
        self.dashboard_scenarios = [
            {
                "id": "dashboard_001",
                "name": "System Overview Dashboard",
                "description": "High-level system metrics and health indicators",
                "panels": [
                    {
                        "type": "stat",
                        "title": "Total Requests",
                        "query": "sum(rate(http_requests_total[5m]))",
                        "expected_metrics": ["http_requests_total"]
                    },
                    {
                        "type": "graph",
                        "title": "Response Time",
                        "query": "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))",
                        "expected_metrics": ["http_request_duration_seconds"]
                    },
                    {
                        "type": "table",
                        "title": "Top Endpoints",
                        "query": "topk(10, sum(rate(http_requests_total[5m])) by (endpoint))",
                        "expected_metrics": ["http_requests_total"]
                    }
                ]
            },
            {
                "id": "dashboard_002",
                "name": "Performance Dashboard",
                "description": "Detailed performance metrics and trends",
                "panels": [
                    {
                        "type": "graph",
                        "title": "CPU Usage",
                        "query": "100 - (avg(rate(node_cpu_seconds_total{mode=\"idle\"}[5m])) * 100)",
                        "expected_metrics": ["node_cpu_seconds_total"]
                    },
                    {
                        "type": "graph",
                        "title": "Memory Usage",
                        "query": "(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100",
                        "expected_metrics": ["node_memory_MemAvailable_bytes", "node_memory_MemTotal_bytes"]
                    },
                    {
                        "type": "graph",
                        "title": "Disk I/O",
                        "query": "rate(node_disk_io_time_seconds_total[5m])",
                        "expected_metrics": ["node_disk_io_time_seconds_total"]
                    }
                ]
            },
            {
                "id": "dashboard_003",
                "name": "Error Analysis Dashboard",
                "description": "Error rates and failure analysis",
                "panels": [
                    {
                        "type": "stat",
                        "title": "Error Rate",
                        "query": "sum(rate(http_requests_total{status=~\"5..\"}[5m])) / sum(rate(http_requests_total[5m])) * 100",
                        "expected_metrics": ["http_requests_total"]
                    },
                    {
                        "type": "graph",
                        "title": "Error Trends",
                        "query": "sum(rate(http_requests_total{status=~\"5..\"}[5m])) by (status)",
                        "expected_metrics": ["http_requests_total"]
                    },
                    {
                        "type": "table",
                        "title": "Recent Errors",
                        "query": "topk(20, sum(rate(http_requests_total{status=~\"5..\"}[5m])) by (endpoint, status))",
                        "expected_metrics": ["http_requests_total"]
                    }
                ]
            },
            {
                "id": "dashboard_004",
                "name": "Business Metrics Dashboard",
                "description": "Business KPIs and user metrics",
                "panels": [
                    {
                        "type": "stat",
                        "title": "Active Users",
                        "query": "sum(active_users_total)",
                        "expected_metrics": ["active_users_total"]
                    },
                    {
                        "type": "graph",
                        "title": "Revenue",
                        "query": "sum(rate(revenue_total[1h]))",
                        "expected_metrics": ["revenue_total"]
                    },
                    {
                        "type": "graph",
                        "title": "Conversion Rate",
                        "query": "sum(rate(conversions_total[5m])) / sum(rate(visits_total[5m])) * 100",
                        "expected_metrics": ["conversions_total", "visits_total"]
                    }
                ]
            },
            {
                "id": "dashboard_005",
                "name": "Custom Task Dashboard",
                "description": "Dynamically generated dashboard for specific task",
                "panels": [
                    {
                        "type": "graph",
                        "title": "Task Completion Rate",
                        "query": "sum(rate(tasks_completed_total[5m])) / sum(rate(tasks_started_total[5m])) * 100",
                        "expected_metrics": ["tasks_completed_total", "tasks_started_total"]
                    },
                    {
                        "type": "stat",
                        "title": "Queue Depth",
                        "query": "sum(queue_depth)",
                        "expected_metrics": ["queue_depth"]
                    },
                    {
                        "type": "graph",
                        "title": "Processing Time",
                        "query": "histogram_quantile(0.95, rate(task_duration_seconds_bucket[5m]))",
                        "expected_metrics": ["task_duration_seconds"]
                    }
                ]
            }
        ]
    
    async def setup(self) -> bool:
        """Setup UI generation test environment"""
        logger.info("Setting up Adaptive UI test environment...")
        
        try:
            # Verify UI service is running
            response = await self.make_request('ui-ux-engine', '/health')
            if response.get('status_code') != 200:
                logger.error("UI service not available")
                return False
            
            # Verify Prometheus is available
            prometheus_response = await self.make_request('router', '/health')  # Using router as Prometheus proxy
            if prometheus_response.get('status_code') != 200:
                logger.error("Prometheus proxy not available")
                return False
            
            # Initialize UI generation service
            ui_config = {
                'prometheus_url': 'http://localhost:9090',
                'grafana_url': 'http://localhost:3001',
                'auto_refresh_interval': 30,
                'cache_ttl': 300,
                'max_panels_per_dashboard': 20
            }
            
            config_response = await self.make_request(
                'ui-ux-engine',
                '/configure',
                method='POST',
                data=ui_config
            )
            
            if config_response.get('status_code') != 200:
                logger.error(f"Failed to configure UI service: {config_response.get('error')}")
                return False
            
            # Initialize test metrics
            await self._initialize_test_metrics()
            
            logger.info("Adaptive UI test environment ready")
            return True
            
        except Exception as e:
            logger.error(f"Setup failed: {e}")
            return False
    
    async def _initialize_test_metrics(self):
        """Initialize test metrics in Prometheus"""
        logger.info("Initializing test metrics...")
        
        # Generate sample metrics for testing
        test_metrics = [
            {
                'name': 'http_requests_total',
                'type': 'counter',
                'labels': {'method': 'GET', 'endpoint': '/api/users', 'status': '200'},
                'value': 1000
            },
            {
                'name': 'http_requests_total',
                'type': 'counter',
                'labels': {'method': 'POST', 'endpoint': '/api/users', 'status': '201'},
                'value': 500
            },
            {
                'name': 'http_requests_total',
                'type': 'counter',
                'labels': {'method': 'GET', 'endpoint': '/api/orders', 'status': '200'},
                'value': 800
            },
            {
                'name': 'http_requests_total',
                'type': 'counter',
                'labels': {'method': 'GET', 'endpoint': '/api/orders', 'status': '500'},
                'value': 50
            },
            {
                'name': 'http_request_duration_seconds',
                'type': 'histogram',
                'labels': {'endpoint': '/api/users'},
                'value': 0.1
            },
            {
                'name': 'node_cpu_seconds_total',
                'type': 'counter',
                'labels': {'mode': 'idle', 'cpu': '0'},
                'value': 1000
            },
            {
                'name': 'node_memory_MemAvailable_bytes',
                'type': 'gauge',
                'labels': {'instance': 'localhost:9100'},
                'value': 8000000000
            },
            {
                'name': 'node_memory_MemTotal_bytes',
                'type': 'gauge',
                'labels': {'instance': 'localhost:9100'},
                'value': 16000000000
            }
        ]
        
        # Send metrics to Prometheus (simulated)
        for metric in test_metrics:
            try:
                await self.make_request(
                    'router',
                    '/metrics/push',
                    method='POST',
                    data=metric
                )
            except Exception as e:
                logger.warning(f"Failed to push metric {metric['name']}: {e}")
    
    async def execute(self) -> Dict[str, Any]:
        """Execute adaptive UI generation tests"""
        logger.info("Executing Adaptive UI generation tests...")
        
        results = {
            'dashboard_tests': [],
            'parity_tests': [],
            'performance_tests': [],
            'ui_metrics': {},
            'overall_success_rate': 0
        }
        
        # Test dashboard generation
        logger.info("Testing dashboard generation...")
        for dashboard in self.dashboard_scenarios:
            dashboard_result = await self._test_dashboard_generation(dashboard)
            results['dashboard_tests'].append(dashboard_result)
        
        # Test UI-Gate parity
        logger.info("Testing UI-Gate parity...")
        parity_result = await self._test_ui_gate_parity()
        results['parity_tests'].append(parity_result)
        
        # Test performance metrics
        logger.info("Testing performance metrics...")
        performance_result = await self._test_performance_metrics()
        results['performance_tests'].append(performance_result)
        
        # Calculate UI metrics
        results['ui_metrics'] = self._calculate_ui_metrics(results)
        
        # Calculate overall success rate
        successful_dashboards = sum(1 for d in results['dashboard_tests'] if d['status'] == 'passed')
        results['overall_success_rate'] = successful_dashboards / len(results['dashboard_tests'])
        
        return results
    
    async def _test_dashboard_generation(self, dashboard: Dict[str, Any]) -> Dict[str, Any]:
        """Test generation of a single dashboard"""
        dashboard_id = dashboard['id']
        dashboard_name = dashboard['name']
        
        logger.info(f"Testing dashboard generation: {dashboard_name}")
        
        result = {
            'id': dashboard_id,
            'name': dashboard_name,
            'description': dashboard['description'],
            'status': 'failed',
            'panels': [],
            'generation_time': 0,
            'total_panels': len(dashboard['panels']),
            'successful_panels': 0,
            'error': None
        }
        
        try:
            start_time = time.time()
            
            # Generate dashboard
            generation_response = await self.make_request(
                'ui-ux-engine',
                '/dashboard/generate',
                method='POST',
                data={
                    'dashboard': dashboard,
                    'auto_refresh': True,
                    'include_alerts': True
                }
            )
            
            generation_time = time.time() - start_time
            result['generation_time'] = generation_time
            
            if generation_response.get('status_code') != 200:
                result['error'] = f"Dashboard generation failed: {generation_response.get('error')}"
                return result
            
            generated_dashboard = generation_response['data']
            
            # Test each panel
            for panel in dashboard['panels']:
                panel_result = await self._test_panel(panel, generated_dashboard)
                result['panels'].append(panel_result)
                
                if panel_result['status'] == 'passed':
                    result['successful_panels'] += 1
            
            # Determine overall status
            if result['successful_panels'] == result['total_panels']:
                result['status'] = 'passed'
            
        except Exception as e:
            logger.error(f"Error testing dashboard {dashboard_id}: {e}")
            result['error'] = str(e)
        
        return result
    
    async def _test_panel(self, panel: Dict[str, Any], generated_dashboard: Dict[str, Any]) -> Dict[str, Any]:
        """Test a single dashboard panel"""
        panel_result = {
            'type': panel['type'],
            'title': panel['title'],
            'query': panel['query'],
            'status': 'failed',
            'render_time': 0,
            'data_points': 0,
            'error': None
        }
        
        try:
            start_time = time.time()
            
            # Test panel rendering
            render_response = await self.make_request(
                'ui-ux-engine',
                '/panel/render',
                method='POST',
                data={
                    'panel': panel,
                    'dashboard_id': generated_dashboard.get('id'),
                    'time_range': {'start': 'now-1h', 'end': 'now'}
                }
            )
            
            render_time = time.time() - start_time
            panel_result['render_time'] = render_time
            
            if render_response.get('status_code') == 200:
                render_data = render_response['data']
                panel_result['data_points'] = render_data.get('data_points', 0)
                panel_result['status'] = 'passed'
            else:
                panel_result['error'] = f"Panel rendering failed: {render_response.get('error')}"
        
        except Exception as e:
            panel_result['error'] = str(e)
        
        return panel_result
    
    async def _test_ui_gate_parity(self) -> Dict[str, Any]:
        """Test UI-Gate parity (UI shows same data as gates)"""
        logger.info("Testing UI-Gate parity...")
        
        result = {
            'test_name': 'ui_gate_parity',
            'total_queries': 0,
            'matching_queries': 0,
            'parity_rate': 0,
            'parity_errors': [],
            'query_comparisons': []
        }
        
        # Test queries that should match between UI and gates
        test_queries = [
            {
                'name': 'request_rate',
                'query': 'sum(rate(http_requests_total[5m]))',
                'expected_metrics': ['http_requests_total']
            },
            {
                'name': 'error_rate',
                'query': 'sum(rate(http_requests_total{status=~\"5..\"}[5m])) / sum(rate(http_requests_total[5m]))',
                'expected_metrics': ['http_requests_total']
            },
            {
                'name': 'response_time_p95',
                'query': 'histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))',
                'expected_metrics': ['http_request_duration_seconds']
            }
        ]
        
        for query in test_queries:
            result['total_queries'] += 1
            
            try:
                # Get UI result
                ui_response = await self.make_request(
                    'ui-ux-engine',
                    '/query/execute',
                    method='POST',
                    data={
                        'query': query['query'],
                        'time_range': {'start': 'now-1h', 'end': 'now'}
                    }
                )
                
                # Get gate result (simulated)
                gate_response = await self.make_request(
                    'router',
                    '/gate/query',
                    method='POST',
                    data={
                        'query': query['query'],
                        'time_range': {'start': 'now-1h', 'end': 'now'}
                    }
                )
                
                if ui_response.get('status_code') == 200 and gate_response.get('status_code') == 200:
                    ui_data = ui_response['data']
                    gate_data = gate_response['data']
                    
                    # Compare results (simplified)
                    ui_value = ui_data.get('value', 0)
                    gate_value = gate_data.get('value', 0)
                    
                    comparison = {
                        'query_name': query['name'],
                        'ui_value': ui_value,
                        'gate_value': gate_value,
                        'difference': abs(ui_value - gate_value),
                        'matches': abs(ui_value - gate_value) < 0.01  # 1% tolerance
                    }
                    
                    result['query_comparisons'].append(comparison)
                    
                    if comparison['matches']:
                        result['matching_queries'] += 1
                    else:
                        result['parity_errors'].append(f"Query {query['name']} mismatch: UI={ui_value}, Gate={gate_value}")
                
            except Exception as e:
                result['parity_errors'].append(f"Query {query['name']} error: {e}")
        
        if result['total_queries'] > 0:
            result['parity_rate'] = result['matching_queries'] / result['total_queries']
        
        return result
    
    async def _test_performance_metrics(self) -> Dict[str, Any]:
        """Test UI performance metrics"""
        logger.info("Testing UI performance metrics...")
        
        result = {
            'test_name': 'ui_performance',
            'page_load_times': [],
            'chart_render_times': [],
            'tti_times': [],
            'avg_page_load_time': 0,
            'avg_chart_render_time': 0,
            'tti_p95': 0,
            'performance_errors': []
        }
        
        # Test page load times
        for i in range(10):  # Test 10 page loads
            try:
                start_time = time.time()
                
                page_response = await self.make_request(
                    'ui-ux-engine',
                    '/page/load',
                    method='POST',
                    data={
                        'dashboard_id': f'test_dashboard_{i}',
                        'include_panels': True
                    }
                )
                
                load_time = time.time() - start_time
                result['page_load_times'].append(load_time)
                
                if page_response.get('status_code') == 200:
                    page_data = page_response['data']
                    result['tti_times'].append(page_data.get('tti', load_time))
                
            except Exception as e:
                result['performance_errors'].append(f"Page load {i} error: {e}")
        
        # Test chart render times
        for i in range(20):  # Test 20 chart renders
            try:
                start_time = time.time()
                
                chart_response = await self.make_request(
                    'ui-ux-engine',
                    '/chart/render',
                    method='POST',
                    data={
                        'chart_type': 'line',
                        'query': 'sum(rate(http_requests_total[5m]))',
                        'time_range': {'start': 'now-1h', 'end': 'now'}
                    }
                )
                
                render_time = time.time() - start_time
                result['chart_render_times'].append(render_time)
                
            except Exception as e:
                result['performance_errors'].append(f"Chart render {i} error: {e}")
        
        # Calculate averages
        if result['page_load_times']:
            result['avg_page_load_time'] = sum(result['page_load_times']) / len(result['page_load_times'])
        
        if result['chart_render_times']:
            result['avg_chart_render_time'] = sum(result['chart_render_times']) / len(result['chart_render_times'])
        
        if result['tti_times']:
            sorted_tti = sorted(result['tti_times'])
            p95_index = int(0.95 * len(sorted_tti))
            result['tti_p95'] = sorted_tti[p95_index]
        
        return result
    
    def _calculate_ui_metrics(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate UI-specific metrics"""
        metrics = {
            'total_dashboards': len(results['dashboard_tests']),
            'successful_dashboards': 0,
            'total_panels': 0,
            'successful_panels': 0,
            'avg_generation_time': 0,
            'avg_render_time': 0,
            'parity_rate': 0,
            'performance_score': 0
        }
        
        # Dashboard metrics
        generation_times = []
        for dashboard in results['dashboard_tests']:
            if dashboard['status'] == 'passed':
                metrics['successful_dashboards'] += 1
            
            metrics['total_panels'] += dashboard['total_panels']
            metrics['successful_panels'] += dashboard['successful_panels']
            generation_times.append(dashboard['generation_time'])
        
        if generation_times:
            metrics['avg_generation_time'] = sum(generation_times) / len(generation_times)
        
        # Panel render times
        render_times = []
        for dashboard in results['dashboard_tests']:
            for panel in dashboard['panels']:
                if panel['render_time'] > 0:
                    render_times.append(panel['render_time'])
        
        if render_times:
            metrics['avg_render_time'] = sum(render_times) / len(render_times)
        
        # Parity metrics
        if results['parity_tests']:
            parity_test = results['parity_tests'][0]
            metrics['parity_rate'] = parity_test.get('parity_rate', 0)
        
        # Performance metrics
        if results['performance_tests']:
            perf_test = results['performance_tests'][0]
            tti_p95 = perf_test.get('tti_p95', 0)
            chart_render_avg = perf_test.get('avg_chart_render_time', 0)
            
            # Calculate performance score (higher is better)
            tti_score = max(0, 1 - (tti_p95 / self.tti_p95_max))
            chart_score = max(0, 1 - (chart_render_avg / self.chart_render_max))
            metrics['performance_score'] = (tti_score + chart_score) / 2
        
        return metrics
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validate PoC results against pass criteria"""
        logger.info("Validating Adaptive UI PoC results...")
        
        # Check UI-Gate parity
        if results['parity_tests']:
            parity_test = results['parity_tests'][0]
            parity_rate = parity_test.get('parity_rate', 0)
            if parity_rate < self.ui_gate_parity_target:
                logger.error(f"UI-Gate parity rate {parity_rate:.2%} below target {self.ui_gate_parity_target:.2%}")
                return False
        
        # Check TTI performance
        if results['performance_tests']:
            perf_test = results['performance_tests'][0]
            tti_p95 = perf_test.get('tti_p95', float('inf'))
            if tti_p95 > self.tti_p95_max:
                logger.error(f"TTI P95 {tti_p95:.3f}s exceeds limit {self.tti_p95_max:.3f}s")
                return False
        
        # Check chart render performance
        ui_metrics = results.get('ui_metrics', {})
        avg_render_time = ui_metrics.get('avg_render_time', 0)
        if avg_render_time > self.chart_render_max:
            logger.error(f"Average chart render time {avg_render_time:.3f}s exceeds limit {self.chart_render_max:.3f}s")
            return False
        
        # Check overall success rate
        overall_success_rate = results.get('overall_success_rate', 0)
        if overall_success_rate < 0.8:  # 80% success rate target
            logger.error(f"Overall success rate {overall_success_rate:.2%} below 80%")
            return False
        
        logger.info("Adaptive UI PoC validation passed")
        return True
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        return {
            'ui_gate_parity_min': self.ui_gate_parity_target,
            'tti_p95_max': self.tti_p95_max,
            'chart_render_max': self.chart_render_max,
            'overall_success_rate_min': 0.8,
            'min_dashboards_tested': 5,
            'performance_score_min': 0.7
        }

def main():
    """Main entry point for Adaptive UI PoC"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Adaptive UI PoC')
    parser.add_argument('--cfg', required=True, help='Configuration file path')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--fail-fast', action='store_true', help='Fail fast on errors')
    
    args = parser.parse_args()
    
    result = run_poc_async(UIGenPoC, args.cfg, args.artifacts, args.fail_fast)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
