// node tests/test_live.js   A new result on the home page is taken only for the awaited draw, and only if it looks right.
const assert = require('assert'), Live = require('../site/live.js'), eq = assert.deepStrictEqual;
const file = {fourD: [{draw_no: 5581, draw_date: '2026-12-30', first: '9167', second: '0847', third: '5780'}], toto: [{draw_no: 4247, draw_date: '2026-12-28', numbers: [29, 3, 17, 20, 24, 26], additional: 32}]};
eq(Live.find('4d', {draw: 5581, date: '2026-12-30'}, file), {draw: 5581, date: '2026-12-30', first: '9167', second: '0847', third: '5780'});
eq(Live.find('toto', {draw: 4247, date: '2026-12-28'}, file), {draw: 4247, date: '2026-12-28', win: [3, 17, 20, 24, 26, 29], extra: 32});
eq(Live.find('4d', {draw: 5582, date: '2027-01-02'}, file), null); eq(Live.find('4d', {draw: 5581, date: '2026-12-31'}, file), null); eq(Live.find('toto', {draw: 4248, date: '2027-01-01'}, {}), null);
for (const bad of [{numbers: [3, 17, 20, 24, 26], additional: 32}, {numbers: [3, 3, 20, 24, 26, 29], additional: 32}, {numbers: [3, 17, 20, 24, 26, 29], additional: 29}, {numbers: [3, 17, 20, 24, 26, 50], additional: 1}, {numbers: [3, 17, 20, 24, 26, 29]}])
  eq(Live.find('toto', {draw: 1, date: 'x'}, {toto: [{draw_no: 1, draw_date: 'x', ...bad}]}), null);
eq(Live.find('4d', {draw: 1, date: 'x'}, {fourD: [{draw_no: 1, draw_date: 'x', first: '123', second: '0847', third: '5780'}]}), null);
eq(Live.find('toto', {draw: 4247, date: '2026-12-28'}, Live.same({data: {results: [{draw_no: '4247', date: '2026-12-28', numbers: ['3', '17', '20', '24', '26', '29'], bonus: ['32']}]}})).extra, 32);
eq(Live.find('4d', {draw: 5581, date: '2026-12-30'}, Live.same4D({draws: [{drawNumber: 5581, drawDate: '2026-12-30', firstPrize: '9167', secondPrize: '0847', thirdPrize: '5780', starterPrizes: [], consolationPrizes: []}]})), {draw: 5581, date: '2026-12-30', first: '9167', second: '0847', third: '5780'});
const ten = n => Array.from({length: 10}, (_, i) => String(n - i)), whole = (consolations, first = '9167') => Live.find('4d', {draw: 1, date: 'x'}, {fourD: [{draw_no: 1, draw_date: 'x', first, second: '0847', third: '5780', starters: ten(4000), consolations}]});
eq(whole(ten(6000)).starter, ten(4000).sort()); eq(whole(ten(6000)).consolation.length, 10); eq('starter' in whole([...ten(6000).slice(1), '2027']), false); eq(whole(ten(6000), '2027'), null);      // the source's known mistake
eq(new Date(Live.opens({date: '2026-12-30'})).toISOString(), '2026-12-30T10:30:00.000Z');
eq(new Date(Live.opens({date: '2027-01-01', time: '21:30'})).toISOString(), '2027-01-01T13:30:00.000Z');
console.log('live results: all passed');
