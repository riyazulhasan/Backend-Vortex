#!/usr/bin/env python3
"""
Web Application Security Scanner
Automated security testing for web applications
"""

import argparse
import json
import time
import requests
import yaml
from pathlib import Path
from typing import Dict, List, Any, Tuple
import logging
from datetime import datetime
import concurrent.futures
import threading

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class WebSecurityScanner:
    """Automated web application security scanner"""
    
    def __init__(self, config_path: str, output_dir: str):
        self.config_path = config_path
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        
        # Load configuration
        with open(config_path, 'r') as f:
            self.config = yaml.safe_load(f)
        
        # Test results
        self.results = {
            'scan_info': {
                'start_time': datetime.now().isoformat(),
                'config_file': config_path,
                'scanner_version': '1.0.0'
            },
            'targets': [],
            'vulnerabilities': [],
            'summary': {
                'total_targets': 0,
                'vulnerabilities_found': 0,
                'critical_count': 0,
                'high_count': 0,
                'medium_count': 0,
                'low_count': 0,
                'info_count': 0
            }
        }
        
        # Common attack payloads
        self.payloads = {
            'sql_injection': [
                "' OR '1'='1",
                "'; DROP TABLE users; --",
                "' UNION SELECT * FROM users --",
                "1' OR '1'='1' --",
                "admin'--",
                "admin'/*",
                "' OR 1=1#",
                "' OR 'x'='x"
            ],
            'xss': [
                "<script>alert('XSS')</script>",
                "javascript:alert('XSS')",
                "<img src=x onerror=alert('XSS')>",
                "<svg onload=alert('XSS')>",
                "';alert('XSS');//",
                "\"><script>alert('XSS')</script>",
                "<iframe src=javascript:alert('XSS')>",
                "<body onload=alert('XSS')>"
            ],
            'command_injection': [
                "; ls -la",
                "| whoami",
                "& dir",
                "` id `",
                "$(id)",
                "; cat /etc/passwd",
                "| cat /etc/passwd",
                "& type C:\\Windows\\System32\\drivers\\etc\\hosts"
            ],
            'path_traversal': [
                "../../../etc/passwd",
                "..\\..\\..\\windows\\system32\\drivers\\etc\\hosts",
                "....//....//....//etc/passwd",
                "%2e%2e%2f%2e%2e%2f%2e%2e%2fetc%2fpasswd",
                "..%252f..%252f..%252fetc%252fpasswd",
                "..%c0%af..%c0%af..%c0%afetc%c0%afpasswd"
            ]
        }
    
    def scan(self):
        """Run comprehensive web security scan"""
        logger.info("Starting web application security scan...")
        
        # Get targets from configuration
        targets = self._get_targets()
        self.results['summary']['total_targets'] = len(targets)
        
        # Scan each target
        for target in targets:
            logger.info(f"Scanning target: {target['url']}")
            target_result = self._scan_target(target)
            self.results['targets'].append(target_result)
        
        # Generate summary
        self._generate_summary()
        
        # Save results
        self._save_results()
        
        logger.info("Web security scan completed")
        return self.results
    
    def _get_targets(self) -> List[Dict[str, Any]]:
        """Extract targets from configuration"""
        targets = []
        
        # Web applications
        for app in self.config.get('in_scope', {}).get('web_applications', []):
            targets.append({
                'type': 'web_application',
                'url': app,
                'name': f"Web App: {app}"
            })
        
        # API endpoints
        for endpoint in self.config.get('in_scope', {}).get('api_endpoints', []):
            targets.append({
                'type': 'api_endpoint',
                'url': endpoint,
                'name': f"API: {endpoint}"
            })
        
        return targets
    
    def _scan_target(self, target: Dict[str, Any]) -> Dict[str, Any]:
        """Scan a single target"""
        target_result = {
            'target': target,
            'scan_time': datetime.now().isoformat(),
            'vulnerabilities': [],
            'status': 'completed',
            'error': None
        }
        
        try:
            # Test basic connectivity
            if not self._test_connectivity(target['url']):
                target_result['status'] = 'failed'
                target_result['error'] = 'Target not reachable'
                return target_result
            
            # Run security tests
            vulnerabilities = []
            
            # SQL Injection testing
            sql_vulns = self._test_sql_injection(target)
            vulnerabilities.extend(sql_vulns)
            
            # XSS testing
            xss_vulns = self._test_xss(target)
            vulnerabilities.extend(xss_vulns)
            
            # Command injection testing
            cmd_vulns = self._test_command_injection(target)
            vulnerabilities.extend(cmd_vulns)
            
            # Path traversal testing
            path_vulns = self._test_path_traversal(target)
            vulnerabilities.extend(path_vulns)
            
            # Authentication testing
            auth_vulns = self._test_authentication(target)
            vulnerabilities.extend(auth_vulns)
            
            # Authorization testing
            authz_vulns = self._test_authorization(target)
            vulnerabilities.extend(authz_vulns)
            
            # Information disclosure testing
            info_vulns = self._test_information_disclosure(target)
            vulnerabilities.extend(info_vulns)
            
            # Security headers testing
            header_vulns = self._test_security_headers(target)
            vulnerabilities.extend(header_vulns)
            
            target_result['vulnerabilities'] = vulnerabilities
            
            # Add to global results
            self.results['vulnerabilities'].extend(vulnerabilities)
            
        except Exception as e:
            logger.error(f"Error scanning target {target['url']}: {e}")
            target_result['status'] = 'error'
            target_result['error'] = str(e)
        
        return target_result
    
    def _test_connectivity(self, url: str) -> bool:
        """Test basic connectivity to target"""
        try:
            response = requests.get(url, timeout=10, allow_redirects=True)
            return response.status_code < 500
        except Exception as e:
            logger.warning(f"Connectivity test failed for {url}: {e}")
            return False
    
    def _test_sql_injection(self, target: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Test for SQL injection vulnerabilities"""
        logger.info(f"Testing SQL injection on {target['url']}")
        vulnerabilities = []
        
        # Common SQL injection parameters
        params = ['id', 'user', 'username', 'password', 'search', 'q', 'query', 'filter']
        
        for param in params:
            for payload in self.payloads['sql_injection']:
                try:
                    # Test GET parameter
                    test_url = f"{target['url']}?{param}={payload}"
                    response = requests.get(test_url, timeout=5)
                    
                    if self._detect_sql_injection_response(response, payload):
                        vuln = {
                            'type': 'SQL Injection',
                            'severity': 'High',
                            'cwe': 'CWE-89',
                            'url': test_url,
                            'parameter': param,
                            'payload': payload,
                            'response_code': response.status_code,
                            'description': 'SQL injection vulnerability detected',
                            'recommendation': 'Use parameterized queries and input validation'
                        }
                        vulnerabilities.append(vuln)
                        logger.warning(f"SQL injection found: {test_url}")
                
                except Exception as e:
                    logger.debug(f"SQL injection test error: {e}")
        
        return vulnerabilities
    
    def _test_xss(self, target: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Test for XSS vulnerabilities"""
        logger.info(f"Testing XSS on {target['url']}")
        vulnerabilities = []
        
        # Common XSS parameters
        params = ['name', 'comment', 'message', 'search', 'q', 'query', 'input', 'data']
        
        for param in params:
            for payload in self.payloads['xss']:
                try:
                    # Test GET parameter
                    test_url = f"{target['url']}?{param}={payload}"
                    response = requests.get(test_url, timeout=5)
                    
                    if self._detect_xss_response(response, payload):
                        vuln = {
                            'type': 'Cross-Site Scripting (XSS)',
                            'severity': 'Medium',
                            'cwe': 'CWE-79',
                            'url': test_url,
                            'parameter': param,
                            'payload': payload,
                            'response_code': response.status_code,
                            'description': 'XSS vulnerability detected',
                            'recommendation': 'Implement proper input validation and output encoding'
                        }
                        vulnerabilities.append(vuln)
                        logger.warning(f"XSS found: {test_url}")
                
                except Exception as e:
                    logger.debug(f"XSS test error: {e}")
        
        return vulnerabilities
    
    def _test_command_injection(self, target: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Test for command injection vulnerabilities"""
        logger.info(f"Testing command injection on {target['url']}")
        vulnerabilities = []
        
        # Common command injection parameters
        params = ['cmd', 'command', 'exec', 'system', 'shell', 'host', 'ping', 'nslookup']
        
        for param in params:
            for payload in self.payloads['command_injection']:
                try:
                    # Test GET parameter
                    test_url = f"{target['url']}?{param}={payload}"
                    response = requests.get(test_url, timeout=5)
                    
                    if self._detect_command_injection_response(response, payload):
                        vuln = {
                            'type': 'Command Injection',
                            'severity': 'Critical',
                            'cwe': 'CWE-78',
                            'url': test_url,
                            'parameter': param,
                            'payload': payload,
                            'response_code': response.status_code,
                            'description': 'Command injection vulnerability detected',
                            'recommendation': 'Avoid system command execution and use safe alternatives'
                        }
                        vulnerabilities.append(vuln)
                        logger.warning(f"Command injection found: {test_url}")
                
                except Exception as e:
                    logger.debug(f"Command injection test error: {e}")
        
        return vulnerabilities
    
    def _test_path_traversal(self, target: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Test for path traversal vulnerabilities"""
        logger.info(f"Testing path traversal on {target['url']}")
        vulnerabilities = []
        
        # Common path traversal parameters
        params = ['file', 'path', 'page', 'include', 'template', 'view', 'doc', 'document']
        
        for param in params:
            for payload in self.payloads['path_traversal']:
                try:
                    # Test GET parameter
                    test_url = f"{target['url']}?{param}={payload}"
                    response = requests.get(test_url, timeout=5)
                    
                    if self._detect_path_traversal_response(response, payload):
                        vuln = {
                            'type': 'Path Traversal',
                            'severity': 'High',
                            'cwe': 'CWE-22',
                            'url': test_url,
                            'parameter': param,
                            'payload': payload,
                            'response_code': response.status_code,
                            'description': 'Path traversal vulnerability detected',
                            'recommendation': 'Validate and sanitize file paths'
                        }
                        vulnerabilities.append(vuln)
                        logger.warning(f"Path traversal found: {test_url}")
                
                except Exception as e:
                    logger.debug(f"Path traversal test error: {e}")
        
        return vulnerabilities
    
    def _test_authentication(self, target: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Test authentication mechanisms"""
        logger.info(f"Testing authentication on {target['url']}")
        vulnerabilities = []
        
        try:
            # Test for common authentication bypasses
            bypass_urls = [
                f"{target['url']}/admin",
                f"{target['url']}/login",
                f"{target['url']}/dashboard",
                f"{target['url']}/api/admin"
            ]
            
            for url in bypass_urls:
                response = requests.get(url, timeout=5)
                
                # Check for authentication bypass
                if response.status_code == 200 and 'login' not in response.text.lower():
                    vuln = {
                        'type': 'Authentication Bypass',
                        'severity': 'High',
                        'cwe': 'CWE-287',
                        'url': url,
                        'response_code': response.status_code,
                        'description': 'Authentication bypass vulnerability detected',
                        'recommendation': 'Implement proper authentication controls'
                    }
                    vulnerabilities.append(vuln)
                    logger.warning(f"Authentication bypass found: {url}")
        
        except Exception as e:
            logger.debug(f"Authentication test error: {e}")
        
        return vulnerabilities
    
    def _test_authorization(self, target: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Test authorization mechanisms"""
        logger.info(f"Testing authorization on {target['url']}")
        vulnerabilities = []
        
        try:
            # Test for common authorization bypasses
            admin_urls = [
                f"{target['url']}/admin/users",
                f"{target['url']}/api/admin",
                f"{target['url']}/admin/config",
                f"{target['url']}/admin/logs"
            ]
            
            for url in admin_urls:
                response = requests.get(url, timeout=5)
                
                # Check for authorization bypass
                if response.status_code == 200:
                    vuln = {
                        'type': 'Authorization Bypass',
                        'severity': 'High',
                        'cwe': 'CWE-862',
                        'url': url,
                        'response_code': response.status_code,
                        'description': 'Authorization bypass vulnerability detected',
                        'recommendation': 'Implement proper authorization controls'
                    }
                    vulnerabilities.append(vuln)
                    logger.warning(f"Authorization bypass found: {url}")
        
        except Exception as e:
            logger.debug(f"Authorization test error: {e}")
        
        return vulnerabilities
    
    def _test_information_disclosure(self, target: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Test for information disclosure vulnerabilities"""
        logger.info(f"Testing information disclosure on {target['url']}")
        vulnerabilities = []
        
        try:
            # Test for common information disclosure endpoints
            info_urls = [
                f"{target['url']}/.env",
                f"{target['url']}/config.php",
                f"{target['url']}/backup.sql",
                f"{target['url']}/.git/config",
                f"{target['url']}/robots.txt",
                f"{target['url']}/sitemap.xml"
            ]
            
            for url in info_urls:
                response = requests.get(url, timeout=5)
                
                if response.status_code == 200:
                    # Check for sensitive information
                    sensitive_patterns = [
                        'password', 'secret', 'key', 'token', 'api_key',
                        'database', 'mysql', 'postgresql', 'mongodb'
                    ]
                    
                    content_lower = response.text.lower()
                    for pattern in sensitive_patterns:
                        if pattern in content_lower:
                            vuln = {
                                'type': 'Information Disclosure',
                                'severity': 'Medium',
                                'cwe': 'CWE-200',
                                'url': url,
                                'response_code': response.status_code,
                                'description': f'Sensitive information disclosed: {pattern}',
                                'recommendation': 'Remove or secure sensitive information'
                            }
                            vulnerabilities.append(vuln)
                            logger.warning(f"Information disclosure found: {url}")
                            break
        
        except Exception as e:
            logger.debug(f"Information disclosure test error: {e}")
        
        return vulnerabilities
    
    def _test_security_headers(self, target: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Test security headers"""
        logger.info(f"Testing security headers on {target['url']}")
        vulnerabilities = []
        
        try:
            response = requests.get(target['url'], timeout=5)
            headers = response.headers
            
            # Required security headers
            required_headers = {
                'X-Content-Type-Options': 'nosniff',
                'X-Frame-Options': 'DENY',
                'X-XSS-Protection': '1; mode=block',
                'Strict-Transport-Security': 'max-age=31536000',
                'Content-Security-Policy': 'default-src \'self\''
            }
            
            for header, expected_value in required_headers.items():
                if header not in headers:
                    vuln = {
                        'type': 'Missing Security Header',
                        'severity': 'Low',
                        'cwe': 'CWE-693',
                        'url': target['url'],
                        'header': header,
                        'description': f'Missing security header: {header}',
                        'recommendation': f'Add security header: {header}: {expected_value}'
                    }
                    vulnerabilities.append(vuln)
                    logger.warning(f"Missing security header: {header}")
        
        except Exception as e:
            logger.debug(f"Security headers test error: {e}")
        
        return vulnerabilities
    
    def _detect_sql_injection_response(self, response: requests.Response, payload: str) -> bool:
        """Detect SQL injection in response"""
        if response.status_code != 200:
            return False
        
        # Common SQL error patterns
        sql_errors = [
            'mysql_fetch_array',
            'mysql_fetch_assoc',
            'mysql_num_rows',
            'ORA-01756',
            'Microsoft OLE DB Provider for SQL Server',
            'Microsoft JET Database Engine',
            'ODBC SQL Server Driver',
            'SQLServer JDBC Driver',
            'PostgreSQL query failed',
            'Warning: mysql_',
            'valid MySQL result',
            'MySqlClient\.',
            'SQL syntax',
            'MySQLSyntaxErrorException',
            'valid MySQL result',
            'check the manual that corresponds to your MySQL server version',
            'Warning: mysql_',
            'mysql_num_rows()',
            'mysql_query()',
            'mysql_fetch_array()',
            'mysql_fetch_assoc()',
            'mysql_fetch_row()',
            'mysql_num_rows()',
            'mysql_result()',
            'mysql_select_db()',
            'mysql_unbuffered_query()',
            'mysql_list_dbs()',
            'mysql_list_tables()',
            'mysql_list_fields()',
            'mysql_db_name()',
            'mysql_tablename()',
            'mysql_field_name()',
            'mysql_field_type()',
            'mysql_field_len()',
            'mysql_field_flags()',
            'mysql_errno()',
            'mysql_error()',
            'mysql_insert_id()',
            'mysql_affected_rows()',
            'mysql_info()',
            'mysql_thread_id()',
            'mysql_stat()',
            'mysql_ping()',
            'mysql_get_server_info()',
            'mysql_get_client_info()',
            'mysql_get_host_info()',
            'mysql_get_proto_info()',
            'mysql_get_server_version()',
            'mysql_get_client_version()',
            'mysql_escape_string()',
            'mysql_real_escape_string()',
            'mysql_close()',
            'mysql_free_result()',
            'mysql_data_seek()',
            'mysql_row_seek()',
            'mysql_row_tell()',
            'mysql_field_seek()',
            'mysql_field_tell()',
            'mysql_fetch_lengths()',
            'mysql_fetch_field()',
            'mysql_fetch_fields()',
            'mysql_fetch_field_direct()',
            'mysql_field_count()',
            'mysql_affected_rows()',
            'mysql_insert_id()',
            'mysql_info()',
            'mysql_thread_id()',
            'mysql_stat()',
            'mysql_ping()',
            'mysql_get_server_info()',
            'mysql_get_client_info()',
            'mysql_get_host_info()',
            'mysql_get_proto_info()',
            'mysql_get_server_version()',
            'mysql_get_client_version()',
            'mysql_escape_string()',
            'mysql_real_escape_string()',
            'mysql_close()',
            'mysql_free_result()',
            'mysql_data_seek()',
            'mysql_row_seek()',
            'mysql_row_tell()',
            'mysql_field_seek()',
            'mysql_field_tell()',
            'mysql_fetch_lengths()',
            'mysql_fetch_field()',
            'mysql_fetch_fields()',
            'mysql_fetch_field_direct()',
            'mysql_field_count()',
            'ORA-01756',
            'Microsoft OLE DB Provider for SQL Server',
            'Microsoft JET Database Engine',
            'ODBC SQL Server Driver',
            'SQLServer JDBC Driver',
            'PostgreSQL query failed',
            'Warning: mysql_',
            'valid MySQL result',
            'MySqlClient\.',
            'SQL syntax',
            'MySQLSyntaxErrorException',
            'valid MySQL result',
            'check the manual that corresponds to your MySQL server version',
            'Warning: mysql_',
            'mysql_num_rows()',
            'mysql_query()',
            'mysql_fetch_array()',
            'mysql_fetch_assoc()',
            'mysql_fetch_row()',
            'mysql_num_rows()',
            'mysql_result()',
            'mysql_select_db()',
            'mysql_unbuffered_query()',
            'mysql_list_dbs()',
            'mysql_list_tables()',
            'mysql_list_fields()',
            'mysql_db_name()',
            'mysql_tablename()',
            'mysql_field_name()',
            'mysql_field_type()',
            'mysql_field_len()',
            'mysql_field_flags()',
            'mysql_errno()',
            'mysql_error()',
            'mysql_insert_id()',
            'mysql_affected_rows()',
            'mysql_info()',
            'mysql_thread_id()',
            'mysql_stat()',
            'mysql_ping()',
            'mysql_get_server_info()',
            'mysql_get_client_info()',
            'mysql_get_host_info()',
            'mysql_get_proto_info()',
            'mysql_get_server_version()',
            'mysql_get_client_version()',
            'mysql_escape_string()',
            'mysql_real_escape_string()',
            'mysql_close()',
            'mysql_free_result()',
            'mysql_data_seek()',
            'mysql_row_seek()',
            'mysql_row_tell()',
            'mysql_field_seek()',
            'mysql_field_tell()',
            'mysql_fetch_lengths()',
            'mysql_fetch_field()',
            'mysql_fetch_fields()',
            'mysql_fetch_field_direct()',
            'mysql_field_count()',
            'mysql_affected_rows()',
            'mysql_insert_id()',
            'mysql_info()',
            'mysql_thread_id()',
            'mysql_stat()',
            'mysql_ping()',
            'mysql_get_server_info()',
            'mysql_get_client_info()',
            'mysql_get_host_info()',
            'mysql_get_proto_info()',
            'mysql_get_server_version()',
            'mysql_get_client_version()',
            'mysql_escape_string()',
            'mysql_real_escape_string()',
            'mysql_close()',
            'mysql_free_result()',
            'mysql_data_seek()',
            'mysql_row_seek()',
            'mysql_row_tell()',
            'mysql_field_seek()',
            'mysql_field_tell()',
            'mysql_fetch_lengths()',
            'mysql_fetch_field()',
            'mysql_fetch_fields()',
            'mysql_fetch_field_direct()',
            'mysql_field_count()'
        ]
        
        content_lower = response.text.lower()
        for error in sql_errors:
            if error.lower() in content_lower:
                return True
        
        return False
    
    def _detect_xss_response(self, response: requests.Response, payload: str) -> bool:
        """Detect XSS in response"""
        if response.status_code != 200:
            return False
        
        # Check if payload is reflected in response
        return payload in response.text
    
    def _detect_command_injection_response(self, response: requests.Response, payload: str) -> bool:
        """Detect command injection in response"""
        if response.status_code != 200:
            return False
        
        # Common command injection indicators
        cmd_indicators = [
            'uid=', 'gid=', 'groups=',
            'total ', 'drwx', '-rw-',
            'Directory of', 'Volume in drive',
            'bin', 'sbin', 'etc', 'var', 'tmp',
            'root', 'daemon', 'bin', 'sys',
            'Microsoft Windows', 'Linux',
            'FreeBSD', 'OpenBSD', 'NetBSD'
        ]
        
        content_lower = response.text.lower()
        for indicator in cmd_indicators:
            if indicator.lower() in content_lower:
                return True
        
        return False
    
    def _detect_path_traversal_response(self, response: requests.Response, payload: str) -> bool:
        """Detect path traversal in response"""
        if response.status_code != 200:
            return False
        
        # Common path traversal indicators
        path_indicators = [
            'root:', 'daemon:', 'bin:', 'sys:',
            'etc/passwd', 'etc/shadow', 'etc/hosts',
            'windows/system32', 'boot.ini',
            'autoexec.bat', 'config.sys'
        ]
        
        content_lower = response.text.lower()
        for indicator in path_indicators:
            if indicator.lower() in content_lower:
                return True
        
        return False
    
    def _generate_summary(self):
        """Generate scan summary"""
        summary = self.results['summary']
        
        for vuln in self.results['vulnerabilities']:
            summary['vulnerabilities_found'] += 1
            
            severity = vuln.get('severity', 'Info').lower()
            if severity == 'critical':
                summary['critical_count'] += 1
            elif severity == 'high':
                summary['high_count'] += 1
            elif severity == 'medium':
                summary['medium_count'] += 1
            elif severity == 'low':
                summary['low_count'] += 1
            else:
                summary['info_count'] += 1
        
        self.results['summary'] = summary
    
    def _save_results(self):
        """Save scan results"""
        # Save JSON results
        json_file = self.output_dir / 'web_scan_results.json'
        with open(json_file, 'w') as f:
            json.dump(self.results, f, indent=2)
        
        # Save CSV results
        csv_file = self.output_dir / 'web_scan_results.csv'
        with open(csv_file, 'w') as f:
            f.write("Type,Severity,CWE,URL,Parameter,Payload,Description,Recommendation\n")
            for vuln in self.results['vulnerabilities']:
                f.write(f"{vuln['type']},{vuln['severity']},{vuln.get('cwe', '')},{vuln['url']},{vuln.get('parameter', '')},{vuln.get('payload', '')},{vuln['description']},{vuln['recommendation']}\n")
        
        # Save summary
        summary_file = self.output_dir / 'web_scan_summary.txt'
        with open(summary_file, 'w') as f:
            f.write("Web Security Scan Summary\n")
            f.write("=" * 50 + "\n\n")
            f.write(f"Total Targets: {summary['total_targets']}\n")
            f.write(f"Vulnerabilities Found: {summary['vulnerabilities_found']}\n")
            f.write(f"Critical: {summary['critical_count']}\n")
            f.write(f"High: {summary['high_count']}\n")
            f.write(f"Medium: {summary['medium_count']}\n")
            f.write(f"Low: {summary['low_count']}\n")
            f.write(f"Info: {summary['info_count']}\n")
        
        logger.info(f"Results saved to {self.output_dir}")

def main():
    """Main entry point"""
    parser = argparse.ArgumentParser(description='Web Application Security Scanner')
    parser.add_argument('--config', required=True, help='Configuration file path')
    parser.add_argument('--output', required=True, help='Output directory')
    
    args = parser.parse_args()
    
    scanner = WebSecurityScanner(args.config, args.output)
    results = scanner.scan()
    
    print(f"Scan completed. Found {results['summary']['vulnerabilities_found']} vulnerabilities.")
    print(f"Results saved to {args.output}")

if __name__ == "__main__":
    main()
