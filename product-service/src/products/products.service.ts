
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { StockDto } from './dto/stock.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  // CREATE
  async create(createProductDto: CreateProductDto) {
    return this.prisma.product.create({
      data: {
        name: createProductDto.name,
        description: createProductDto.description,
        price: createProductDto.price,
        stock: createProductDto.stock ?? 0,
      },
    });
  }

  // GET ALL
  async findAll() {
    return this.prisma.product.findMany({
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // GET BY ID
  async findOne(id: number) {
    const product = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new NotFoundException(
        `Product with ID ${id} not found`,
      );
    }

    return product;
  }

  // UPDATE
  async update(id: number, updateProductDto: UpdateProductDto) {
    await this.findOne(id);

    return this.prisma.product.update({
      where: { id },
      data: updateProductDto,
    });
  }

  // DELETE
  async remove(id: number) {
    await this.findOne(id);

    await this.prisma.product.delete({
      where: { id },
    });

    return {
      message: 'Product deleted successfully',
      id,
    };
  }


  // RESERVE STOCK
  async reserveStock(id: number, dto: StockDto) {
    const result = await this.prisma.product.updateMany({
      where: {
        id,
        stock: {
          gte: dto.quantity,
        },
      },
      data: {
        stock: {
          decrement: dto.quantity,
        },
      },
    });

    if (result.count === 0) {
      const product = await this.prisma.product.findUnique({
        where: { id },
      });

      if (!product) {
        throw new NotFoundException('Product not found');
      }

      throw new ConflictException('Insufficient stock');
    }

    return this.findOne(id);
  }

  // RELEASE STOCK
  async releaseStock(id: number, dto: StockDto) {
    const result = await this.prisma.product.updateMany({
      where: { id },
      data: {
        stock: {
          increment: dto.quantity,
        },
      },
    });

    if (result.count === 0) {
      throw new NotFoundException('Product not found');
    }

    return this.findOne(id);
  }
}
