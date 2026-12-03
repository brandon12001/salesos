import {localDate, validDate} from '../intelligence/evidence';
import type {Timing} from './model';

const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const weekdays = ['sun','mon','tue','wed','thu','fri','sat'];
const monthPattern = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i;
const dayPattern = /\b(mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/gi;
const dateKey = (y: number, m: number, d: number) => localDate(new Date(y,m,d,12));
const offset = (d: Date, days: number) => dateKey(d.getFullYear(), d.getMonth(), d.getDate()+days);

export function timing(words: string, at: string): Timing | undefined {
  const anchor = new Date(at);
  if (!Number.isFinite(+anchor)) return;
  const year = anchor.getFullYear();
  const clock = words.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)?.[0]?.padStart(5,'0');
  const exact = (label: string, date: string): Timing => ({label,start:date,end:date,time:clock});
  const iso = words.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (iso && validDate(iso[0])) return exact(iso[0],iso[0]);
  const uk = words.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/);
  if (uk) {
    const date = [uk[3],uk[2].padStart(2,'0'),uk[1].padStart(2,'0')].join('-');
    if (validDate(date)) return exact(uk[0],date);
  }
  const mins = words.match(/\b(?:in\s+)?(?:about\s+|around\s+)?(?:(\d{1,3})\s*(?:minutes?|mins?)|half an hour)\b/i);
  if (mins) {
    const d = new Date(+anchor + (mins[1] ? Number(mins[1]) : 30)*60000);
    return {...exact(mins[0],localDate(d)),time:localTime(d)};
  }
  const range = words.match(/\b(?:in\s+)?(?:a|one|1) week (?:or|to) (?:two|2)\b|\bin (?:one|1)\s*[-–]\s*(?:two|2) weeks?\b/i);
  if (range) return {label:range[0],start:offset(anchor,7),end:offset(anchor,14)};
  const relative = words.match(/\b(today|tomorrow)\b/i);
  if (relative) return exact(relative[0],offset(anchor,/tomorrow/i.test(relative[0])?1:0));
  const nextWeek = /\bnext week\b/i.test(words);
  const days = [...words.matchAll(dayPattern)].map(m=>weekdays.indexOf(m[1].slice(0,3).toLowerCase()));
  if (nextWeek || days.length) {
    const monday = (8-anchor.getDay())%7 || 7;
    const offsets = days.map(day=>nextWeek ? monday+(day+6)%7 : (day-anchor.getDay()+7)%7);
    return {label:words.match(/\bnext week(?:\s+\w+day(?:\s+\w+day)?)?/i)?.[0] || [...words.matchAll(dayPattern)].map(m=>m[0]).join(' / '),
      start:offset(anchor, offsets.length?Math.min(...offsets):monday),end:offset(anchor,offsets.length?Math.max(...offsets):monday+4),time:clock};
  }
  const midyear = words.match(/\b(?:around\s+)?mid[- ](20\d\d)\b/i);
  if (midyear) return {label:midyear[0],start:dateKey(+midyear[1],5,1),end:dateKey(+midyear[1],7,0)};
  const m = words.match(monthPattern);
  if (m) {
    const month = months.indexOf(m[1].slice(0,3).toLowerCase());
    const rest = words.slice((m.index||0)+m[0].length);
    const y = Number(rest.match(/^\s+(20\d\d)\b/)?.[1] || (year+Number(month<anchor.getMonth())));
    const day = words.slice(0,m.index).match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*$/)?.[1];
    if (day) {
      const date = dateKey(y,month,+day);
      if (new Date(date+'T12:00:00').getMonth()===month) return exact(day+' '+m[0]+' '+y,date);
    }
    const second = rest.match(/^\s*(?:\/|or)\s*(\w+)/)?.[1].match(monthPattern);
    const last = second ? months.indexOf(second[1].slice(0,3).toLowerCase()) : month;
    return {label:m[0]+(second?' / '+second[0]:'')+' '+y,start:dateKey(y,month,1),end:dateKey(y+Number(last<month),last+1,0)};
  }
  if (/\bnew year\b/i.test(words)) return {label:'the new year',start:dateKey(year+1,0,1)};
  if (/\b(?:over|after|before) Christmas\b/i.test(words)) return {label:words.match(/\b(?:over|after|before) Christmas\b/i)![0]};
  return clock ? {...exact(clock,localDate(anchor)),time:clock} : undefined;
}

function localTime(d: Date) {
  return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}

export function slot(date: string, time = ''): Timing | undefined {
  return validDate(date) ? {label:[date,time].filter(Boolean).join(' '),start:date,end:date,time:time||undefined} : undefined;
}
