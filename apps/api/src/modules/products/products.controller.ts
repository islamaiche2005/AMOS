import { Controller, Get, Post, Patch, Delete, Version } from '@nestjs/common';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Version('1') @Get() async findAll() { return { message: 'Products list — Phase 3' }; }
  @Version('1') @Get(':id') async findOne() { return { message: 'Product detail — Phase 3' }; }
  @Version('1') @Post() async create() { return { message: 'Product create — Phase 3' }; }
  @Version('1') @Patch(':id') async update() { return { message: 'Product update — Phase 3' }; }
  @Version('1') @Delete(':id') async remove() { return { message: 'Product delete — Phase 3' }; }
}
