export class BudgetManager {
  private totalLatency = 0;
  private totalTokens = 0;
  private totalCost = 0;

  addLatency(ms: number) {
    this.totalLatency += ms;
  }

  addTokens(count: number) {
    this.totalTokens += count;
  }

  addCost(usd: number) {
    this.totalCost += usd;
  }

  getLatency(): number {
    return this.totalLatency;
  }

  getTokens(): number {
    return this.totalTokens;
  }

  getCost(): number {
    return this.totalCost;
  }

  reset() {
    this.totalLatency = 0;
    this.totalTokens = 0;
    this.totalCost = 0;
  }

  isWithinBudget(budgets: { latency_ms?: number; tokens?: number; cost_usd?: number }): boolean {
    if (budgets.latency_ms && this.totalLatency > budgets.latency_ms) return false;
    if (budgets.tokens && this.totalTokens > budgets.tokens) return false;
    if (budgets.cost_usd && this.totalCost > budgets.cost_usd) return false;
    return true;
  }
}
