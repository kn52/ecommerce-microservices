
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.getOrThrow<string>('SMTP_HOST');
    const port = Number(
      this.configService.getOrThrow<string>('SMTP_PORT'),
    );

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: this.configService.getOrThrow<string>('SMTP_USER'),
        pass: this.configService.getOrThrow<string>('SMTP_PASS'),
      },
    });
  }

  async sendOrderConfirmation(
    email: string,
    orderId: number,
    amount: string,
  ) {
    const from = this.configService.getOrThrow<string>('SMTP_FROM');

    const result = await this.transporter.sendMail({
      from,
      to: email,
      subject: `Order #${orderId} confirmed`,
      text: `Your payment was successful. Your order #${orderId} is confirmed. Total amount: ${amount}.`,
      html: `
        <h2>Thank you for your order!</h2>
        <p>Your payment was successful.</p>
        <p><strong>Order ID:</strong> ${orderId}</p>
        <p><strong>Amount:</strong> ${amount}</p>
        <p>Your order has been confirmed.</p>
      `,
    });

    this.logger.log(
      `Confirmation email sent for order ${orderId}. Message ID: ${result.messageId}`,
    );
  }
}
