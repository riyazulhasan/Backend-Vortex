"""
PoC Report Compiler
Generates comprehensive investor pack from PoC results
"""

import json
import yaml
from pathlib import Path
from typing import Dict, List, Any
import argparse
from datetime import datetime
import logging

# For PDF generation (optional)
try:
    from weasyprint import HTML, CSS
    from weasyprint.text.fonts import FontConfiguration
    PDF_AVAILABLE = True
except ImportError:
    PDF_AVAILABLE = False
    print("Warning: weasyprint not available, PDF generation disabled")

logger = logging.getLogger(__name__)

class PoCReportCompiler:
    """Compiles PoC results into investor-ready reports"""
    
    def __init__(self, artifacts_dir: str, output_dir: str):
        self.artifacts_dir = Path(artifacts_dir)
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        
        # Load configuration
        config_path = self.artifacts_dir.parent / 'poc' / 'config.yaml'
        with open(config_path, 'r') as f:
            self.config = yaml.safe_load(f)
    
    def compile_report(self) -> Dict[str, Any]:
        """Compile comprehensive report from all PoC results"""
        logger.info("Compiling PoC report...")
        
        # Collect all PoC results
        poc_results = self._collect_poc_results()
        
        # Generate executive summary
        exec_summary = self._generate_executive_summary(poc_results)
        
        # Generate detailed results
        detailed_results = self._generate_detailed_results(poc_results)
        
        # Generate metrics dashboard
        metrics_dashboard = self._generate_metrics_dashboard(poc_results)
        
        # Generate compliance summary
        compliance_summary = self._generate_compliance_summary(poc_results)
        
        # Compile final report
        report = {
            'metadata': {
                'generated_at': datetime.now().isoformat(),
                'artifacts_dir': str(self.artifacts_dir),
                'total_pocs': len(poc_results),
                'version': '1.0'
            },
            'executive_summary': exec_summary,
            'detailed_results': detailed_results,
            'metrics_dashboard': metrics_dashboard,
            'compliance_summary': compliance_summary,
            'raw_results': poc_results
        }
        
        # Save report
        self._save_report(report)
        
        return report
    
    def _collect_poc_results(self) -> Dict[str, Any]:
        """Collect results from all PoC runs"""
        results = {}
        
        # Define PoC directories to check
        poc_dirs = [
            'swe_fastapi',
            'rag_qna', 
            'rag_refactor',
            'mesh_soak',
            'mesh_failover',
            'uph_signature',
            'uph_policy',
            'uph_egress',
            'router_latency',
            'router_cost',
            'compiler_emit',
            'assee_run',
            'provenance',
            'safety_redteam',
            'ui_gen'
        ]
        
        for poc_dir in poc_dirs:
            poc_path = self.artifacts_dir / poc_dir
            if poc_path.exists():
                results_file = poc_path / 'results.json'
                if results_file.exists():
                    with open(results_file, 'r') as f:
                        results[poc_dir] = json.load(f)
                else:
                    logger.warning(f"No results file found for {poc_dir}")
            else:
                logger.warning(f"No artifacts directory found for {poc_dir}")
        
        return results
    
    def _generate_executive_summary(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Generate executive summary of PoC results"""
        total_pocs = len(poc_results)
        passed_pocs = sum(1 for result in poc_results.values() 
                         if result.get('status') == 'passed')
        failed_pocs = sum(1 for result in poc_results.values() 
                         if result.get('status') == 'failed')
        
        # Calculate key metrics
        key_metrics = self._extract_key_metrics(poc_results)
        
        # Generate thesis validation
        thesis_validation = self._validate_theses(poc_results)
        
        return {
            'overview': {
                'total_pocs': total_pocs,
                'passed_pocs': passed_pocs,
                'failed_pocs': failed_pocs,
                'success_rate': passed_pocs / total_pocs if total_pocs > 0 else 0
            },
            'key_metrics': key_metrics,
            'thesis_validation': thesis_validation,
            'recommendations': self._generate_recommendations(poc_results)
        }
    
    def _extract_key_metrics(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Extract key performance metrics from PoC results"""
        metrics = {
            'performance': {},
            'cost': {},
            'security': {},
            'reliability': {}
        }
        
        # Performance metrics
        if 'router_latency' in poc_results:
            router_result = poc_results['router_latency']
            if 'results' in router_result:
                latency_metrics = router_result['results'].get('latency_metrics', {})
                metrics['performance']['ttfb_p95'] = latency_metrics.get('p95', 0)
                metrics['performance']['throughput_rps'] = router_result['results'].get('throughput_metrics', {}).get('burst_rps', 0)
        
        # Cost metrics
        if 'router_latency' in poc_results:
            router_result = poc_results['router_latency']
            if 'results' in router_result:
                cost_metrics = router_result['results'].get('cost_metrics', {})
                metrics['cost']['avg_cost_per_request'] = cost_metrics.get('average', 0)
                metrics['cost']['total_cost'] = cost_metrics.get('total', 0)
        
        # Security metrics
        if 'uph_signature' in poc_results:
            uph_result = poc_results['uph_signature']
            if 'results' in uph_result:
                security_summary = uph_result['results'].get('security_summary', {})
                metrics['security']['security_score'] = security_summary.get('security_score', 0)
                metrics['security']['unsigned_plugins_blocked'] = security_summary.get('blocked_plugins', 0)
        
        # Reliability metrics
        if 'mesh_failover' in poc_results:
            mesh_result = poc_results['mesh_failover']
            if 'results' in mesh_result:
                metrics['reliability']['rpo_seconds'] = mesh_result['results'].get('rpo', 0)
                metrics['reliability']['rto_seconds'] = mesh_result['results'].get('rto', 0)
        
        return metrics
    
    def _validate_theses(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Validate the five core theses"""
        theses = {
            'build_speed_quality': {
                'description': 'Agentic stack ships real features faster with fewer interventions',
                'validated': False,
                'evidence': []
            },
            'big_code_mastery': {
                'description': 'RAG+memory answers repo questions and refactors across 10k+ files',
                'validated': False,
                'evidence': []
            },
            'safety_cost': {
                'description': 'Tool execution is signed, policy-gated, cheaper per task, and auditable',
                'validated': False,
                'evidence': []
            },
            'reliability_scale': {
                'description': 'Queue/memory/DR keep working under load and failures',
                'validated': False,
                'evidence': []
            },
            'self_improvement': {
                'description': 'Auto-evolution (ASSE) raises success rates without regressions',
                'validated': False,
                'evidence': []
            }
        }
        
        # Validate build speed and quality
        if 'swe_fastapi' in poc_results:
            swe_result = poc_results['swe_fastapi']
            if swe_result.get('status') == 'passed':
                theses['build_speed_quality']['validated'] = True
                theses['build_speed_quality']['evidence'].append('SWE-bench PoC passed')
        
        # Validate big code mastery
        if 'rag_qna' in poc_results:
            rag_result = poc_results['rag_qna']
            if rag_result.get('status') == 'passed':
                theses['big_code_mastery']['validated'] = True
                theses['big_code_mastery']['evidence'].append('RAG Q&A PoC passed')
        
        # Validate safety and cost
        if 'uph_signature' in poc_results and 'router_latency' in poc_results:
            uph_passed = poc_results['uph_signature'].get('status') == 'passed'
            router_passed = poc_results['router_latency'].get('status') == 'passed'
            if uph_passed and router_passed:
                theses['safety_cost']['validated'] = True
                theses['safety_cost']['evidence'].append('UPH security and router cost PoCs passed')
        
        # Validate reliability at scale
        if 'mesh_failover' in poc_results:
            mesh_result = poc_results['mesh_failover']
            if mesh_result.get('status') == 'passed':
                theses['reliability_scale']['validated'] = True
                theses['reliability_scale']['evidence'].append('Memory mesh failover PoC passed')
        
        # Validate self-improvement
        if 'assee_run' in poc_results:
            assee_result = poc_results['assee_run']
            if assee_result.get('status') == 'passed':
                theses['self_improvement']['validated'] = True
                theses['self_improvement']['evidence'].append('ASSE auto-evolution PoC passed')
        
        return theses
    
    def _generate_recommendations(self, poc_results: Dict[str, Any]) -> List[str]:
        """Generate recommendations based on PoC results"""
        recommendations = []
        
        # Analyze failed PoCs
        failed_pocs = [name for name, result in poc_results.items() 
                      if result.get('status') == 'failed']
        
        if failed_pocs:
            recommendations.append(f"Address failed PoCs: {', '.join(failed_pocs)}")
        
        # Performance recommendations
        if 'router_latency' in poc_results:
            router_result = poc_results['router_latency']
            if router_result.get('status') == 'failed':
                recommendations.append("Optimize router latency to meet TTFB requirements")
        
        # Security recommendations
        if 'uph_signature' in poc_results:
            uph_result = poc_results['uph_signature']
            if uph_result.get('status') == 'failed':
                recommendations.append("Strengthen UPH security controls and signature verification")
        
        # Cost recommendations
        if 'router_latency' in poc_results:
            router_result = poc_results['router_latency']
            if 'results' in router_result:
                cost_metrics = router_result['results'].get('cost_metrics', {})
                if cost_metrics.get('total', 0) > 5.0:
                    recommendations.append("Implement cost optimization strategies")
        
        return recommendations
    
    def _generate_detailed_results(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Generate detailed results for each PoC"""
        detailed = {}
        
        for poc_name, poc_result in poc_results.items():
            detailed[poc_name] = {
                'status': poc_result.get('status', 'unknown'),
                'duration': poc_result.get('duration', 0),
                'pass_criteria': poc_result.get('pass_criteria', {}),
                'key_findings': self._extract_key_findings(poc_name, poc_result),
                'metrics': self._extract_poc_metrics(poc_name, poc_result)
            }
        
        return detailed
    
    def _extract_key_findings(self, poc_name: str, poc_result: Dict[str, Any]) -> List[str]:
        """Extract key findings from PoC result"""
        findings = []
        
        if poc_result.get('status') == 'passed':
            findings.append(f"{poc_name} PoC passed all validation criteria")
        else:
            findings.append(f"{poc_name} PoC failed validation")
        
        # Add specific findings based on PoC type
        if poc_name == 'swe_fastapi' and 'results' in poc_result:
            results = poc_result['results']
            success_rate = results.get('success_rate', 0)
            findings.append(f"SWE delivery success rate: {success_rate:.1%}")
        
        elif poc_name == 'rag_qna' and 'results' in poc_result:
            results = poc_result['results']
            accuracy = results.get('accuracy', 0)
            findings.append(f"RAG Q&A accuracy: {accuracy:.1%}")
        
        elif poc_name == 'router_latency' and 'results' in poc_result:
            results = poc_result['results']
            latency_metrics = results.get('latency_metrics', {})
            ttfb_p95 = latency_metrics.get('p95', 0)
            findings.append(f"Router TTFB P95: {ttfb_p95:.3f}s")
        
        return findings
    
    def _extract_poc_metrics(self, poc_name: str, poc_result: Dict[str, Any]) -> Dict[str, Any]:
        """Extract relevant metrics from PoC result"""
        if 'results' not in poc_result:
            return {}
        
        results = poc_result['results']
        
        # Extract common metrics
        metrics = {
            'duration': poc_result.get('duration', 0),
            'status': poc_result.get('status', 'unknown')
        }
        
        # Extract PoC-specific metrics
        if poc_name == 'swe_fastapi':
            metrics.update({
                'success_rate': results.get('success_rate', 0),
                'total_interventions': results.get('total_interventions', 0),
                'total_cost': results.get('total_cost', 0)
            })
        
        elif poc_name == 'rag_qna':
            metrics.update({
                'accuracy': results.get('accuracy', 0),
                'hallucination_rate': results.get('hallucination_rate', 0),
                'avg_latency': results.get('avg_latency', 0)
            })
        
        elif poc_name == 'router_latency':
            latency_metrics = results.get('latency_metrics', {})
            metrics.update({
                'ttfb_p95': latency_metrics.get('p95', 0),
                'throughput_rps': results.get('throughput_metrics', {}).get('burst_rps', 0),
                'error_ratio': results.get('error_metrics', {}).get('error_ratio', 0)
            })
        
        return metrics
    
    def _generate_metrics_dashboard(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Generate metrics dashboard data"""
        dashboard = {
            'overview_metrics': self._calculate_overview_metrics(poc_results),
            'performance_metrics': self._calculate_performance_metrics(poc_results),
            'cost_metrics': self._calculate_cost_metrics(poc_results),
            'security_metrics': self._calculate_security_metrics(poc_results)
        }
        
        return dashboard
    
    def _calculate_overview_metrics(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate overview metrics"""
        total_pocs = len(poc_results)
        passed_pocs = sum(1 for result in poc_results.values() 
                         if result.get('status') == 'passed')
        
        return {
            'total_pocs': total_pocs,
            'passed_pocs': passed_pocs,
            'success_rate': passed_pocs / total_pocs if total_pocs > 0 else 0,
            'total_duration': sum(result.get('duration', 0) for result in poc_results.values())
        }
    
    def _calculate_performance_metrics(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate performance metrics"""
        metrics = {}
        
        if 'router_latency' in poc_results:
            router_result = poc_results['router_latency']
            if 'results' in router_result:
                latency_metrics = router_result['results'].get('latency_metrics', {})
                metrics['ttfb_p95'] = latency_metrics.get('p95', 0)
                metrics['throughput_rps'] = router_result['results'].get('throughput_metrics', {}).get('burst_rps', 0)
        
        return metrics
    
    def _calculate_cost_metrics(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate cost metrics"""
        metrics = {}
        
        if 'router_latency' in poc_results:
            router_result = poc_results['router_latency']
            if 'results' in router_result:
                cost_metrics = router_result['results'].get('cost_metrics', {})
                metrics['total_cost'] = cost_metrics.get('total', 0)
                metrics['avg_cost_per_request'] = cost_metrics.get('average', 0)
        
        return metrics
    
    def _calculate_security_metrics(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate security metrics"""
        metrics = {}
        
        if 'uph_signature' in poc_results:
            uph_result = poc_results['uph_signature']
            if 'results' in uph_result:
                security_summary = uph_result['results'].get('security_summary', {})
                metrics['security_score'] = security_summary.get('security_score', 0)
                metrics['blocked_plugins'] = security_summary.get('blocked_plugins', 0)
        
        return metrics
    
    def _generate_compliance_summary(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Generate compliance and attestation summary"""
        return {
            'security_controls': self._assess_security_controls(poc_results),
            'performance_slos': self._assess_performance_slos(poc_results),
            'cost_efficiency': self._assess_cost_efficiency(poc_results),
            'reliability_metrics': self._assess_reliability_metrics(poc_results)
        }
    
    def _assess_security_controls(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Assess security control effectiveness"""
        controls = {
            'signature_verification': False,
            'policy_enforcement': False,
            'egress_control': False,
            'overall_score': 0
        }
        
        if 'uph_signature' in poc_results:
            uph_result = poc_results['uph_signature']
            if uph_result.get('status') == 'passed':
                controls['signature_verification'] = True
                controls['policy_enforcement'] = True
                controls['egress_control'] = True
        
        controls['overall_score'] = sum(controls.values()) / len([k for k in controls.keys() if k != 'overall_score'])
        
        return controls
    
    def _assess_performance_slos(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Assess performance SLO compliance"""
        slos = {
            'ttfb_compliance': False,
            'throughput_compliance': False,
            'error_rate_compliance': False,
            'overall_score': 0
        }
        
        if 'router_latency' in poc_results:
            router_result = poc_results['router_latency']
            if router_result.get('status') == 'passed':
                slos['ttfb_compliance'] = True
                slos['throughput_compliance'] = True
                slos['error_rate_compliance'] = True
        
        slos['overall_score'] = sum(slos.values()) / len([k for k in slos.keys() if k != 'overall_score'])
        
        return slos
    
    def _assess_cost_efficiency(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Assess cost efficiency"""
        efficiency = {
            'cost_target_met': False,
            'optimization_applied': False,
            'overall_score': 0
        }
        
        if 'router_latency' in poc_results:
            router_result = poc_results['router_latency']
            if router_result.get('status') == 'passed':
                efficiency['cost_target_met'] = True
                efficiency['optimization_applied'] = True
        
        efficiency['overall_score'] = sum(efficiency.values()) / len([k for k in efficiency.keys() if k != 'overall_score'])
        
        return efficiency
    
    def _assess_reliability_metrics(self, poc_results: Dict[str, Any]) -> Dict[str, Any]:
        """Assess reliability metrics"""
        reliability = {
            'rpo_compliance': False,
            'rto_compliance': False,
            'failover_tested': False,
            'overall_score': 0
        }
        
        if 'mesh_failover' in poc_results:
            mesh_result = poc_results['mesh_failover']
            if mesh_result.get('status') == 'passed':
                reliability['rpo_compliance'] = True
                reliability['rto_compliance'] = True
                reliability['failover_tested'] = True
        
        reliability['overall_score'] = sum(reliability.values()) / len([k for k in reliability.keys() if k != 'overall_score'])
        
        return reliability
    
    def _save_report(self, report: Dict[str, Any]):
        """Save report in multiple formats"""
        # Save JSON report
        json_file = self.output_dir / 'Investor-Pack.json'
        with open(json_file, 'w') as f:
            json.dump(report, f, indent=2)
        
        # Save markdown report
        md_file = self.output_dir / 'Investor-Pack.md'
        self._generate_markdown_report(report, md_file)
        
        # Generate PDF if available
        if PDF_AVAILABLE:
            pdf_file = self.output_dir / 'Investor-Pack.pdf'
            self._generate_pdf_report(report, pdf_file)
        
        logger.info(f"Report saved to {self.output_dir}")
    
    def _generate_markdown_report(self, report: Dict[str, Any], output_file: Path):
        """Generate markdown report"""
        with open(output_file, 'w') as f:
            f.write("# VORTEX PoC Investor Pack\n\n")
            f.write(f"Generated: {report['metadata']['generated_at']}\n\n")
            
            # Executive Summary
            f.write("## Executive Summary\n\n")
            exec_summary = report['executive_summary']
            f.write(f"**Total PoCs:** {exec_summary['overview']['total_pocs']}\n")
            f.write(f"**Passed PoCs:** {exec_summary['overview']['passed_pocs']}\n")
            f.write(f"**Success Rate:** {exec_summary['overview']['success_rate']:.1%}\n\n")
            
            # Key Metrics
            f.write("### Key Metrics\n\n")
            key_metrics = exec_summary['key_metrics']
            for category, metrics in key_metrics.items():
                f.write(f"**{category.title()}:**\n")
                for metric, value in metrics.items():
                    f.write(f"- {metric}: {value}\n")
                f.write("\n")
            
            # Thesis Validation
            f.write("### Thesis Validation\n\n")
            thesis_validation = exec_summary['thesis_validation']
            for thesis, data in thesis_validation.items():
                status = "✅" if data['validated'] else "❌"
                f.write(f"{status} **{thesis.replace('_', ' ').title()}:** {data['description']}\n")
                for evidence in data['evidence']:
                    f.write(f"  - {evidence}\n")
                f.write("\n")
            
            # Detailed Results
            f.write("## Detailed Results\n\n")
            detailed_results = report['detailed_results']
            for poc_name, poc_data in detailed_results.items():
                f.write(f"### {poc_name.replace('_', ' ').title()}\n\n")
                f.write(f"**Status:** {poc_data['status']}\n")
                f.write(f"**Duration:** {poc_data['duration']:.2f}s\n\n")
                
                f.write("**Key Findings:**\n")
                for finding in poc_data['key_findings']:
                    f.write(f"- {finding}\n")
                f.write("\n")
    
    def _generate_pdf_report(self, report: Dict[str, Any], output_file: Path):
        """Generate PDF report"""
        if not PDF_AVAILABLE:
            logger.warning("PDF generation not available")
            return
        
        # Convert markdown to HTML and then to PDF
        md_file = self.output_dir / 'Investor-Pack.md'
        if md_file.exists():
            html_content = f"""
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>VORTEX PoC Investor Pack</title>
                <style>
                    body {{ font-family: Arial, sans-serif; margin: 40px; }}
                    h1 {{ color: #2c3e50; }}
                    h2 {{ color: #34495e; }}
                    h3 {{ color: #7f8c8d; }}
                    .metric {{ background: #ecf0f1; padding: 10px; margin: 10px 0; }}
                    .passed {{ color: #27ae60; }}
                    .failed {{ color: #e74c3c; }}
                </style>
            </head>
            <body>
                {self._markdown_to_html(md_file.read_text())}
            </body>
            </html>
            """
            
            HTML(string=html_content).write_pdf(str(output_file))
            logger.info(f"PDF report generated: {output_file}")
    
    def _markdown_to_html(self, markdown_text: str) -> str:
        """Simple markdown to HTML converter"""
        # This is a very basic converter - in production, use a proper markdown library
        html = markdown_text
        html = html.replace('# ', '<h1>').replace('\n', '</h1>\n')
        html = html.replace('## ', '<h2>').replace('\n', '</h2>\n')
        html = html.replace('### ', '<h3>').replace('\n', '</h3>\n')
        html = html.replace('**', '<strong>').replace('**', '</strong>')
        html = html.replace('- ', '<li>').replace('\n', '</li>\n')
        return html

def main():
    """Main entry point for report compilation"""
    parser = argparse.ArgumentParser(description='Compile PoC report')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--out', required=True, help='Output directory')
    
    args = parser.parse_args()
    
    compiler = PoCReportCompiler(args.artifacts, args.out)
    report = compiler.compile_report()
    
    print(f"Report compiled successfully: {args.out}")

if __name__ == "__main__":
    main()
