export class CheckpointStore {
  private checkpoints = new Map<string, any[]>();

  save(runId: string, data: any): string {
    if (!this.checkpoints.has(runId)) {
      this.checkpoints.set(runId, []);
    }

    const checkpointId = `${runId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const checkpoint = {
      id: checkpointId,
      timestamp: new Date().toISOString(),
      data
    };

    this.checkpoints.get(runId)!.push(checkpoint);
    return checkpointId;
  }

  load(runId: string, checkpointId?: string): any {
    const runCheckpoints = this.checkpoints.get(runId);
    if (!runCheckpoints) return null;

    if (checkpointId) {
      return runCheckpoints.find(cp => cp.id === checkpointId);
    }

    return runCheckpoints[runCheckpoints.length - 1];
  }

  list(runId: string): any[] {
    return this.checkpoints.get(runId) || [];
  }

  clear(runId: string) {
    this.checkpoints.delete(runId);
  }

  clearAll() {
    this.checkpoints.clear();
  }
}
