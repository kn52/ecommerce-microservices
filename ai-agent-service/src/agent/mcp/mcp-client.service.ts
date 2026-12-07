
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';

interface McpConnectionOptions {
  url: string;
  token?: string;
}

@Injectable()
export class McpClientService {
  private readonly logger = new Logger(McpClientService.name);

  async listTools(options: McpConnectionOptions) {
    return this.execute(options, async (client) => {
      const result = await client.listTools();

      this.logger.log(
        `Discovered MCP tools: ${result.tools.map(tool => tool.name).join(', ')}`,
      );

      return result;
    });
  }

  async callTool(
    options: McpConnectionOptions,
    toolName: string,
    args: Record<string, unknown> = {},
  ) {
    this.logger.log(`[MCP] Executing: ${toolName}`);
    this.logger.log(`[MCP] Arguments: ${JSON.stringify(args)}`);

    return this.execute(options, async (client) => {
      const result = await client.callTool({
        name: toolName,
        arguments: args,
      });

      if (result.isError) {
        this.logger.error(`[MCP] Tool failed: ${toolName}`);
      } else {
        this.logger.log(`[MCP] Completed: ${toolName}`);
      }

      return result;
    });
  }

  private async execute<T>(
    options: McpConnectionOptions,
    operation: (client: Client) => Promise<T>,
  ): Promise<T> {
    const client = new Client({
      name: 'shopmate-ai-agent',
      version: '1.0.0',
    });

    const transport = new StreamableHTTPClientTransport(
      new URL(options.url),
      options.token
        ? {
            requestInit: {
              headers: {
                Authorization: `Bearer ${options.token}`,
              },
            },
          }
        : undefined,
    );

    try {
      await client.connect(transport);
      return await operation(client);
    } catch (error) {
      this.logger.error(
        '[MCP] Connection or operation failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw new ServiceUnavailableException(
        'MCP server is unavailable or tool execution failed.',
      );
    } finally {
      try {
        await client.close();
      } catch (error) {
        this.logger.warn(
          '[MCP] Client cleanup failed',
          error instanceof Error ? error.message : String(error),
        );
      }
    }
  }
}
