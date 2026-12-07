
import { Injectable, Logger } from '@nestjs/common';
import { ProductMcpService } from '../mcp/product-mcp-client.service';

@Injectable()
export class ProductAgentService {
  private readonly logger = new Logger(ProductAgentService.name);

  constructor(
    private readonly productMcpService: ProductMcpService,
  ) {}

  async executeTool(
    toolName: string,
    args: Record<string, unknown> = {},
  ) {
    const allowedTools = [
      'search_products',
      'recommend_products',
    ];

    if (!allowedTools.includes(toolName)) {
      throw new Error(`Unsupported product tool: ${toolName}`);
    }

    const filters: Record<string, unknown> = {};

    const allowedFilters = [
      'search',
      'minPrice',
      'maxPrice',
      'inStock',
      'page',
      'limit',
    ];

    for (const key of allowedFilters) {
      if (args[key] !== undefined) {
        filters[key] = args[key];
      }
    }

    if (toolName === 'recommend_products') {
      filters.page = 1;
      filters.limit = 10;
      filters.inStock = true;
    }

    this.logger.log(`Executing product tool: ${toolName}`);

    const result = await this.productMcpService.searchProducts(filters);

    const resultText = result.content
      .filter((item) => item.type === 'text')
      .map((item) => item.text)
      .join('\n');

    if (result.isError) {
      return {
        functionResponse: {
          name: toolName,
          response: {
            error: resultText || 'Unable to retrieve products.',
          },
        },
      };
    }

    let data: unknown;

    try {
      data = JSON.parse(resultText);
    } catch {
      data = {
        error: 'Invalid response from Product MCP Server.',
      };
    }

    return {
      functionResponse: {
        name: toolName,
        response: data,
      },
    };
  }
}
