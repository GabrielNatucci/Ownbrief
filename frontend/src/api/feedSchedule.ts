import { request } from './client';

export interface FeedScheduleWrite {
  enabled: boolean;
  frequency: 'daily' | 'weekly';
  times: string[];
  weekdays: number[];
}

export interface FeedSchedule extends FeedScheduleWrite {
  timezone: string;
}

const PATH = '/feed-schedule';

export function getFeedSchedule(): Promise<FeedSchedule> {
  return request<FeedSchedule>(PATH);
}

export function saveFeedSchedule(
  schedule: FeedScheduleWrite
): Promise<FeedSchedule> {
  return request<FeedSchedule>(PATH, {
    method: 'PUT',
    body: JSON.stringify(schedule)
  });
}
