/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface TimelineItem {
  id: string;
  title: string;
  description?: string;
  timestamp: Date;
  completed: boolean;
}

export type TimeGroupLabel = 
  | "已過期" 
  | "現在(now)" 
  | "即將到來 (1小時內)" 
  | "今天稍後" 
  | "明天" 
  | "未來";

export interface TimeGroup {
  label: TimeGroupLabel;
  items: TimelineItem[];
  color: string;
}
