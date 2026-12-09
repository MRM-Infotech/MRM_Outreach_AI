import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { ScraperService } from './scraper.service';

@Controller('scraper')
export class ScraperController {
  constructor(private readonly scraperService: ScraperService) {}

  @Post('single')
  async scrapeSingle(@Body('url') url: string) {
    if (!url || !url.trim()) {
      throw new BadRequestException('URL is required');
    }
    return this.scraperService.scrapeWebsite(url);
  }

  @Post('batch')
  async scrapeBatch(@Body('urls') urls: string[]) {
    if (!Array.isArray(urls) || urls.length === 0) {
      throw new BadRequestException('An array of URLs is required');
    }
    const results = [];
    for (const url of urls.slice(0, 10)) {
      results.push(await this.scraperService.scrapeWebsite(url));
    }
    return { count: results.length, results };
  }
}
