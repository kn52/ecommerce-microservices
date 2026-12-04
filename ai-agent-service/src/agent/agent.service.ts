import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';

@Injectable()
export class AgentService {
  constructor(private readonly configService: ConfigService) {}

  async chat(message: string) {
    const _apiKey = this.configService.get<string>('GEMINI_API_KEY');
    const _model = this.configService.get<string>('GEMINI_MODEL');

    if (!_apiKey || !_model) {
      throw new ServiceUnavailableException(
        'Gemini API key or model is not configured.',
      );
    }

    try {
      const ai = new GoogleGenAI({ apiKey: _apiKey });

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash', //_model,
        contents: message,
        config: {
          systemInstruction:
            'You are ShopMate AI, a helpful e-commerce shopping assistant. ' +
            'Help users with product questions, shopping advice, and order-related queries. ' +
            'Do not claim to have checked products or orders unless you have access to actual data.',
        },
      });

      const reply = response.text?.trim();

      return {
        success: true,
        userMessage: message,
        reply: reply || 'Sorry, I could not generate a response.',
      };
    } catch (error: any) {
      console.error('Gemini API Error:', {
        name: error?.name,
        message: error?.message,
        status: error?.status,
        statusText: error?.statusText,
      });

      throw new ServiceUnavailableException(
        'Unable to get a response from Gemini. Please try again.',
      );
    }
  }
}