import express from 'express';
import { MetaContractManager } from './meta_contracts.js';
import { HyperContractManager } from './hypercontracts.js';

const router = express.Router();

// Initialize contract managers
const metaContractManager = new MetaContractManager();
const hyperContractManager = new HyperContractManager();

// Meta Contract Routes

// POST /contracts/meta - Create meta contract
router.post('/contracts/meta', (req, res) => {
  try {
    const contract = metaContractManager.createContract(req.body);
    res.status(201).json(contract);
  } catch (error: any) {
    res.status(400).json({ error: { code: 'INVALID_CONTRACT', message: error.message } });
  }
});

// GET /contracts/meta - List meta contracts
router.get('/contracts/meta', (req, res) => {
  const contracts = metaContractManager.listContracts();
  res.json(contracts);
});

// GET /contracts/meta/:id - Get meta contract
router.get('/contracts/meta/:id', (req, res) => {
  const contract = metaContractManager.getContract(req.params.id);
  if (!contract) {
    return res.status(404).json({ error: { code: 'CONTRACT_NOT_FOUND', message: 'Contract not found' } });
  }
  res.json(contract);
});

// PUT /contracts/meta/:id - Update meta contract
router.put('/contracts/meta/:id', (req, res) => {
  const contract = metaContractManager.updateContract(req.params.id, req.body);
  if (!contract) {
    return res.status(404).json({ error: { code: 'CONTRACT_NOT_FOUND', message: 'Contract not found' } });
  }
  res.json(contract);
});

// DELETE /contracts/meta/:id - Delete meta contract
router.delete('/contracts/meta/:id', (req, res) => {
  const deleted = metaContractManager.deleteContract(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: { code: 'CONTRACT_NOT_FOUND', message: 'Contract not found' } });
  }
  res.json({ message: 'Contract deleted' });
});

// POST /contracts/meta/:id/validators - Add validator to meta contract
router.post('/contracts/meta/:id/validators', (req, res) => {
  const validator = metaContractManager.addValidator(req.params.id, req.body);
  if (!validator) {
    return res.status(404).json({ error: { code: 'CONTRACT_NOT_FOUND', message: 'Contract not found' } });
  }
  res.status(201).json(validator);
});

// POST /contracts/meta/:id/negotiators - Add negotiator to meta contract
router.post('/contracts/meta/:id/negotiators', (req, res) => {
  const negotiator = metaContractManager.addNegotiator(req.params.id, req.body);
  if (!negotiator) {
    return res.status(404).json({ error: { code: 'CONTRACT_NOT_FOUND', message: 'Contract not found' } });
  }
  res.status(201).json(negotiator);
});

// POST /contracts/meta/:id/validate - Validate data against meta contract
router.post('/contracts/meta/:id/validate', (req, res) => {
  const { data } = req.body;
  const result = metaContractManager.validateContract(req.params.id, data);
  res.json(result);
});

// HyperContract Routes

// POST /contracts/hyper - Create hyper contract
router.post('/contracts/hyper', (req, res) => {
  try {
    const contract = hyperContractManager.createHyperContract(req.body);
    res.status(201).json(contract);
  } catch (error: any) {
    res.status(400).json({ error: { code: 'INVALID_CONTRACT', message: error.message } });
  }
});

// GET /contracts/hyper - List hyper contracts
router.get('/contracts/hyper', (req, res) => {
  const contracts = hyperContractManager.listHyperContracts();
  res.json(contracts);
});

// GET /contracts/hyper/:id - Get hyper contract
router.get('/contracts/hyper/:id', (req, res) => {
  const contract = hyperContractManager.getHyperContract(req.params.id);
  if (!contract) {
    return res.status(404).json({ error: { code: 'CONTRACT_NOT_FOUND', message: 'Contract not found' } });
  }
  res.json(contract);
});

