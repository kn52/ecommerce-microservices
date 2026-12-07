
import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { 
  GoogleGenAI,
  FunctionDeclaration,
  Type,
} from '@google/genai';
import { firstValueFrom } from 'rxjs';
import { McpClientService } from './mcp-client.service';


interface Product {
  id: number;
  name: string;
  description: string | null;
  price: number | string;
  stock: number;
}

@Injectable()
export class AgentService {
  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
     private readonly mcpClientService: McpClientService,
  ) {}

  
  private async searchProducts(
    params: Record<string, string | number | boolean> = {},
  ): Promise<Product[]> {
    const gatewayUrl = this.configService.get<string>('API_GATEWAY_URL');

    if (!gatewayUrl) {
      throw new ServiceUnavailableException(
        'API Gateway URL is not configured.',
      );
    }

    try {
      const response = await firstValueFrom(
        this.httpService.get(
          `${gatewayUrl}/products/search`,
          { params },
        ),
      );

      return response.data.data;
    } catch (error: any) {
      console.error('Product Search Error:', {
        message: error?.message,
        status: error?.response?.status,
      });

      throw new ServiceUnavailableException(
        'Unable to search products.',
      );
    }
  }

  private async getCustomerOrders(token: string) {
    const gatewayUrl =
      this.configService.get<string>('API_GATEWAY_URL');

    if (!gatewayUrl) {
      throw new ServiceUnavailableException(
        'API Gateway URL is not configured.',
      );
    }

    try {
      const response = await firstValueFrom(
        this.httpService.get(`${gatewayUrl}/orders`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      );

      return response.data;
    } catch (error: any) {
      console.error('Order Tracking Error:', {
        message: error?.message,
        status: error?.response?.status,
      });

      if (error?.response?.status === 401) {
        throw new ServiceUnavailableException(
          'Customer authentication failed.',
        );
      }

      throw new ServiceUnavailableException(
        'Unable to retrieve customer orders.',
      );
    }
  }

  
  async chat(message: string, token: string) {
    const apiKey =
      this.configService.get<string>('GEMINI_API_KEY');

    const model =
      this.configService.get<string>('GEMINI_MODEL');

    if (!apiKey || !model) {
      throw new ServiceUnavailableException(
        'Gemini API key or model is not configured.',
      );
    }

    try {
      const ai = new GoogleGenAI({ apiKey });

      // Discover tools from connected MCP servers
      const mcpTools = await this.mcpClientService.listTools();

      const mcpFunctionDeclarations: FunctionDeclaration[] =
        mcpTools.tools.map((tool) => ({
          name: tool.name,
          description: tool.description ?? '',
          parametersJsonSchema: tool.inputSchema,
        }));

      console.log(
        'MCP Tools discovered:',
        mcpTools.tools.map((tool) => tool.name),
      );

      const systemInstruction =
        'You are ShopMate AI, a helpful e-commerce shopping assistant. ' +
        'Use search_products when users ask to find, search, or list products. ' +
        'Use recommend_products when users ask for product recommendations. ' +
        'Use get_my_orders when users ask to track an order, check order status, or view their recent orders. ' +
        'For order tracking, use only the authenticated customer order data returned by the tool. ' +
        'Never invent order IDs, order statuses, dates, or amounts. ' +
        'Never claim access to another customer’s orders. ' +
        'Use actual tool results only. ' +
        'Do not perform order cancellations, updates, or other order actions.';

      // 1. Send user question and tool declaration to Gemini.
      const response = await ai.models.generateContent({
        model,
        contents: message,
        config: {
          systemInstruction,
          tools: [
            {
              functionDeclarations: [
                ...mcpFunctionDeclarations,
                // this.searchProductsTool,
                this.recommendProductsTool,
                this.getMyOrdersTool,
              ],
            },
          ],
        },
      });

      const functionCalls = response.functionCalls;

      // 2. If Gemini does not request a tool, return its answer.
      if (!functionCalls || functionCalls.length === 0) {
        return {
          success: true,
          userMessage: message,
          reply:
            response.text?.trim() ||
            'Sorry, I could not generate a response.',
        };
      }

      // 3. Execute Gemini's requested function.
      const functionResponseParts = await Promise.all(
         functionCalls.map(async (call) => {
          // Order tracking
          if (call.name === 'get_my_orders') {
            const args = (call.args ?? {}) as {
              orderId?: number;
            };

            const orders = await this.getCustomerOrders(token);

            let customerOrders = orders;

            if (args.orderId !== undefined) {
              const orderId = Number(args.orderId);

              if (!Number.isInteger(orderId) || orderId <= 0) {
                return {
                  functionResponse: {
                    name: 'get_my_orders',
                    response: {
                      error: 'Invalid order ID.',
                    },
                  },
                };
              }

              customerOrders = orders.filter(
                (order: { id: number }) => order.id === orderId,
              );
            }

            return {
              functionResponse: {
                name: 'get_my_orders',
                response: {
                  orders: customerOrders.slice(0, 10),
                  message:
                    customerOrders.length === 0
                      ? 'No matching orders found for this customer.'
                      : 'Customer orders retrieved successfully.',
                },
              },
            };
          }

          // Product search and recommendations
          if (
            call.name !== 'search_products' &&
            call.name !== 'recommend_products'
          ) {
            return {
              functionResponse: {
                name: call.name ?? 'unknown',
                response: { error: 'Unsupported function.' },
              },
            };
          }

          const args = (call.args ?? {}) as Record<
            string,
            string | number | boolean
          >;

          const allowedArgs = [
            'search',
            'minPrice',
            'maxPrice',
            'inStock',
            'page',
            'limit',
          ];

          const filters = Object.fromEntries(
            Object.entries(args).filter(([key]) =>
              allowedArgs.includes(key),
            ),
          ) as Record<string, string | number | boolean>;

          if (call.name === 'recommend_products') {
            filters.page = 1;
            filters.limit = Math.min(Number(filters.limit ?? 10), 10);
            filters.inStock = true;
          }

          // const products = await this.searchProducts(filters);

          const mcpResult = await this.mcpClientService.callTool(
              'search_products',
              filters,
            );

            const resultText = mcpResult.content
              .filter((item) => item.type === 'text')
              .map((item) => item.text)
              .join('\n');

            if (mcpResult.isError) {
              return {
                functionResponse: {
                  name: call.name!,
                  response: {
                    error: resultText || 'Product search failed.',
                  },
                },
              };
            }

            let products: unknown;

            try {
              products = JSON.parse(resultText);
            } catch {
              products = resultText;
            }

          return {
            functionResponse: {
              name: call.name!,
              response: { products },
            },
          };
        }),
      );

      // 4. Send function execution results back to Gemini.
      const modelContent = response.candidates?.[0]?.content;

      if (!modelContent) {
        throw new Error('Gemini did not return function call content.');
      }

      const finalResponse = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [{ text: message }],
          },
          modelContent,
          {
            role: 'user',
            parts: functionResponseParts,
          },
        ],
        config: {
          systemInstruction,
        },
      });

      return {
        success: true,
        userMessage: message,
        reply:
          finalResponse.text?.trim() ||
          'Sorry, I could not generate a response.',
      };
    } catch (error: any) {
      console.error('AI Agent Error:', {
        name: error?.name,
        message: error?.message,
        status: error?.status,
      });

      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'Unable to process your request. Please try again.',
      );
    }
  }

  private readonly searchProductsTool: FunctionDeclaration = {
    name: 'search_products',
    description:
      'Search the store database for products by keyword, price range, and stock availability.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        search: {
          type: Type.STRING,
          description: 'Product name or description keyword.',
        },
        minPrice: {
          type: Type.NUMBER,
          description: 'Minimum product price.',
        },
        maxPrice: {
          type: Type.NUMBER,
          description: 'Maximum product price.',
        },
        inStock: {
          type: Type.BOOLEAN,
          description: 'Whether to return only products in stock.',
        },
        page: {
          type: Type.NUMBER,
          description: 'Page number.',
        },
        limit: {
          type: Type.NUMBER,
          description: 'Number of products, maximum 50.',
        },
      },
    },
  };

  private readonly recommendProductsTool: FunctionDeclaration = {
    name: 'recommend_products',
    description:
      'Find products that best match the customer preferences, budget, and requirements. Use this when the customer asks for recommendations or suggestions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        search: {
          type: Type.STRING,
          description: 'Product name, brand, or type the customer wants.',
        },
        minPrice: {
          type: Type.NUMBER,
          description: 'Minimum budget.',
        },
        maxPrice: {
          type: Type.NUMBER,
          description: 'Maximum budget.',
        },
        inStock: {
          type: Type.BOOLEAN,
          description: 'Whether to recommend only available products.',
        },
        limit: {
          type: Type.NUMBER,
          description: 'Maximum number of products to consider.',
        },
      },
    },
  };

  private readonly getMyOrdersTool: FunctionDeclaration = {
    name: 'get_my_orders',
    description:
      'Retrieve the authenticated customer’s orders. Use this tool whenever the customer asks to track an order, check order status, view recent orders, or find their latest order. Never retrieve another customer’s orders.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderId: {
          type: Type.NUMBER,
          description:
            'Optional order ID if the customer asks about a specific order.',
        },
      },
    },
  };
}
