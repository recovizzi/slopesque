// How long a player has been away, written in one rounded unit (« 40 min », « 5 h », « 3 j »): the rule lives in
// @slopesque/shared (away.ts, tested there), as the server writes the same durations (/hote refused). Here for design/,
// which reads only types from @slopesque/shared.
export { formatAway } from '@slopesque/shared';
