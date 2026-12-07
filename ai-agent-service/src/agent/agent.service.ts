
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import {
  GoogleGenAI,
  FunctionDeclaration,
  Type,
  Content,
} from '@google/genai';

import { ProductMcpService } from './mcp/product-mcp-client.service';
import { OrderMcpService } from './mcp/order-mcp-client.service';

import { ProductAgentService } from './services/product-agent.service';
import { OrderAgentService } from './services/order-agent.service';

@Injectable()
export class AgentService {
  private readonly logger = new Logger(AgentService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly productMcpService: ProductMcpService,
    private readonly orderMcpService: OrderMcpService,
    private readonly productAgentService: ProductAgentService,
    private readonly orderAgentService: OrderAgentService,
  ) {}

  private readonly recommendProductsTool: FunctionDeclaration = {
    name: 'recommend_products',
    description:
      'Recommend relevant products based on customer preferences, keywords, and budget.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        search: {
          type: Type.STRING,
          description: 'Product keyword or category.',
        },
        minPrice: {
          type: Type.NUMBER,
          description: 'Minimum product price.',
        },
        maxPrice: {
          type: Type.NUMBER,
          description: 'Maximum product price.',
        },
      },
    },
  };

  async chat(message: string, token: string) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');

    const model =
      this.configService.get<string>('GEMINI_MODEL') ??
      'gemini-3.5-flash';

    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Gemini API key is not configured.',
      );
    }

    try {
      const ai = new GoogleGenAI({ apiKey });

      // Discover Product MCP tools.
      const productTools = await this.productMcpService.listTools();

      // Discover Order MCP tools using customer authentication.
      const orderTools = await this.orderMcpService.listTools(token);

      const productDeclarations: FunctionDeclaration[] =
        productTools.tools.map((tool) => ({
          name: tool.name,
          description: tool.description ?? '',
          parametersJsonSchema: tool.inputSchema,
        }));

      const orderDeclarations: FunctionDeclaration[] =
        orderTools.tools.map((tool) => ({
          name: tool.name,
          description: tool.description ?? '',
          parametersJsonSchema: tool.inputSchema,
        }));

      const allToolDeclarations: FunctionDeclaration[] = [
        ...productDeclarations,
        ...orderDeclarations,
        this.recommendProductsTool,
      ];

      this.logger.log(
        `Product MCP tools: ${productTools.tools
          .map((tool) => tool.name)
          .join(', ')}`,
      );

      this.logger.log(
        `Order MCP tools: ${orderTools.tools
          .map((tool) => tool.name)
          .join(', ')}`,
      );

      const systemInstruction = `
You are ShopMate AI, an intelligent e-commerce shopping assistant.

You can help customers with product searches, recommendations,
and order tracking.

TOOL USAGE:

- search_products: Search and browse available products.
- recommend_products: Recommend products based on customer preferences and budget.
- get_my_orders: Retrieve the authenticated customer's orders or track a specific order.

RULES:

- Always use tools to retrieve actual product and order information.
- Never invent product names, prices, stock, order IDs, or statuses.
- Order information must belong only to the authenticated customer.
- Never expose another customer's information.
- Do not claim an order has been modified or cancelled.
- If no matching records are found, clearly inform the customer.
- Give concise responses.
`;

      // First Gemini request.
      const response = await ai.models.generateContent({
        model,
        contents: message,
        config: {
          systemInstruction,
          tools: [
            {
              functionDeclarations: allToolDeclarations,
            },
          ],
        },
      });

      const functionCalls = response.functionCalls ?? [];

      if (functionCalls.length === 0) {
        return {
          success: true,
          userMessage: message,
          reply: response.text ?? 'I could not generate a response.',
        };
      }

      this.logger.log(
        `Gemini requested tools: ${functionCalls
          .map((call) => call.name)
          .join(', ')}`,
      );

      // Execute tools through their respective Agent services.
      const functionResponseParts = await Promise.all(
        functionCalls.map(async (call) => {
          const toolName = call.name;

          if (!toolName) {
            return {
              name: 'unknown',
              response: {
                error: 'Tool name is missing.',
              },
            };
          }

          const args =
            (call.args ?? {}) as Record<string, unknown>;

          try {
            if (
              toolName === 'search_products' ||
              toolName === 'recommend_products'
            ) {
              const result =
                await this.productAgentService.executeTool(
                  toolName,
                  args,
                );

              return result.functionResponse;
            }

            if (toolName === 'get_my_orders') {
              const result =
                await this.orderAgentService.executeTool(
                  toolName,
                  args,
                  token,
                );

              return result.functionResponse;
            }

            return {
              name: toolName,
              response: {
                error: `Unsupported tool: ${toolName}`,
              },
            };
          } catch (error) {
            this.logger.error(
              `Tool execution failed: ${toolName}`,
              error instanceof Error ? error.stack : String(error),
            );

            return {
              name: toolName,
              response: {
                error: 'Unable to execute the requested tool.',
              },
            };
          }
        }),
      );

      // Explicitly type the conversation to avoid Part[] inference.
      const modelContent = response.candidates?.[0]?.content;

      if (!modelContent) {
        throw new ServiceUnavailableException(
          'Gemini did not return a valid function-call response.',
        );
      }

      const conversation: Content[] = [
        {
          role: 'user',
          parts: [
            {
              text: message,
            },
          ],
        },
        modelContent,
        {
          role: 'user',
          parts: functionResponseParts.map((result) => ({
            functionResponse: {
              name: result.name,
              response: result.response as Record<string, unknown>,
            },
          })),
        },
      ];



      // Second Gemini request with MCP tool results.
      const secondResponse = await ai.models.generateContent({
        model,
        contents: conversation,
        config: {
          systemInstruction,
        },
      });

      return {
        success: true,
        userMessage: message,
        reply:
          secondResponse.text ?? 'I could not generate a response.',
      };
    } catch (error) {
      this.logger.error(
        'AI Agent execution failed',
        error instanceof Error ? error.stack : String(error),
      );

      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'AI Agent is currently unavailable.',
      );
    }
  }
}
