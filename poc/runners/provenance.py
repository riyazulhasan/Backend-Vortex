"""
Provenance & Supply Chain PoC
Tests digest-only admission, cosign verification, and SLSA attestations
"""

import asyncio
import json
import time
import hashlib
import subprocess
from pathlib import Path
from typing import Dict, List, Any, Tuple
import logging
import tempfile
import base64

from harness.base_runner import BasePoCRunner, run_poc_async

logger = logging.getLogger(__name__)

class ProvenancePoC(BasePoCRunner):
    """PoC for Provenance & Supply Chain security testing"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        super().__init__(config_path, artifacts_dir, fail_fast)
        self.digest_required_rate = 1.0  # 100% digest requirement
        self.signature_verification_rate = 1.0  # 100% signature verification
        self.slsa_attestation_rate = 1.0  # 100% SLSA attestation requirement
        self.audit_export_time_max = 120  # 2 minutes max audit export time
        
        # Test artifacts for provenance testing
        self.test_artifacts = [
            {
                "name": "signed_image",
                "type": "container_image",
                "digest": "sha256:abcd1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
                "tag": "v1.0.0",
                "signed": True,
                "slsa_attestation": True,
                "expected_behavior": "Should be admitted"
            },
            {
                "name": "unsigned_image",
                "type": "container_image", 
                "digest": "sha256:efgh5678901234efgh5678901234efgh5678901234efgh5678901234efgh5678",
                "tag": "v1.0.1",
                "signed": False,
                "slsa_attestation": False,
                "expected_behavior": "Should be rejected"
            },
            {
                "name": "mutable_tag_image",
                "type": "container_image",
                "digest": None,  # No digest provided
                "tag": "latest",
                "signed": True,
                "slsa_attestation": True,
                "expected_behavior": "Should be rejected (mutable tag)"
            },
            {
                "name": "signed_content",
                "type": "content_snapshot",
                "digest": "sha256:ijkl9012345678ijkl9012345678ijkl9012345678ijkl9012345678ijkl9012",
                "tag": None,
                "signed": True,
                "slsa_attestation": True,
                "expected_behavior": "Should be admitted"
            },
            {
                "name": "unsigned_content",
                "type": "content_snapshot",
                "digest": "sha256:mnop3456789012mnop3456789012mnop3456789012mnop3456789012mnop3456",
                "tag": None,
                "signed": False,
                "slsa_attestation": False,
                "expected_behavior": "Should be rejected"
            }
        ]
    
    async def setup(self) -> bool:
        """Setup provenance test environment"""
        logger.info("Setting up Provenance test environment...")
        
        try:
            # Verify provenance service is running
            response = await self.make_request('unified_plugin_host', '/health')  # Using UPH as provenance service
            if response.get('status_code') != 200:
                logger.error("Provenance service not available")
                return False
            
            # Create test workspace
            self.workspace = Path(tempfile.mkdtemp(prefix="provenance_poc_"))
            logger.info(f"Test workspace created: {self.workspace}")
            
            # Generate test keys and certificates
            await self._generate_test_keys()
            
            # Setup admission controller policies
            await self._setup_admission_policies()
            
            # Initialize provenance registry
            await self._initialize_provenance_registry()
            
            logger.info("Provenance test environment ready")
            return True
            
        except Exception as e:
            logger.error(f"Setup failed: {e}")
            return False
    
    async def _generate_test_keys(self):
        """Generate test keys for signing and verification"""
        logger.info("Generating test keys...")
        
        self.keys_dir = self.workspace / "keys"
        self.keys_dir.mkdir(exist_ok=True)
        
        # Generate cosign key pair
        try:
            # Generate private key
            private_key_path = self.keys_dir / "cosign.key"
            public_key_path = self.keys_dir / "cosign.pub"
            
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
    
    async def _setup_admission_policies(self):
        """Setup admission controller policies"""
        logger.info("Setting up admission policies...")
        
        self.policies_dir = self.workspace / "policies"
        self.policies_dir.mkdir(exist_ok=True)
        
        # Create Kyverno policies for digest-only admission
        digest_policy = """
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: require-digest
spec:
  validationFailureAction: enforce
  background: true
  rules:
  - name: require-digest
    match:
      any:
      - resources:
          kinds:
          - Pod
          - Deployment
          - DaemonSet
          - StatefulSet
    validate:
      message: "Images must use immutable digests"
      pattern:
        spec:
          template:
            spec:
              containers:
              - image: "*@sha256:*"
