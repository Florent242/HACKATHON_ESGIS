import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { ContactService } from './contact.service';
import { CreateContactDto } from './dto/create-contact.dto';

@ApiTags('contact')
@Controller('contact')
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Envoyer un message via le formulaire de contact' })
  @ApiResponse({ status: 201, description: 'Message enregistré' })
  async create(@Body() dto: CreateContactDto, @Req() req: Request) {
    const result = await this.contactService.submit(dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return {
      success: true,
      ...result,
      message:
        'Votre message a bien été envoyé. Notre équipe vous répondra rapidement.',
    };
  }
}
