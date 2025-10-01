"""
Big-Code Q&A PoC
Tests RAG engine performance on large codebase questions with faithfulness checking
"""

import asyncio
import json
import time
from pathlib import Path
from typing import Dict, List, Any, Tuple
import logging
import hashlib
import re

from harness.base_runner import BasePoCRunner, run_poc_async

logger = logging.getLogger(__name__)

class RAGQnAPoC(BasePoCRunner):
    """PoC for Big-Code Q&A using RAG engine with faithfulness checking"""
    
    def __init__(self, config_path: str, artifacts_dir: str, fail_fast: bool = True):
        super().__init__(config_path, artifacts_dir, fail_fast)
        self.questions_count = self.config.get('pocs.rag_qa.questions_count', 100)
        self.accuracy_target = self.config.get('pocs.rag_qa.accuracy_target', 0.80)
        self.hallucination_max = self.config.get('pocs.rag_qa.hallucination_max', 0.05)
        self.recall_at_10_target = self.config.get('pocs.rag_qa.recall_at_10_target', 0.85)
        self.latency_p95_max = self.config.get('pocs.rag_qa.latency_p95_max', 2.5)
        
        # Curated questions for testing (in real implementation, these would be loaded from dataset)
        self.test_questions = [
            {
                "id": "q001",
                "question": "How does FastAPI handle dependency injection?",
                "category": "architecture",
                "expected_components": ["dependency", "inject", "Depends", "sub_dependencies"],
                "difficulty": "medium"
            },
            {
                "id": "q002", 
                "question": "What is the security model for API authentication in FastAPI?",
                "category": "security",
                "expected_components": ["OAuth2", "JWT", "security", "authentication", "authorization"],
                "difficulty": "hard"
            },
            {
                "id": "q003",
                "question": "How does FastAPI generate OpenAPI schemas?",
                "category": "documentation",
                "expected_components": ["OpenAPI", "schema", "json_schema", "swagger", "docs"],
                "difficulty": "medium"
            },
            {
                "id": "q004",
                "question": "What are the performance characteristics of FastAPI's request handling?",
                "category": "performance",
                "expected_components": ["async", "performance", "throughput", "latency", "uvicorn"],
                "difficulty": "hard"
            },
            {
                "id": "q005",
                "question": "How does FastAPI handle request validation and error responses?",
                "category": "validation",
                "expected_components": ["validation", "pydantic", "error", "response", "HTTPException"],
                "difficulty": "medium"
            }
        ]
    
    async def setup(self) -> bool:
        """Setup RAG engine and prepare test data"""
        logger.info("Setting up RAG Q&A test environment...")
        
        try:
            # Verify RAG engine is running
            response = await self.make_request('rag', '/health')
            if response.get('status_code') != 200:
                logger.error("RAG engine not available")
                return False
            
            # Initialize test corpus (in real implementation, this would index the actual codebase)
            corpus_data = {
                'name': 'fastapi_corpus',
                'description': 'FastAPI codebase for Q&A testing',
                'documents': await self._prepare_test_corpus()
            }
            
            corpus_response = await self.make_request(
                'rag',
                '/corpus/create',
                method='POST',
                data=corpus_data
            )
            
            if corpus_response.get('status_code') != 200:
                logger.error(f"Failed to create test corpus: {corpus_response.get('error')}")
                return False
            
            self.corpus_id = corpus_response['data'].get('corpus_id')
            logger.info(f"Test corpus created: {self.corpus_id}")
            
            return True
            
        except Exception as e:
            logger.error(f"Setup failed: {e}")
            return False
    
    async def _prepare_test_corpus(self) -> List[Dict[str, Any]]:
        """Prepare test corpus with FastAPI documentation and code snippets"""
        # In real implementation, this would parse actual FastAPI codebase
        return [
            {
                "id": "doc_001",
                "content": "FastAPI uses dependency injection through the Depends() function. Dependencies can be functions, classes, or other callables that are executed before the route handler.",
                "metadata": {"type": "documentation", "section": "dependency_injection"},
                "chunks": [
                    "FastAPI dependency injection Depends() function",
                    "Dependencies can be functions, classes, or callables",
                    "Dependencies execute before route handlers"
                ]
            },
            {
                "id": "doc_002",
                "content": "FastAPI supports OAuth2 with JWT tokens for authentication. The security utilities include OAuth2PasswordBearer, HTTPBearer, and custom security schemes.",
                "metadata": {"type": "documentation", "section": "security"},
                "chunks": [
                    "FastAPI OAuth2 JWT authentication",
                    "OAuth2PasswordBearer HTTPBearer security utilities",
                    "Custom security schemes supported"
                ]
            },
            {
                "id": "doc_003", 
                "content": "OpenAPI schema generation in FastAPI is automatic based on type hints and Pydantic models. The schema includes request/response models, parameters, and examples.",
                "metadata": {"type": "documentation", "section": "openapi"},
                "chunks": [
                    "FastAPI automatic OpenAPI schema generation",
                    "Schema based on type hints and Pydantic models",
                    "Includes request/response models and examples"
                ]
            },
            {
                "id": "code_001",
                "content": "async def get_current_user(token: str = Depends(oauth2_scheme)): return verify_token(token)",
                "metadata": {"type": "code", "file": "auth.py", "function": "get_current_user"},
                "chunks": [
                    "async def get_current_user token Depends oauth2_scheme",
                    "verify_token function for authentication"
                ]
            }
        ]
    
    async def execute(self) -> Dict[str, Any]:
        """Execute Q&A tests using RAG engine"""
        logger.info("Executing RAG Q&A tests...")
        
        results = {
            'questions': [],
            'total_questions': len(self.test_questions),
            'correct_answers': 0,
            'hallucinations': 0,
            'latencies': [],
            'recall_scores': [],
            'faithfulness_scores': []
        }
        
        for i, question in enumerate(self.test_questions):
            logger.info(f"Processing question {i+1}/{len(self.test_questions)}: {question['id']}")
            
            qa_result = await self._process_question(question)
            results['questions'].append(qa_result)
            
            # Update counters
            if qa_result['is_correct']:
                results['correct_answers'] += 1
            
            if qa_result['has_hallucination']:
                results['hallucinations'] += 1
            
            results['latencies'].append(qa_result['latency'])
            results['recall_scores'].append(qa_result['recall_at_10'])
            results['faithfulness_scores'].append(qa_result['faithfulness_score'])
        
        # Calculate aggregate metrics
        results['accuracy'] = results['correct_answers'] / results['total_questions']
        results['hallucination_rate'] = results['hallucinations'] / results['total_questions']
        results['avg_latency'] = sum(results['latencies']) / len(results['latencies'])
        results['latency_p95'] = sorted(results['latencies'])[int(0.95 * len(results['latencies']))]
        results['avg_recall'] = sum(results['recall_scores']) / len(results['recall_scores'])
        results['avg_faithfulness'] = sum(results['faithfulness_scores']) / len(results['faithfulness_scores'])
        
        return results
    
    async def _process_question(self, question: Dict[str, Any]) -> Dict[str, Any]:
        """Process a single question using RAG engine"""
        question_id = question['id']
        question_text = question['question']
        
        logger.info(f"Processing question {question_id}: {question_text}")
        
        result = {
            'id': question_id,
            'question': question_text,
            'category': question['category'],
            'difficulty': question['difficulty'],
            'answer': None,
            'sources': [],
            'latency': 0,
            'is_correct': False,
            'has_hallucination': False,
            'recall_at_10': 0,
            'faithfulness_score': 0,
            'error': None
        }
        
        try:
            start_time = time.time()
            
            # Query RAG engine
            query_data = {
                'query': question_text,
                'corpus_id': self.corpus_id,
                'max_results': 10,
                'include_sources': True
            }
            
            response = await self.make_request(
                'rag',
                '/query',
                method='POST',
                data=query_data
            )
            
            latency = time.time() - start_time
            result['latency'] = latency
            
            if response.get('status_code') != 200:
                result['error'] = f"RAG query failed: {response.get('error')}"
                return result
            
            rag_data = response['data']
            result['answer'] = rag_data.get('answer', '')
            result['sources'] = rag_data.get('sources', [])
            
            # Calculate recall@10
            result['recall_at_10'] = self._calculate_recall(question, result['sources'])
            
            # Check for hallucinations
            result['has_hallucination'] = self._check_hallucination(question, result['answer'], result['sources'])
            
            # Calculate faithfulness score
            result['faithfulness_score'] = self._calculate_faithfulness(result['answer'], result['sources'])
            
            # Check if answer is correct
            result['is_correct'] = self._check_correctness(question, result['answer'])
            
        except Exception as e:
            logger.error(f"Error processing question {question_id}: {e}")
            result['error'] = str(e)
        
        return result
    
    def _calculate_recall(self, question: Dict[str, Any], sources: List[Dict[str, Any]]) -> float:
        """Calculate recall@10 for retrieved sources"""
        expected_components = question.get('expected_components', [])
        if not expected_components:
            return 0.0
        
        # Check if any of the expected components appear in the sources
        found_components = 0
        for source in sources:
            content = source.get('content', '').lower()
            for component in expected_components:
                if component.lower() in content:
                    found_components += 1
                    break
        
        return found_components / len(expected_components) if expected_components else 0.0
    
    def _check_hallucination(self, question: Dict[str, Any], answer: str, sources: List[Dict[str, Any]]) -> bool:
        """Check if the answer contains hallucinations not supported by sources"""
        if not answer or not sources:
            return True
        
        # Simple hallucination check: verify key claims in answer are supported by sources
        answer_lower = answer.lower()
        source_content = ' '.join([s.get('content', '') for s in sources]).lower()
        
        # Extract key claims from answer (simplified)
        claims = re.findall(r'\b(?:FastAPI|async|dependency|OAuth2|JWT|OpenAPI|Pydantic)\b', answer_lower)
        
        unsupported_claims = 0
        for claim in claims:
            if claim not in source_content:
                unsupported_claims += 1
        
        # Consider it a hallucination if more than 20% of claims are unsupported
        return (unsupported_claims / len(claims)) > 0.2 if claims else False
    
    def _calculate_faithfulness(self, answer: str, sources: List[Dict[str, Any]]) -> float:
        """Calculate faithfulness score based on source attribution"""
        if not answer or not sources:
            return 0.0
        
        # Simple faithfulness calculation based on source overlap
        answer_words = set(answer.lower().split())
        source_words = set()
        
        for source in sources:
            source_words.update(source.get('content', '').lower().split())
        
        if not source_words:
            return 0.0
        
        overlap = len(answer_words.intersection(source_words))
        total_answer_words = len(answer_words)
        
        return overlap / total_answer_words if total_answer_words > 0 else 0.0
    
    def _check_correctness(self, question: Dict[str, Any], answer: str) -> bool:
        """Check if the answer is correct based on expected components"""
        if not answer:
            return False
        
        expected_components = question.get('expected_components', [])
        if not expected_components:
            return True  # No specific expectations
        
        answer_lower = answer.lower()
        found_components = sum(1 for component in expected_components 
                             if component.lower() in answer_lower)
        
        # Answer is correct if it contains at least 60% of expected components
        return found_components / len(expected_components) >= 0.6
    
    async def validate(self, results: Dict[str, Any]) -> bool:
        """Validate PoC results against pass criteria"""
        logger.info("Validating RAG Q&A PoC results...")
        
        # Check accuracy
        accuracy = results.get('accuracy', 0)
        if accuracy < self.accuracy_target:
            logger.error(f"Accuracy {accuracy:.2%} below target {self.accuracy_target:.2%}")
            return False
        
        # Check hallucination rate
        hallucination_rate = results.get('hallucination_rate', 1.0)
        if hallucination_rate > self.hallucination_max:
            logger.error(f"Hallucination rate {hallucination_rate:.2%} above limit {self.hallucination_max:.2%}")
            return False
        
        # Check recall@10
        avg_recall = results.get('avg_recall', 0)
        if avg_recall < self.recall_at_10_target:
            logger.error(f"Average recall@10 {avg_recall:.2%} below target {self.recall_at_10_target:.2%}")
            return False
        
        # Check latency
        latency_p95 = results.get('latency_p95', float('inf'))
        if latency_p95 > self.latency_p95_max:
            logger.error(f"P95 latency {latency_p95:.2f}s exceeds limit {self.latency_p95_max}s")
            return False
        
        logger.info("RAG Q&A PoC validation passed")
        return True
    
    def get_pass_criteria(self) -> Dict[str, Any]:
        """Get pass/fail criteria for this PoC"""
        return {
            'accuracy_min': self.accuracy_target,
            'hallucination_max': self.hallucination_max,
            'recall_at_10_min': self.recall_at_10_target,
            'latency_p95_max': self.latency_p95_max,
            'faithfulness_min': 0.7  # 70% faithfulness target
        }

def main():
    """Main entry point for RAG Q&A PoC"""
    import argparse
    
    parser = argparse.ArgumentParser(description='RAG Q&A PoC')
    parser.add_argument('--cfg', required=True, help='Configuration file path')
    parser.add_argument('--artifacts', required=True, help='Artifacts directory')
    parser.add_argument('--fail-fast', action='store_true', help='Fail fast on errors')
    
    args = parser.parse_args()
    
    result = run_poc_async(RAGQnAPoC, args.cfg, args.artifacts, args.fail_fast)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()
