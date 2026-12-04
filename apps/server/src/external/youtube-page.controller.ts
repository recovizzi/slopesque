// GET /embed/youtube/:id — the chat's YouTube player page, and GET /embed/youtube.js — its script (youtube-page.ts;
// openspec: fix-chat-youtube). An id that is no YouTube id: 404.
import { Controller, Get, Header, NotFoundException, Param } from '@nestjs/common';
import { YOUTUBE_ID } from '@slopesque/shared';
import { YOUTUBE_PAGE, YOUTUBE_PAGE_HEADERS, YOUTUBE_SCRIPT } from './youtube-page.js';

const H = YOUTUBE_PAGE_HEADERS;

@Controller('embed')
export class YoutubePageController {
  @Get('youtube.js')
  @Header('Content-Type', 'text/javascript; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=3600')
  @Header('X-Content-Type-Options', 'nosniff')
  script() {
    return YOUTUBE_SCRIPT;
  }

  @Get('youtube/:id')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Content-Security-Policy', H['Content-Security-Policy'])
  @Header('Referrer-Policy', H['Referrer-Policy'])
  @Header('X-Content-Type-Options', H['X-Content-Type-Options'])
  page(@Param('id') id: string) {
    if (!YOUTUBE_ID.test(id)) throw new NotFoundException();
    return YOUTUBE_PAGE;
  }
}
