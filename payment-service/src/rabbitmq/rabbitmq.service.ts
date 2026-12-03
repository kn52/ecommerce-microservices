
import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';

import * as amqp from 'amqplib';

@Injectable()
export class RabbitmqService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RabbitmqService.name);

  private connection: amqp.ChannelModel;
  private channel: amqp.Channel;

    private readonly queue = 'payment.completed';

    async onModuleInit() {
      const rabbitmqUrl = process.env.RABBITMQ_URL;

      if (!rabbitmqUrl) {
          throw new Error('RABBITMQ_URL is not configured');
      }

      this.connection = await amqp.connect(rabbitmqUrl);

      this.channel = await this.connection.createChannel();

      await this.channel.assertQueue(this.queue, {
        durable: true,
      });

      this.logger.log('RabbitMQ connected successfully');
    }

    async publishPaymentCompleted(data: any) {
      if (!this.channel) {
        throw new Error('RabbitMQ channel is not available');
      }

      this.channel.sendToQueue(
        this.queue,
        Buffer.from(JSON.stringify(data)),
        {
          persistent: true,
          contentType: 'application/json',
        },
      );

      this.logger.log('PaymentCompleted event published');
    }

    async onModuleDestroy() {
    if (this.channel) {
      await this.channel.close();
    }

    if (this.connection) {
      await this.connection.close();
    }
  }
}
