import { feed } from '../../../lib/rss.js';
export const GET = ({ site }) => feed(site, 'ar');
