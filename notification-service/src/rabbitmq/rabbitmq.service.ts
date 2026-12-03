
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import * as amqp from 'amqplib';

import { MailService } from '../mail/mail.service';

interface PaymentCompletedEvent {
  event: string;
  paymentId: number;
  orderId: number;
  userId: number;
  amount: string;
  status: string;
}

@Injectable()
export class RabbitmqService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RabbitmqService.name);

  private connection!: amqp.ChannelModel;
  private channel!: amqp.Channel;

  private readonly exchange = 'payment.events';
  private readonly queue = 'notification.payment.completed';

  constructor(private readonly mailService: MailService) {}

  async onModuleInit() {
    try {
      const url = process.env.RABBITMQ_URL;

      if (!url) {
        throw new Error('RABBITMQ_URL is not configured');
      }

      // Connect to RabbitMQ
      this.connection = await amqp.connect(url);

      this.connection.on('error', (error) => {
        this.logger.error('RabbitMQ connection error', error);
      });

      this.connection.on('close', () => {
        this.logger.warn('RabbitMQ connection closed');
      });

      // Create channel
      this.channel = await this.connection.createChannel();

      this.channel.on('error', (error) => {
        this.logger.error('RabbitMQ channel error', error);
      });

      this.channel.on('close', () => {
        this.logger.warn('RabbitMQ channel closed');
      });

      // Create fanout exchange
      await this.channel.assertExchange(this.exchange, 'fanout', {
        durable: true,
      });

      // Create notification queue
      await this.channel.assertQueue(this.queue, {
        durable: true,
      });

      // Bind notification queue to exchange
      await this.channel.bindQueue(
        this.queue,
        this.exchange,
        '',
      );

      // Process one message at a time
      await this.channel.prefetch(1);

      this.logger.log('RabbitMQ connected successfully');
      this.logger.log(`Exchange: ${this.exchange}`);
      this.logger.log(`Queue: ${this.queue}`);

      // Start consuming messages
      await this.channel.consume(
        this.queue,
        async (message) => {
          if (!message) return;

          try {
            const data: PaymentCompletedEvent = JSON.parse(
              message.content.toString(),
            );

            this.logger.log(
              `Received event: ${data.event}`,
            );

            // Validate event
            if (
              data.event !== 'PaymentCompleted' ||
              !Number.isInteger(data.paymentId) ||
              data.paymentId < 1 ||
              !Number.isInteger(data.orderId) ||
              data.orderId < 1 ||
              !Number.isInteger(data.userId) ||
              data.userId < 1 ||
              data.status !== 'SUCCESS'
            ) {
              this.logger.error('Invalid payment event');

              this.channel.nack(message, false, false);
              return;
            }

            // Simulated notification
            this.logger.log('================================');
            this.logger.log('PAYMENT SUCCESS NOTIFICATION');
            this.logger.log(`User ID: ${data.userId}`);
            this.logger.log(`Order ID: ${data.orderId}`);
            this.logger.log(`Payment ID: ${data.paymentId}`);
            this.logger.log(`Amount: ${data.amount}`);
            this.logger.log(
              'Message: Your order payment was successful!',
            );
            this.logger.log('================================');

            // Send email notification
            const recipientEmail = process.env.NOTIFICATION_TEST_EMAIL;

            if (!recipientEmail) {
              throw new Error('NOTIFICATION_TEST_EMAIL is not configured');
            }

            this.logger.log(`Sending confirmation email to: ${recipientEmail}`);

            await this.mailService.sendOrderConfirmation(
              recipientEmail,
              data.orderId,
              data.amount,
            );

            this.logger.log(`Email sent successfully for order ${data.orderId}`);

            // Acknowledge successful processing
            this.channel.ack(message);
          } catch (error) {
            this.logger.error(
              'Failed to process payment event',
              error instanceof Error
                ? error.stack
                : String(error),
            );

            // Requeue message if processing fails
            this.channel.nack(message, false, false);
          }
        },
        {
          noAck: false,
        },
      );

      this.logger.log('Notification consumer started successfully');
    } catch (error) {
      this.logger.error(
        'RabbitMQ initialization failed',
        error instanceof Error ? error.stack : String(error),
      );

      throw error;
    }
  }

  async onModuleDestroy() {
    try {
      if (this.channel) {
        await this.channel.close();
      }

      if (this.connection) {
        await this.connection.close();
      }

      this.logger.log('RabbitMQ connection closed successfully');
    } catch (error) {
      this.logger.error(
        'Error while closing RabbitMQ',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
