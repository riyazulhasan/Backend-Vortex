export class ToolAdapter {
  private tools = new Map<string, any>();

  register(name: string, tool: any) {
    this.tools.set(name, tool);
  }

  async invoke(toolName: string, args: any, timeoutMs: number = 60000): Promise<any> {
    const tool = this.tools.get(toolName);
    if (!tool) {
      throw new Error(`Tool ${toolName} not found`);
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Tool ${toolName} timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      try {
        const result = tool(args);
        if (result instanceof Promise) {
          result
            .then(res => {
              clearTimeout(timeout);
              resolve(res);
            })
            .catch(err => {
              clearTimeout(timeout);
              reject(err);
            });
        } else {
          clearTimeout(timeout);
          resolve(result);
        }
      } catch (err) {
        clearTimeout(timeout);
        reject(err);
      }
    });
  }

  listTools(): string[] {
    return Array.from(this.tools.keys());
  }

  getTool(name: string): any {
    return this.tools.get(name);
  }
}
