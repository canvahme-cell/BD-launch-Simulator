import { S } from './save';
/** The river's year, in three: low clear water from November, nor'westers from March, the flood from June. Game figures. */
export type Season = 'winter' | 'spring' | 'rains';
export const which = (): Season => { if (S.season !== 'auto') return S.season; const m = new Date().getMonth(); return m > 9 || m < 2 ? 'winter' : m < 5 ? 'spring' : 'rains'; };
/** How high the water stands, how hard it runs, and what the fields look like (-1 stubble and mustard, 1 deep green). */
export const YEAR: Record<Season, { flood: number; flow: number; swell: number; green: number; bn: string; en: string }> = { winter: { flood: 0, flow: 0, swell: .85, green: -1, bn: 'শীত', en: 'Winter' }, spring: { flood: .22, flow: .1, swell: 1.1, green: 0, bn: 'গ্রীষ্ম', en: 'Spring' }, rains: { flood: 1, flow: .5, swell: 1.75, green: 1, bn: 'বর্ষা', en: 'Rains' } };
