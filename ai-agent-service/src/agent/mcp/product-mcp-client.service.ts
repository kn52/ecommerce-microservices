
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { McpClientService } from './mcp-client.service';

@Injectable()
export class ProductMcpService {
  private readonly mcpUrl: string;

  constructor(
    private readonly mcpClient: McpClientService,
    private readonly configService: ConfigService,
  ) {
    this.mcpUrl =
      this.configService.get<string>('PRODUCT_MCP_URL') ??
      'http://localhost:3021/mcp';
  }

  async listTools() {
    return this.mcpClient.listTools({
      url: this.mcpUrl,
    });
  }

  async searchProducts(
    filters: Record<string, unknown> = {},
  ) {
    return this.mcpClient.callTool(
      { url: this.mcpUrl },
      'search_products',
      filters,
    );
  }
}
