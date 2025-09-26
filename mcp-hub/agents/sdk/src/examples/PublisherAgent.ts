import { BaseAgent, AgentConfig } from "../BaseAgent.js";

export class PublisherAgent extends BaseAgent {
  constructor(config: AgentConfig) {
    super({
      ...config,
      kinds: ["publisher", "content"],
      budget: config.budget || 2.0 // Higher budget for publishing tasks
    });
  }

  protected async handle(content: string) { 
    return { plan: content }; 
  }

  async postToSlack(channel: string, text: string) {
    // MCP server "slack" must expose tool "slack.postMessage"
    return this.useTool("slack.postMessage", { channel, text }, "slack");
  }

  async createGithubIssue(repo: string, title: string, body: string) {
    // MCP server "github" exposing "github.createIssue"
    return this.useTool("github.createIssue", { repo, title, body }, "github");
  }

  async sendEmail(to: string, subject: string, body: string) {
    // MCP server "email" exposing "email.send"
    return this.useTool("email.send", { to, subject, body }, "email");
  }

  async publishToMultiplePlatforms(content: string, platforms: { type: string; params: any }[]) {
    const tools = platforms.map(platform => ({
      tool: `${platform.type}.publish`,
      params: platform.params
    }));
    
    return await this.executeWorkflow(tools);
  }

  async schedulePublishing(content: string, platforms: string[], scheduleTime?: Date) {
    const tools = platforms.map(platform => ({
      tool: "schedule_post",
      params: { content, platform, scheduleTime: scheduleTime?.toISOString() }
    }));
    
    return await this.executeWorkflow(tools);
  }

  async publishWithAnalysis(content: string, platform: string) {
    const tools = [
      { tool: "content.analyze", params: { content } },
      { tool: `${platform}.publish`, params: { content } },
      { tool: "analytics.track", params: { event: "publish", platform, content } }
    ];
    
    return await this.processWithTools(`Publish and analyze content on ${platform}`, tools);
  }
}
