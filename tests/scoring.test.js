// Пускане: node tests/scoring.test.js
const assert = require('assert');
const B = require('../js/scoring.js');

const deal = (o) => Object.assign({ type: 'normal', contract: 'hearts', declarer: 0, double: 0, cardPoints: 90, capo: null, announces: [{}, {}] }, o);
const score = (o, h) => B.scoreDeal(deal(o), h);

// изкарана, закръгляне на боя
assert.deepStrictEqual(score({ cardPoints: 90 }).score, [9, 7]);
assert.deepStrictEqual(score({ cardPoints: 86 }).score, [8, 8]);   // 86:76 – нагоре само по-слабият
assert.deepStrictEqual(score({ cardPoints: 89 }).score, [9, 7]);
// всичко коз
assert.deepStrictEqual(score({ contract: 'at', cardPoints: 134 }).score, [13, 13]);
assert.deepStrictEqual(score({ contract: 'at', cardPoints: 139 }).score, [14, 12]);
// без коз се удвоява
assert.deepStrictEqual(score({ contract: 'nt', cardPoints: 70 }).score, [14, 12]);
// вътре
let r = score({ cardPoints: 70 });
assert.strictEqual(r.outcome, 'inside');
assert.deepStrictEqual(r.score, [0, 16]);
// висяща и прибиране
r = score({ cardPoints: 81 });
assert.strictEqual(r.outcome, 'hanging');
assert.deepStrictEqual(r.score, [0, 8]);
assert.strictEqual(r.hanging, 8);
assert.deepStrictEqual(score({ cardPoints: 90 }, 8).score, [17, 7]);
assert.deepStrictEqual(score({ cardPoints: 70 }, 8).score, [0, 24]);
r = score({ contract: 'at', cardPoints: 129, announces: [{ belot: 1 }, { belot: 1 }] });
assert.strictEqual(r.outcome, 'hanging');
r = score({ contract: 'at', cardPoints: 154, announces: [{}, { kvarta: 1 }] }); // 154:154
assert.deepStrictEqual([r.score, r.hanging], [[0, 15], 16]);
// контра и реконтра
assert.deepStrictEqual(score({ double: 1 }).score, [32, 0]);
assert.deepStrictEqual(score({ double: 2, cardPoints: 60 }).score, [0, 65]);
assert.deepStrictEqual(score({ contract: 'at', double: 1, cardPoints: 140 }).score, [52, 0]);
r = score({ double: 1, cardPoints: 81 });
assert.deepStrictEqual([r.score, r.hanging], [[0, 0], 32]);
// капо
assert.deepStrictEqual(score({ capo: 0 }).score, [25, 0]);
assert.deepStrictEqual(score({ contract: 'nt', capo: 0 }).score, [35, 0]);
assert.deepStrictEqual(score({ contract: 'at', capo: 1 }).score, [0, 35]);
assert.deepStrictEqual(score({ contract: 'nt', capo: 0, double: 1 }).score, [70, 0]);
// капо на без коз по настройка: 35 или 44
assert.deepStrictEqual(B.scoreDeal(deal({ contract: 'nt', capo: 0 }), 0, { ntCapoDouble: true }).score, [44, 0]);
assert.deepStrictEqual(B.scoreDeal(deal({ contract: 'nt', capo: 1, double: 1 }), 0, { ntCapoDouble: true }).score, [0, 88]);
assert.deepStrictEqual(B.scoreDeal(deal({ capo: 0 }), 0, { ntCapoDouble: true }).score, [25, 0]);
assert.strictEqual(B.replay([deal({ contract: 'nt', capo: 0 })], { ntCapoDouble: true }).totals[0], 44);
// анонси
assert.deepStrictEqual(score({ announces: [{ terca: 1, belot: 1 }, {}] }).score, [13, 7]);
assert.strictEqual(B.announcePoints({ kareJ: 1, belot: 1 }, 'nt'), 0);
assert.strictEqual(B.announcePoints({ belot: 4 }, 'hearts'), 20);
assert.strictEqual(B.announcePoints({ belot: 4, kare9: 1, kareJ: 1 }, 'at'), 430);

// Без анонси сборът винаги е 16 / 26 / 26 за всяко възможно разпределение
for (const [contract, sum] of [['hearts', 16], ['at', 26], ['nt', 26]]) {
  for (let p = 0; p <= B.CONTRACTS[contract].cards; p++) {
    for (const declarer of [0, 1]) {
      const x = score({ contract, cardPoints: p, declarer });
      const total = x.score[0] + x.score[1] + x.hanging;
      assert.strictEqual(total, sum, `${contract} ${p} declarer ${declarer}: ${total}`);
    }
  }
}

// край на играта
const capo = deal({ capo: 0, announces: [{ kareJ: 1 }, {}] });
let g = B.replay(Array(4).fill(capo), { target: 151 });
assert.deepStrictEqual([g.winner, g.waiting], [null, 'capo']);
g = B.replay(Array(4).fill(capo).concat(deal({})), { target: 151 });
assert.strictEqual(g.winner, 0);
g = B.replay([{ type: 'manual', score: [151, 151] }], {});
assert.strictEqual(g.waiting, 'tie');
g = B.replay([{ type: 'manual', score: [151, 10] }, { type: 'pass' }], {});
assert.strictEqual(g.winner, 0);

console.log('Всички тестове минаха.');