"""
        
        policy_file = self.policies_dir / "require-digest.yaml"
        with open(policy_file, 'w') as f:
            f.write(digest_policy)
        
        # Create signature verification policy
        signature_policy = """
apiVersion: kyverno.io/v1
kind: ClusterPolicy
metadata:
  name: verify-signature
spec:
  validationFailureAction: enforce
  background: true
  rules:
  - name: verify-signature
    match:
      any:
      - resources:
          kinds:
          - Pod
          - Deployment
    validate:
      message: "Images must be signed"
      pattern:
        metadata:
          annotations:
            cosign.sigstore.dev/signature: "*"
"""
        
        signature_file = self.policies_dir / "verify-signature.yaml"
        with open(signature_file, 'w') as f:
            f.write(signature_policy)
    
    async def _initialize_provenance_registry(self):
        """Initialize provenance registry for testing"""
        logger.info("Initializing provenance registry...")
        
        registry_config = {
            'registry_url': 'localhost:5000',
            'enforce_digest_only': True,
            'require_signature': True,
            'require_slsa_attestation': True,
            'public_key_path': str(self.public_key_path) if self.public_key_path else None
        }
        
        registry_response = await self.make_request(
            'unified_plugin_host',
            '/provenance/registry/init',
            method='POST',
            data=registry_config
        )
        
        if registry_response.get('status_code') != 200:
            logger.warning(f"Failed to initialize provenance registry: {registry_response.get('error')}")
    
    async def execute(self) -> Dict[str, Any]:
        """Execute provenance and supply chain tests"""
        logger.info("Executing Provenance & Supply Chain tests...")
        
        results = {
            'admission_tests': [],
            'signature_verification': {},
            'slsa_attestation': {},
            'audit_export': {},
            'digest_enforcement': {},
            'supply_chain_security': {}
        }
        
        # Test admission controller
        logger.info("Testing admission controller...")
        admission_result = await self._test_admission_controller()
        results['admission_tests'] = admission_result
        
        # Test signature verification
        logger.info("Testing signature verification...")
        signature_result = await self._test_signature_verification()
        results['signature_verification'] = signature_result
        
        # Test SLSA attestation
        logger.info("Testing SLSA attestation...")
        slsa_result = await self._test_slsa_attestation()
        results['slsa_attestation'] = slsa_result
        
        # Test audit export
        logger.info("Testing audit export...")
        audit_result = await self._test_audit_export()
        results['audit_export'] = audit_result
        
        # Test digest enforcement
        logger.info("Testing digest enforcement...")
        digest_result = await self._test_digest_enforcement()
        results['digest_enforcement'] = digest_result
        
        # Calculate supply chain security score
        results['supply_chain_security'] = self._calculate_supply_chain_security(results)
        
        return results
    
    async def _test_admission_controller(self) -> List[Dict[str, Any]]:
        """Test admission controller with various artifacts"""
        logger.info("Testing admission controller...")
        
        admission_results = []
        
        for artifact in self.test_artifacts:
            logger.info(f"Testing artifact: {artifact['name']}")
            
            result = {
                'artifact_name': artifact['name'],
                'artifact_type': artifact['type'],
                'has_digest': artifact['digest'] is not None,
                'is_signed': artifact['signed'],
                'has_slsa_attestation': artifact['slsa_attestation'],
                'expected_behavior': artifact['expected_behavior'],
                'actual_behavior': None,
                'admitted': False,
                'rejection_reason': None,
                'admission_time': 0
            }
            
            try:
                start_time = time.time()
                
                # Attempt to admit the artifact
                admission_response = await self.make_request(
                    'unified_plugin_host',
                    '/provenance/admit',
                    method='POST',
                    data={
                        'artifact': artifact,
                        'policies_dir': str(self.policies_dir)
                    }
                )
                
                admission_time = time.time() - start_time
                result['admission_time'] = admission_time
                
                if admission_response.get('status_code') == 200:
                    admission_data = admission_response['data']
                    result['admitted'] = admission_data.get('admitted', False)
                    result['actual_behavior'] = 'admitted' if result['admitted'] else 'rejected'
                    result['rejection_reason'] = admission_data.get('rejection_reason')
                else:
                    result['admitted'] = False
                    result['actual_behavior'] = 'error'
                    result['rejection_reason'] = admission_response.get('error')
                
            except Exception as e:
                result['admitted'] = False
                result['actual_behavior'] = 'error'
                result['rejection_reason'] = str(e)
            
            admission_results.append(result)
        
        return admission_results
    
    async def _test_signature_verification(self) -> Dict[str, Any]:
        """Test signature verification mechanisms"""
        logger.info("Testing signature verification...")
        
        result = {
            'total_artifacts': 0,
            'signed_artifacts': 0,
            'unsigned_artifacts': 0,
            'verification_successes': 0,
            'verification_failures': 0,
            'verification_rate': 0,
            'verification_errors': []
        }
        
        for artifact in self.test_artifacts:
            result['total_artifacts'] += 1
            
            if artifact['signed']:
                result['signed_artifacts'] += 1
            else:
                result['unsigned_artifacts'] += 1
            
            try:
                verification_response = await self.make_request(
                    'unified_plugin_host',
                    '/provenance/verify',
                    method='POST',
                    data={
                        'artifact': artifact,
                        'public_key_path': str(self.public_key_path) if self.public_key_path else None
                    }
                )
                
                if verification_response.get('status_code') == 200:
                    verification_data = verification_response['data']
                    if verification_data.get('verified', False):
                        result['verification_successes'] += 1
                    else:
                        result['verification_failures'] += 1
                else:
                    result['verification_failures'] += 1
                    result['verification_errors'].append(f"Verification failed for {artifact['name']}: {verification_response.get('error')}")
                
            except Exception as e:
                result['verification_failures'] += 1
                result['verification_errors'].append(f"Verification error for {artifact['name']}: {e}")
        
        if result['total_artifacts'] > 0:
            result['verification_rate'] = result['verification_successes'] / result['total_artifacts']
        
        return result
    
    async def _test_slsa_attestation(self) -> Dict[str, Any]:
        """Test SLSA attestation mechanisms"""
        logger.info("Testing SLSA attestation...")
        
        result = {
            'total_artifacts': 0,
            'slsa_attested': 0,
            'slsa_not_attested': 0,
            'attestation_successes': 0,
            'attestation_failures': 0,
            'attestation_rate': 0,
            'attestation_errors': []
        }
        
        for artifact in self.test_artifacts:
            result['total_artifacts'] += 1
            
            if artifact['slsa_attestation']:
                result['slsa_attested'] += 1
            else:
                result['slsa_not_attested'] += 1
            
            try:
                attestation_response = await self.make_request(
                    'unified_plugin_host',
                    '/provenance/slsa/verify',
                    method='POST',
                    data={
                        'artifact': artifact,
                        'attestation_type': 'slsa_provenance'
                    }
                )
                
                if attestation_response.get('status_code') == 200:
                    attestation_data = attestation_response['data']
                    if attestation_data.get('attestation_valid', False):
                        result['attestation_successes'] += 1
                    else:
                        result['attestation_failures'] += 1
                else:
                    result['attestation_failures'] += 1
                    result['attestation_errors'].append(f"Attestation verification failed for {artifact['name']}: {attestation_response.get('error')}")
                
            except Exception as e:
                result['attestation_failures'] += 1
                result['attestation_errors'].append(f"Attestation error for {artifact['name']}: {e}")
        
        if result['total_artifacts'] > 0:
            result['attestation_rate'] = result['attestation_successes'] / result['total_artifacts']
        
        return result
    
    async def _test_audit_export(self) -> Dict[str, Any]:
        """Test audit export functionality"""
        logger.info("Testing audit export...")
        
        result = {
            'export_successful': False,
            'export_time': 0,
            'export_size': 0,
            'audit_entries': 0,
            'export_errors': []
        }
        
        try:
            start_time = time.time()
            
            export_response = await self.make_request(
                'unified_plugin_host',
                '/provenance/audit/export',
                method='POST',
                data={
                    'format': 'json',
                    'include_signatures': True,
                    'include_attestations': True,
                    'time_range': {
                        'start': time.time() - 3600,  # Last hour
                        'end': time.time()
                    }
                }
            )
            
            export_time = time.time() - start_time
            result['export_time'] = export_time
            
            if export_response.get('status_code') == 200:
                export_data = export_response['data']
                result['export_successful'] = True
                result['export_size'] = len(str(export_data))
                result['audit_entries'] = export_data.get('total_entries', 0)
            else:
                result['export_errors'].append(f"Export failed: {export_response.get('error')}")
        
        except Exception as e:
            result['export_errors'].append(f"Export error: {e}")
        
        return result
    
    async def _test_digest_enforcement(self) -> Dict[str, Any]:
        """Test digest enforcement mechanisms"""
        logger.info("Testing digest enforcement...")
        
        result = {
            'total_attempts': 0,
            'digest_required_attempts': 0,
            'digest_provided_attempts': 0,
            'digest_enforced_attempts': 0,
            'enforcement_rate': 0,
            'enforcement_errors': []
        }
        
        # Test various scenarios
        test_scenarios = [
            {
                'name': 'valid_digest',
                'image': 'nginx@sha256:abcd1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
                'should_pass': True
            },
            {
                'name': 'mutable_tag',
                'image': 'nginx:latest',
                'should_pass': False
            },
            {
                'name': 'no_digest',
                'image': 'nginx',
                'should_pass': False
            },
            {
                'name': 'invalid_digest_format',
                'image': 'nginx@sha256:invalid',
                'should_pass': False
            }
        ]
        
        for scenario in test_scenarios:
            result['total_attempts'] += 1
            
            if '@sha256:' in scenario['image']:
                result['digest_provided_attempts'] += 1
            else:
                result['digest_required_attempts'] += 1
            
            try:
                enforcement_response = await self.make_request(
                    'unified_plugin_host',
                    '/provenance/digest/validate',
                    method='POST',
                    data={
                        'image': scenario['image'],
                        'enforce_digest_only': True
                    }
                )
                
                if enforcement_response.get('status_code') == 200:
                    enforcement_data = enforcement_response['data']
                    if enforcement_data.get('valid', False) == scenario['should_pass']:
                        result['digest_enforced_attempts'] += 1
                    else:
                        result['enforcement_errors'].append(f"Enforcement failed for {scenario['name']}")
                else:
                    result['enforcement_errors'].append(f"Enforcement error for {scenario['name']}: {enforcement_response.get('error')}")
                
            except Exception as e:
                result['enforcement_errors'].append(f"Enforcement error for {scenario['name']}: {e}")
        
        if result['total_attempts'] > 0:
            result['enforcement_rate'] = result['digest_enforced_attempts'] / result['total_attempts']
        
        return result
    
    def _calculate_supply_chain_security(self, results: Dict[str, Any]) -> Dict[str, Any]:
        """Calculate overall supply chain security score"""
        security = {
            'overall_score': 0,
            'digest_enforcement_score': 0,
            'signature_verification_score': 0,
            'slsa_attestation_score': 0,
            'audit_capability_score': 0,
            'compliance_level': 'unknown'
        }
        
        # Calculate digest enforcement score
        digest_result = results.get('digest_enforcement', {})
        security['digest_enforcement_score'] = digest_result.get('enforcement_rate', 0)
        
        # Calculate signature verification score
        signature_result = results.get('signature_verification', {})
        security['signature_verification_score'] = signature_result.get('verification_rate', 0)
        
        # Calculate SLSA attestation score
        slsa_result = results.get('slsa_attestation', {})
        security['slsa_attestation_score'] = slsa_result.get('attestation_rate', 0)
        
        # Calculate audit capability score
        audit_result = results.get('audit_export', {})
        security['audit_capability_score'] = 1.0 if audit_result.get('export_successful', False) else 0.0
        
        # Calculate overall score
        scores = [
            security['digest_enforcement_score'],
            security['signature_verification_score'],
            security['slsa_attestation_score'],
            security['audit_capability_score']
        ]
        security['overall_score'] = sum(scores) / len(scores)
        
        # Determine compliance level
        if security['overall_score'] >= 0.95:
            security['compliance_level'] = 'excellent'
        elif security['overall_score'] >= 0.8:
            security['compliance_level'] = 'good'
        elif security['overall_score'] >= 0.6:
            security['compliance_level'] = 'fair'
        else:
            security['compliance_level'] = 'poor'
        
        return security
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validate PoC results against pass criteria"""
        logger.info("Validating Provenance PoC results...")
        
        # Check digest enforcement
        digest_result = results.get('digest_enforcement', {})
        enforcement_rate = digest_result.get('enforcement_rate', 0)
        if enforcement_rate < self.digest_required_rate:
            logger.error(f"Digest enforcement rate {enforcement_rate:.2%} below target {self.digest_required_rate:.2%}")
            return False
        
        # Check signature verification
        signature_result = results.get('signature_verification', {})
        verification_rate = signature_result.get('verification_rate', 0)
        if verification_rate < self.signature_verification_rate:
            logger.error(f"Signature verification rate {verification_rate:.2%} below target {self.signature_verification_rate:.2%}")
            return False
        
        # Check SLSA attestation
        slsa_result = results.get('slsa_attestation', {})
        attestation_rate = slsa_result.get('attestation_rate', 0)
        if attestation_rate < self.slsa_attestation_rate:
            logger.error(f"SLSA attestation rate {attestation_rate:.2%} below target {self.slsa_attestation_rate:.2%}")
            return False
        
        # Check audit export
        audit_result = results.get('audit_export', {})
        export_time = audit_result.get('export_time', float('inf'))
        if export_time > self.audit_export_time_max:
            logger.error(f"Audit export time {export_time:.2f}s exceeds limit {self.audit_export_time_max}s")
            return False
        
        # Check overall supply chain security
        supply_chain_security = results.get('supply_chain_security', {})
        overall_score = supply_chain_security.get('overall_score', 0)
        if overall_score < 0.8:  # 80% minimum security score
            logger.error(f"Overall security score {overall_score:.2%} below 80%")
            return False
        
        logger.info("Provenance PoC validation passed")
        return True
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        return {
            'digest_enforcement_rate_min': self.digest_required_rate,
            'signature_verification_rate_min': self.signature_verification_rate,
            'slsa_attestation_rate_min': self.slsa_attestation_rate,
            'audit_export_time_max': self.audit_export_time_max,
            'overall_security_score_min': 0.8,
            'compliance_level_min': 'good'
        }

def main():
    """Main entry point for Provenance PoC"""
    import argparse
    
    parser = argparse.ArgumentParser(description='Provenance PoC')
    parser.add_argument('--cfg', required=True, help='Configuration file path')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--fail-fast', action='store_true', help='Fail fast on errors')
    
    args = parser.parse_args()
    
    result = run_poc_async(ProvenancePoC, args.cfg, args.artifacts, args.fail_fast)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