// PUT /contracts/hyper/:id - Update hyper contract
router.put('/contracts/hyper/:id', (req, res) => {
  const contract = hyperContractManager.updateHyperContract(req.params.id, req.body);
  if (!contract) {
    return res.status(404).json({ error: { code: 'CONTRACT_NOT_FOUND', message: 'Contract not found' } });
  }
  res.json(contract);
});

// DELETE /contracts/hyper/:id - Delete hyper contract
router.delete('/contracts/hyper/:id', (req, res) => {
  const deleted = hyperContractManager.deleteHyperContract(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: { code: 'CONTRACT_NOT_FOUND', message: 'Contract not found' } });
  }
  res.json({ message: 'Contract deleted' });
});

// POST /contracts/hyper/:id/execute - Execute hyper contract
router.post('/contracts/hyper/:id/execute', async (req, res) => {
  try {
    const result = await hyperContractManager.executeHyperContract(req.params.id, req.body);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: { code: 'EXECUTION_ERROR', message: error.message } });
  }
});

// POST /contracts/hyper/:id/validate - Validate data against hyper contract
router.post('/contracts/hyper/:id/validate', (req, res) => {
  const { data } = req.body;
  const result = hyperContractManager.validateHyperContract(req.params.id, data);
  res.json(result);
});

// Intent Management Routes

// POST /contracts/intents - Create intent
router.post('/contracts/intents', (req, res) => {
  try {
    const intent = hyperContractManager.createIntent(req.body);
    res.status(201).json(intent);
  } catch (error: any) {
    res.status(400).json({ error: { code: 'INVALID_INTENT', message: error.message } });
  }
});

// Policy Management Routes

// POST /contracts/policies - Create policy
router.post('/contracts/policies', (req, res) => {
  try {
    const policy = hyperContractManager.createPolicy(req.body);
    res.status(201).json(policy);
  } catch (error: any) {
    res.status(400).json({ error: { code: 'INVALID_POLICY', message: error.message } });
  }
});

// Guard Management Routes

// POST /contracts/guards - Create guard
router.post('/contracts/guards', (req, res) => {
  try {
    const guard = hyperContractManager.createGuard(req.body);
    res.status(201).json(guard);
  } catch (error: any) {
    res.status(400).json({ error: { code: 'INVALID_GUARD', message: error.message } });
  }
});

// Oracle Management Routes

// POST /contracts/oracles - Create oracle
router.post('/contracts/oracles', (req, res) => {
  try {
    const oracle = hyperContractManager.createOracle(req.body);
    res.status(201).json(oracle);
  } catch (error: any) {
    res.status(400).json({ error: { code: 'INVALID_ORACLE', message: error.message } });
  }
});

// Contract Negotiation Routes

// POST /contracts/negotiate - Negotiate contract terms
router.post('/contracts/negotiate', (req, res) => {
  const { contractId, terms, strategy } = req.body;
  
  // Mock negotiation logic
  const negotiation = {
    contractId,
    terms,
    strategy: strategy || 'auto',
    status: 'negotiating',
    proposals: [
      { id: 'prop1', terms: { ...terms, modified: true }, score: 0.8 },
      { id: 'prop2', terms: { ...terms, alternative: true }, score: 0.6 }
    ],
    createdAt: new Date().toISOString()
  };

  res.json(negotiation);
});

// Contract Analytics Routes

// GET /contracts/analytics - Get contract analytics
router.get('/contracts/analytics', (req, res) => {
  const analytics = {
    totalContracts: metaContractManager.listContracts().length + hyperContractManager.listHyperContracts().length,
    activeContracts: metaContractManager.listContracts().length,
    hyperContracts: hyperContractManager.listHyperContracts().length,
    validationSuccessRate: 0.95,
    averageExecutionTime: 1200,
    topPolicies: ['access_control', 'data_privacy', 'execution_timeout'],
    createdAt: new Date().toISOString()
  };

  res.json(analytics);
});

export default router;
