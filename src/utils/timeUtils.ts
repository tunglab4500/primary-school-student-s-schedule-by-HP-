/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TimelineItem, TimeGroupLabel, TimeGroup } from '../types';

export function groupItemsByTime(items: TimelineItem[]): TimeGroup[] {
  const now = new Date();
  const sortedItems = [...items].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  
  const groups: Record<TimeGroupLabel, TimelineItem[]> = {
    "已過期": [],
    "現在(now)": [],
    "即將到來 (1小時內)": [],
    "今天稍後": [],
    "明天": [],
    "未來": []
  };

  const colors: Record<TimeGroupLabel, string> = {
    "已過期": "text-slate-400 border-slate-200 bg-slate-50",
    "現在(now)": "text-rose-500 border-rose-300 bg-rose-50",
    "即將到來 (1小時內)": "text-amber-500 border-amber-300 bg-amber-50",
    "今天稍後": "text-sky-500 border-sky-300 bg-sky-50",
    "明天": "text-emerald-500 border-emerald-300 bg-emerald-50",
    "未來": "text-violet-500 border-violet-300 bg-violet-50"
  };

  sortedItems.forEach(item => {
    const diff = item.timestamp.getTime() - now.getTime();
    const isToday = item.timestamp.toDateString() === now.toDateString();
    
    // Check if tomorrow
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow = item.timestamp.toDateString() === tomorrow.toDateString();

    if (diff < -1000 * 60 * 5) { // Older than 5 mins ago
      groups["已過期"].push(item);
    } else if (Math.abs(diff) <= 1000 * 60 * 5) { // Within 5 mins
      groups["現在(now)"].push(item);
    } else if (diff > 0 && diff <= 1000 * 60 * 60) { // Next 1 hour
      groups["即將到來 (1小時內)"].push(item);
    } else if (isToday && diff > 1000 * 60 * 60) {
      groups["今天稍後"].push(item);
    } else if (isTomorrow) {
      groups["明天"].push(item);
    } else {
      groups["未來"].push(item);
    }
  });

  return (Object.keys(groups) as TimeGroupLabel[])
    .filter(label => groups[label].length > 0)
    .map(label => ({
      label,
      items: groups[label],
      color: colors[label]
    }));
}

export function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffInMinutes = Math.floor((date.getTime() - now.getTime()) / 60000);
  
  if (Math.abs(diffInMinutes) < 1) return "剛才";
  if (diffInMinutes < 0) return `${Math.abs(diffInMinutes)} 分鐘前`;
  if (diffInMinutes < 60) return `${diffInMinutes} 分鐘後`;
  
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
