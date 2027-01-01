import crowdfundAgentStudioImg from '../assets/images/market_crowdfund_agent_studio_1798792739020.jpg';
import crowdfundDevPlatformImg from '../assets/images/market_crowdfund_dev_platform_1798792739630.jpg';
import crowdfundMeetupGroupImg from '../assets/images/market_crowdfund_meetup_group_1798792740663.jpg';
import eventSalonStageImg from '../assets/images/market_event_salon_stage_1798792742393.jpg';
import eventLiveStudioImg from '../assets/images/market_event_live_studio_1798792742391.jpg';
import type { CommunityEventFormat, CommunityProductCategory } from '../types/agentnexus';

export interface ParsedEventDateStub {
  topLabel: string;
  mainDay: string;
  timeText: string;
}

/**
 * Deterministic editorial studio cover resolver for Crowdfund campaigns
 * (Kickstarter / Product Hunt visual cards).
 */
export function resolveCrowdfundCover(
  sourceType: 'product' | 'event',
  categoryOrFormat?: CommunityProductCategory | CommunityEventFormat,
  seedId = '',
): string {
  if (sourceType === 'event') {
    if (categoryOrFormat === 'online_live') return eventLiveStudioImg;
    if (categoryOrFormat === 'offline_meetup') return eventSalonStageImg;
    return crowdfundMeetupGroupImg;
  }

  if (categoryOrFormat === 'dev_tool' || categoryOrFormat === 'open_source') {
    return crowdfundDevPlatformImg;
  }
  if (categoryOrFormat === 'agent_platform' || categoryOrFormat === 'productivity') {
    return crowdfundAgentStudioImg;
  }
  // Fallback deterministic pick for vertical_ai or custom products
  const hash = seedId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return hash % 2 === 0 ? crowdfundAgentStudioImg : crowdfundDevPlatformImg;
}

/**
 * Deterministic editorial studio cover resolver for Community Events
 * (Luma-style event thumbnails).
 */
export function resolveEventCover(format: CommunityEventFormat): string {
  if (format === 'online_live') return eventLiveStudioImg;
  if (format === 'offline_meetup') return eventSalonStageImg;
  return crowdfundMeetupGroupImg;
}

/**
 * Parses Chinese human-readable event start labels such as:
 * "本周六 14:00 - 17:30", "05月18日 19:30", "下周三 20:00", "2026-05-20 14:00"
 * into a structured Luma-style left calendar date-stub.
 */
export function parseEventDateStub(startTimeLabel: string): ParsedEventDateStub {
  const raw = (startTimeLabel || '').trim();
  const timeMatch = raw.match(/(\d{1,2}:\d{2})/);
  const timeText = timeMatch ? timeMatch[1] : '即将开始';

  // Match "MM月DD日" or "M/D" or "YYYY-MM-DD"
  const cnDate = raw.match(/(\d{1,2})月(\d{1,2})日?/);
  if (cnDate) {
    return {
      topLabel: `${cnDate[1]}月`,
      mainDay: cnDate[2].padStart(2, '0'),
      timeText,
    };
  }

  const isoDate = raw.match(/(?:\d{4}[-/])?(\d{1,2})[-/](\d{1,2})/);
  if (isoDate) {
    return {
      topLabel: `${Number(isoDate[1])}月`,
      mainDay: isoDate[2].padStart(2, '0'),
      timeText,
    };
  }

  // Match Chinese weekday labels like "本周六", "下周三", "周五"
  const weekMatch = raw.match(/(本周|下周|周)(一|二|三|四|五|六|日|天)/);
  if (weekMatch) {
    return {
      topLabel: weekMatch[1] === '周' ? '日程' : weekMatch[1],
      mainDay: `周${weekMatch[2]}`,
      timeText,
    };
  }

  if (raw.includes('明天')) {
    return { topLabel: '近期', mainDay: '明天', timeText };
  }
  if (raw.includes('今天') || raw.includes('今晚')) {
    return { topLabel: '今日', mainDay: '今天', timeText };
  }

  return {
    topLabel: '活动',
    mainDay: raw.slice(0, 4) || '待定',
    timeText,
  };
}
